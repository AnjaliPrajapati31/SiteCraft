<?php
namespace App\Jobs;
use App\Models\Source;
use App\Services\{FactExtractor, Research, DocumentVisuals};
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Smalot\PdfParser\Parser;
use Throwable;

class ProcessSource implements ShouldQueue {
    use Queueable;
    public int $tries = 1;
    public int $timeout = 280;
    public function __construct(public int $sourceId) {}
    public function handle(): void
    {
        $source = Source::find($this->sourceId);
        if (!$source) return;
        $source->update(['status' => 'processing', 'error' => null]);
        try {
            if ($source->type === 'pdf') {
                $pdf = (new Parser)->parseFile(Storage::disk('local')->path($source->file->file_path));
                $text = app(DocumentVisuals::class)->read($source, $pdf, $pdf->getText());
            } elseif ($source->type === 'text_file') {
                $text = mb_convert_encoding(Storage::disk('local')->get($source->file->file_path), 'UTF-8', 'UTF-8,Windows-1252');
                $source->file->update(['extracted_text' => mb_substr($text, 0, 100000)]);
            } elseif ($source->type === 'image') {
                $text = app(DocumentVisuals::class)->read($source, null, '');
            } elseif ($source->type === 'link') {
                $text = app(Research::class)->extract($source->url);
            } else { $text = $source->extracted_text ?? ''; }
            $source->update(['extracted_text' => mb_substr($text, 0, 100000), 'retrieved_at' => now()]);
            if (!trim($text) && $source->type !== 'image' && !$source->business->files()->where('source_id', $source->id)->whereNotNull('visual_kind')->exists()) throw new \RuntimeException('No readable text found. For scanned PDFs, enter details manually or upload a text-based PDF.');
            if (trim($text)) app(FactExtractor::class)->extract($source);
            if (in_array($source->type, ['pdf', 'image'])) app(DocumentVisuals::class)->addToDraft($source);
            $source->update(['status' => 'ready']);
        } catch (Throwable $e) {
            $source->update(['status' => 'failed', 'error' => $e instanceof \RuntimeException ? mb_substr($e->getMessage(), 0, 500) : 'Processing failed. Check the document and retry, or enter facts manually.']);
            report($e);
        } finally { \App\Services\FirstDraft::advance($source->business_id); }
    }
    public function failed(?Throwable $e): void
    {
        $source = Source::find($this->sourceId);
        if (!$source) return;
        $source->update(['status' => 'failed', 'error' => 'Processing timed out. Retry this source or enter the details manually.']);
        \App\Services\FirstDraft::advance($source->business_id);
    }
}
