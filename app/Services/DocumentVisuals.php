<?php
namespace App\Services;

use App\Models\{Source, UploadedFile, Website};
use Illuminate\Support\Facades\{DB, Storage};
use Smalot\PdfParser\Document;
use Symfony\Component\Process\Process;
use Throwable;

class DocumentVisuals
{
    public function read(Source $source, ?Document $pdf, string $knownText): string
    {
        $file = $source->file;
        $disk = Storage::disk('local');
        $source->update(['visual_note' => null]);
        $layout = [];
        try {
            $layout = app(Gemini::class)->json(
                'Inspect this upload. Return up to six boxes enclosing useful individual business photos or illustrations, excluding text, logos, borders and whole menu sheets. On a standalone business photograph return no boxes. Set document_like to true for menus, brochures or price sheets, and false for standalone business photos. Use page numbers starting at 1 and coordinates [top,left,bottom,right] normalized 0..1000 relative to the upright page. Name each crop briefly. Give a short, literal subject for an editorial illustration based on the source; leave it empty if unclear. Transcribe legible text verbatim only when requested; omit uncertain words.',
                ['transcribe' => trim($knownText) === ''],
                ['type' => 'object', 'properties' => [
                    'text' => ['type' => 'string'], 'subject' => ['type' => 'string'], 'document_like' => ['type' => 'boolean'],
                    'regions' => ['type' => 'array', 'items' => ['type' => 'object', 'properties' => [
                        'page' => ['type' => 'integer'], 'label' => ['type' => 'string'],
                        'box' => ['type' => 'array', 'items' => ['type' => 'integer']],
                    ], 'required' => ['page','label','box']]],
                ], 'required' => ['text','subject','regions','document_like']],
                ['mimeType' => $file->mime, 'data' => base64_encode($disk->get($file->file_path))], 45
            );
        } catch (Throwable $e) {
            // Embedded photos and PDF text can still be used during a provider outage.
            if (!$pdf) throw $e;
            $source->update(['visual_note' => 'AI layout analysis was unavailable. Embedded photos were checked.']);
        }

        $text = trim($knownText) !== '' ? $knownText : mb_substr((string) ($layout['text'] ?? ''), 0, 100000);
        $file->update(['extracted_text' => $text]);
        if ($source->business->files()->where('source_id', $source->id)->whereNotNull('visual_kind')->exists()) return $text;
        try {
            $count = $this->cropRegions($source, $file, $layout['regions'] ?? [], $pdf);
            if ($pdf && !$count) {
                foreach ($pdf->getObjectsByType('XObject', 'Image') as $object) {
                    $image = $this->decode($object->getContent() ?? '');
                    if (!$image) continue;
                    $this->save($source, $image, 'extracted', 'Document photo '.(++$count));
                    if ($count >= 6) break;
                }
            }
            if (($pdf || ($layout['document_like'] ?? false)) && !$count && trim($layout['subject'] ?? '') !== '') {
                $image = $this->decode(app(Gemini::class)->illustration($layout['subject']));
                if (!$image) throw new \RuntimeException('The illustration could not be decoded.');
                $this->save($source, $image, 'illustration', 'AI illustration - '.mb_substr($layout['subject'], 0, 80));
            }
        } catch (Throwable $e) {
            report($e);
            $source->update(['visual_note' => 'Some website artwork could not be prepared. Check the image model or add a photo directly.']);
        }
        return $text;
    }

    private function cropRegions(Source $source, UploadedFile $file, array $regions, ?Document $pdf): int
    {
        $path = Storage::disk('local')->path($file->file_path);
        $count = 0;
        $lastPage = 0;
        $pageImage = null;
        foreach (array_slice($regions, 0, 6) as $region) {
            $page = (int) ($region['page'] ?? 0);
            $box = $region['box'] ?? [];
            if ($page < 1 || (!$pdf && $page !== 1) || count($box) !== 4 || count(array_filter($box, 'is_int')) !== 4 || min($box) < 0 || max($box) > 1000) continue;
            if ($page !== $lastPage) {
                if ($pdf) {
                    $process = new Process(['pdftoppm', '-f', (string) $page, '-l', (string) $page, '-singlefile', '-scale-to', '1440', '-jpeg', $path]);
                    $process->setTimeout(8)->run();
                    $pageImage = $this->decode($process->getOutput());
                } else {
                    $pageImage = $this->decode(file_get_contents($path));
                }
                $lastPage = $page;
            }
            if (!$pageImage) continue;
            [$top,$left,$bottom,$right] = $box;
            $width = imagesx($pageImage); $height = imagesy($pageImage);
            $x = (int) floor($width * $left / 1000); $y = (int) floor($height * $top / 1000);
            $w = (int) ceil($width * $right / 1000) - $x; $h = (int) ceil($height * $bottom / 1000) - $y;
            if ($w < 64 || $h < 64) continue;
            $crop = imagecrop($pageImage, ['x' => $x, 'y' => $y, 'width' => $w, 'height' => $h]);
            if (!$crop) continue;
            $this->save($source, $crop, 'crop', mb_substr($region['label'] ?? 'Source photo', 0, 100));
            ++$count;
        }
        return $count;
    }

    private function decode(string $bytes): ?\GdImage
    {
        $size = $bytes === '' ? false : @getimagesizefromstring($bytes);
        if (!$size || min($size[0], $size[1]) < 64 || $size[0] * $size[1] > 24000000) return null;
        return @imagecreatefromstring($bytes) ?: null;
    }

    private function save(Source $source, \GdImage $image, string $kind, string $label): void
    {
        if (max(imagesx($image), imagesy($image)) > 1600) {
            $scale = 1600 / max(imagesx($image), imagesy($image));
            $image = imagescale($image, max(1, (int)(imagesx($image) * $scale)), max(1, (int)(imagesy($image) * $scale)));
        }
        ob_start();
        try { imagejpeg($image, null, 86); $bytes = ob_get_contents(); }
        finally { ob_end_clean(); }
        $path = 'businesses/'.$source->business_id.'/visuals/'.$source->id.'/'.hash('sha256', $bytes).'.jpg';
        if (!Storage::disk('local')->put($path, $bytes)) throw new \RuntimeException('Cannot save document image.');
        $source->business->files()->firstOrCreate(['source_id' => $source->id, 'file_path' => $path],
            ['original_name' => $label.'.jpg', 'mime' => 'image/jpeg', 'visual_kind' => $kind]);
    }

    public function addToDraft(Source $source): void
    {
        DB::transaction(function () use ($source) {
            $website = Website::where('business_id', $source->business_id)->lockForUpdate()->first();
            if (!$website || !$website->sections()->exists()) return;
            $ids = $source->business->files()->where('source_id', $source->id)->where('mime', 'like', 'image/%')
                ->orderByRaw('visual_kind IS NULL')->orderBy('id')->pluck('id')->all();
            if (!$ids) return;
            $changed = false;
            foreach ($website->sections()->whereIn('section_type', ['hero','gallery'])->get() as $section) {
                $content = $section->content_json;
                $before = $content['image_ids'];
                $after = $section->section_type === 'hero' ? ($before ?: [$ids[0]]) : array_slice(array_values(array_unique([...$before, ...$ids])), 0, 12);
                if ($before === $after) continue;
                $content['image_ids'] = $after;
                $section->update(['content_json' => $content, 'visible' => $section->visible || ($section->section_type === 'gallery' && !$before)]);
                $changed = true;
            }
            if ($changed) { $website->increment('revision'); $website->update(['reviewed_revision' => null]); }
        });
    }
}
