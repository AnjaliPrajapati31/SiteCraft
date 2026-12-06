<?php
namespace App\Jobs;
use App\Models\Source;
use App\Services\Research;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;
class ResearchBusiness implements ShouldQueue {
    use Queueable;
    public int $tries = 1;
    public int $timeout = 90;
    public function __construct(public int $sourceId) {}
    public function handle(): void
    {
        $source = Source::find($this->sourceId);
        if (!$source) return;
        $source->update(['status' => 'processing']);
        try {
            foreach (app(Research::class)->search($source->business->name, $source->business->city) as $result) {
                $url = $result['url'] ?? '';
                if (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['https', 'http'])) continue;
                $source->business->sources()->firstOrCreate(['url' => $url], ['type' => 'candidate', 'title' => mb_substr($result['title'] ?? $url, 0, 250), 'status' => 'candidate', 'extracted_text' => mb_substr(($result['raw_content'] ?? null) ?: ($result['content'] ?? ''), 0, 100000), 'retrieved_at' => now()]);
            }
            $source->update(['status' => 'ready', 'retrieved_at' => now()]);
        } catch (Throwable $e) { $source->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 500)]); report($e); } finally { \App\Services\FirstDraft::advance($source->business_id); }
    }
    public function failed(?Throwable $e): void
    {
        $source = Source::find($this->sourceId);
        if (!$source) return;
        $source->update(['status' => 'failed', 'error' => 'Processing timed out. Retry this source or enter the details manually.']);
        \App\Services\FirstDraft::advance($source->business_id);
    }
}
