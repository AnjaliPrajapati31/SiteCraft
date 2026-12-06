<?php
namespace App\Jobs;
use App\Models\Website;
use App\Services\WebsiteContent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;
class GenerateWebsite implements ShouldQueue {
    use Queueable;
    public int $tries = 1;
    public int $timeout = 120;
    public function __construct(public int $websiteId, public int $revision, public ?string $section = null, public string $instruction = '') {}
    public function handle(): void
    {
        try {
            $website = Website::findOrFail($this->websiteId);
            $sections = app(WebsiteContent::class)->generate($website, $this->section, $this->instruction);
            DB::transaction(function () use ($sections) {
                $website = Website::lockForUpdate()->findOrFail($this->websiteId);
                if ($website->revision !== $this->revision) throw new \RuntimeException('The draft changed during generation. Your newer edits were preserved. Please generate again.');
                $photos = $website->business->files()->where('mime', 'like', 'image/%')->whereHas('source', fn ($q) => $q->where('status', 'ready'))->orderByRaw('visual_kind IS NULL')->orderBy('id')->limit(12)->pluck('id')->all();
                foreach ($sections as $type => $content) {
                    $existing = $website->sections()->where('section_type', $type)->first();
                    // Regeneration preserves image choices and section order/visibility.
                    $content['image_ids'] = $existing?->content_json['image_ids'] ?? match ($type) {
                        'hero' => array_slice($photos, 0, 1), 'gallery' => $photos, default => [],
                    };
                    $visible = $existing?->visible ?? match ($type) {
                        'gallery' => !empty($content['image_ids']), 'products', 'contact' => !empty($content['fact_ids']),
                        'about' => $content['description'] !== '', default => true,
                    };
                    $website->sections()->updateOrCreate(['section_type' => $type], ['content_json' => $content, 'visible' => $visible, 'sort_order' => $existing?->sort_order ?? array_search($type, WebsiteContent::TYPES)]);
                }
                $website->update(['generation_status' => 'idle', 'generation_error' => null, 'revision' => $website->revision + 1, 'reviewed_revision' => null]);
            });
        } catch (Throwable $e) { Website::whereKey($this->websiteId)->update(['generation_status' => 'failed', 'generation_error' => mb_substr($e->getMessage(), 0, 500)]); report($e); }
    }
    public function failed(?Throwable $e): void { Website::whereKey($this->websiteId)->update(['generation_status' => 'failed', 'generation_error' => 'Generation timed out or failed. Your saved draft was preserved. Please retry.']); }
}
