<?php
namespace App\Services;
use App\Models\Source;
use Illuminate\Support\Facades\Validator;

class FactExtractor {
    public const KEYS = ['name', 'city', 'phone', 'email', 'address', 'opening_hours', 'product', 'service', 'description', 'website', 'delivery'];
    public function extract(Source $source): void
    {
        $result = app(Gemini::class)->json(
            'Extract business facts verbatim from the source. Never infer missing facts. Each value AND evidence must be an exact contiguous quote from the source. Products must include their price in the same value when available. Return at most 40 facts. All will require owner confirmation.',
            ['source' => mb_substr($source->extracted_text ?? '', 0, 40000)],
            ['type' => 'object', 'properties' => ['facts' => ['type' => 'array', 'items' => ['type' => 'object', 'properties' => ['key' => ['type' => 'string', 'enum' => self::KEYS], 'value' => ['type' => 'string'], 'evidence' => ['type' => 'string']], 'required' => ['key', 'value', 'evidence'], 'additionalProperties' => false]]], 'required' => ['facts'], 'additionalProperties' => false]
        );
        Validator::make($result, ['facts' => 'present|array|max:40', 'facts.*.key' => 'required|in:'.implode(',', self::KEYS), 'facts.*.value' => 'required|string|max:2000', 'facts.*.evidence' => 'required|string|max:4000'])->validate();
        foreach ($result['facts'] as $fact) {
            if (!str_contains($source->extracted_text, $fact['value']) || !str_contains($source->extracted_text, $fact['evidence'])) continue;
            $source->business->facts()->firstOrCreate(['source_id' => $source->id, 'fact_key' => $fact['key'], 'value' => $fact['value']], ['evidence' => $fact['evidence'], 'status' => 'pending']);
        }
    }
}
