<?php
namespace App\Services;

use App\Jobs\{GenerateWebsite, ResearchBusiness};
use App\Models\Website;
use Illuminate\Support\Facades\DB;

class FirstDraft
{
    public static function advance(int $businessId): void
    {
        DB::transaction(function () use ($businessId) {
            $website = Website::where('business_id', $businessId)->lockForUpdate()->first();
            if (!$website || !in_array($website->generation_status, ['awaiting_review','needs_input'], true)) return;
            $business = $website->business;
            if (!$business->facts()->where(['fact_key' => 'name', 'status' => 'confirmed'])->exists()) return;
            if (config('sitecraft.tavily_key') && !$business->sources()->where('type', 'research')->exists()) {
                $search = $business->sources()->create(['type' => 'research', 'title' => 'Business search: '.$business->name]);
                ResearchBusiness::dispatch($search->id)->afterCommit();
                return;
            }
            if ($business->sources()->whereIn('status', ['pending', 'processing', 'candidate'])->exists()
                || $business->facts()->where('status', 'pending')->exists()) return;
            if ($business->sources()->where('status', 'failed')->exists()) {
                $website->update(['generation_status' => 'needs_input']);
                return;
            }
            if (!config('sitecraft.gemini_key')) {
                $website->update(['generation_status' => 'failed', 'generation_error' => 'Add GEMINI_API_KEY to .env, restart the worker, then retry the draft.']);
                return;
            }
            $website->update(['generation_status' => 'processing', 'generation_error' => null]);
            GenerateWebsite::dispatch($website->id, $website->revision)->afterCommit();
        });
    }
}
