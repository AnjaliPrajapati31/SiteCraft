<?php
namespace App\Http\Controllers;
use App\Models\{Business, BusinessFact, Source, UploadedFile, Website};
use App\Jobs\{ProcessSource, ResearchBusiness, GenerateWebsite};
use App\Services\{FactExtractor, WebsiteContent};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{DB, Storage};
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use App\Services\FirstDraft;

class WorkspaceController extends Controller {
    private const THEMES = 'signal,fiesta,jelly,relay,prism';

    public function data(Request $request): array
    {
        return ['businesses' => Business::where('user_id', $request->user()->id)->with(['sources', 'facts', 'files', 'website.sections', 'website.versions' => fn ($q) => $q->select('id', 'website_id', 'version_number', 'published_at')])->latest()->get(), 'integrations' => ['gemini' => (bool) config('sitecraft.gemini_key'), 'tavily' => (bool) config('sitecraft.tavily_key')]];
    }
    public function index(Request $request) { return Inertia::render('workspace', $this->data($request)); }
    private function own(Request $request, Business $business): void { abort_unless($business->user_id === $request->user()->id, 404); }
    private function mutate(Business $business, \Closure $action): mixed
    {
        return DB::transaction(function () use ($business, $action) {
            $website = Website::where('business_id', $business->id)->lockForUpdate()->firstOrFail();
            $result = $action($website);
            $website->increment('revision'); $website->update(['reviewed_revision' => null]);
            if (in_array($website->generation_status, ['awaiting_review','needs_input'], true)) DB::afterCommit(fn () => FirstDraft::advance($business->id));
            return $result;
        });
    }
    public function store(Request $request)
    {
        $data = $request->validate(['name' => 'nullable|required_without_all:files,social_urls,listing_url,pdf,social_url,notes,city|string|max:160', 'city' => 'nullable|string|max:160', 'category' => 'nullable|string|max:160', 'ai_first' => 'boolean', 'files' => 'array|max:10', 'files.*' => 'required|file|mimes:pdf,jpg,jpeg,png,txt,csv|max:10240', 'social_urls' => 'array|max:10', 'social_urls.*' => 'required|distinct|url:http,https|max:2000', 'listing_url' => 'nullable|url:http,https|max:2000', 'social_url' => 'nullable|url:http,https|max:2000', 'pdf' => 'nullable|file|mimes:pdf|max:10240', 'theme' => 'nullable|in:'.self::THEMES, 'notes' => 'nullable|string|max:20000']);
        $business = DB::transaction(function () use ($request, $data) {
            $business = Business::create(['user_id' => $request->user()->id, 'name' => $data['name'] ?? 'Untitled business', 'city' => $data['city'] ?? null, 'category' => $data['category'] ?? '']);
            $business->website()->create(['generation_status' => $request->boolean('ai_first') ? 'awaiting_review' : 'idle', 'slug' => Str::limit(Str::slug($business->name.' '.$business->city), 150, '').'-'.Str::lower(Str::random(6)), 'theme' => $data['theme'] ?? 'fiesta']);
            $source = $business->sources()->create(['type' => 'manual', 'title' => 'Owner-provided business details', 'status' => 'ready', 'retrieved_at' => now(), 'extracted_text' => $data['notes'] ?? '']);
            foreach (['name', 'city'] as $key) if (!empty($data[$key])) $business->facts()->create(['source_id' => $source->id, 'fact_key' => $key, 'value' => $data[$key], 'status' => 'confirmed', 'confirmed_at' => now(), 'evidence' => 'Entered directly by the owner']);
            if (!empty($data['notes'])) { $source->update(['status' => 'pending']); ProcessSource::dispatch($source->id)->afterCommit(); }
            foreach (array_unique(array_filter([...($data['social_urls'] ?? []), $data['social_url'] ?? null])) as $profile) {
                $link = $business->sources()->create([
                    'type' => 'link', 'title' => parse_url($profile, PHP_URL_HOST),
                    'url' => $profile, 'status' => $request->boolean('ai_first') ? 'pending' : 'ready',
                ]);
                $business->facts()->create([
                    'source_id' => $link->id, 'fact_key' => 'social_profile', 'value' => $profile,
                    'status' => 'confirmed', 'confirmed_at' => now(), 'evidence' => 'Profile URL supplied by the owner',
                ]);
                if ($request->boolean('ai_first')) ProcessSource::dispatch($link->id)->afterCommit();
            }
            if (!empty($data['listing_url'])) {
                $listing = $business->sources()->create(['type' => 'link', 'title' => 'Business listing', 'url' => $data['listing_url']]);
                ProcessSource::dispatch($listing->id)->afterCommit();
            }
            foreach (array_filter([...$request->file('files', []), $request->file('pdf')]) as $file) {
                $document = $this->storeUpload($business, $file);
                ProcessSource::dispatch($document->id)->afterCommit();
            }
            if ($request->boolean('ai_first')) DB::afterCommit(fn () => FirstDraft::advance($business->id));
            return $business;
        });
        return response()->json(['id' => $business->id], 201);
    }
    private function storeUpload(Business $business, \Illuminate\Http\UploadedFile $file): Source
    {
        $source = $business->sources()->create(['type' => match ($file->getMimeType()) { 'application/pdf' => 'pdf', 'image/jpeg', 'image/png' => 'image', default => 'text_file' }, 'title' => mb_substr($file->getClientOriginalName(), 0, 250)]);
        $business->files()->create(['source_id' => $source->id, 'file_path' => $file->store('businesses/'.$business->id, 'local'), 'original_name' => mb_substr($file->getClientOriginalName(), 0, 250), 'mime' => $file->getMimeType()]);
        return $source;
    }

    public function source(Request $request, Business $business)
    {
        $this->own($request, $business);
        $data = $request->validate(['url' => 'nullable|url:http,https|max:2000', 'text' => 'nullable|string|max:40000', 'files' => 'array|max:10', 'files.*' => 'required|file|mimes:pdf,jpg,jpeg,png,txt,csv|max:10240', 'file' => 'nullable|file|mimes:pdf,jpg,jpeg,png,txt,csv|max:10240']);
        if (!$request->hasFile('files') && !$request->hasFile('file') && empty($data['url']) && empty($data['text'])) return response()->json(['message' => 'Add a URL, document, photo or notes.'], 422);
        $this->mutate($business, function () use ($request, $business, $data) {
            foreach (array_filter([...$request->file('files', []), $request->file('file')]) as $file) {
                $upload = $this->storeUpload($business, $file);
                ProcessSource::dispatch($upload->id)->afterCommit();
            }
            if (!empty($data['url']) || !empty($data['text'])) {
                $source = $business->sources()->create(['type' => !empty($data['url']) ? 'link' : 'notes', 'title' => !empty($data['url']) ? (parse_url($data['url'], PHP_URL_HOST) ?: 'Website') : 'Business notes', 'url' => $data['url'] ?? null, 'extracted_text' => $data['text'] ?? null]);
                ProcessSource::dispatch($source->id)->afterCommit();
            }
        });
        return response()->json(['message' => 'Source queued for processing.']);
    }
    public function research(Request $request, Business $business)
    {
        $this->own($request, $business);
        abort_unless(config('sitecraft.tavily_key'), 422, 'Configure TAVILY_API_KEY before starting research.');
        $this->mutate($business, function () use ($business) {
            abort_if($business->sources()->where('type', 'research')->whereIn('status', ['pending', 'processing'])->exists(), 409, 'Research is already running.');
            $source = $business->sources()->create(['type' => 'research', 'title' => 'Business search: '.$business->name]);
            ResearchBusiness::dispatch($source->id)->afterCommit();
        });
        return response()->json(['message' => 'Searching for matching businesses.']);
    }
    public function sourceAction(Request $request, Business $business, Source $source)
    {
        $this->own($request, $business); abort_unless($source->business_id === $business->id, 404);
        $data = $request->validate(['action' => 'required|in:select,ignore,retry']);
        $this->mutate($business, function () use ($source, $data) {
            abort_if(in_array($source->status, ['pending', 'processing']), 409, 'Wait for processing to finish.');
            if ($data['action'] === 'ignore') {
                $source->update(['status' => 'ignored']);
                BusinessFact::where('source_id', $source->id)->update(['status' => 'rejected', 'confirmed_at' => null]);
            } else {
                $source->update(['status' => 'pending', 'error' => null]);
                if ($source->type === 'research') ResearchBusiness::dispatch($source->id)->afterCommit();
                else ProcessSource::dispatch($source->id)->afterCommit();
            }
        });
        return response()->json(['message' => 'Source updated.']);
    }
    public function fact(Request $request, Business $business)
    {
        $this->own($request, $business);
        $data = $request->validate(['fact_key' => ['required', Rule::in(FactExtractor::KEYS)], 'value' => 'required|string|max:2000']);
        $this->mutate($business, function () use ($business, $data) {
            $source = $business->sources()->firstOrCreate(['type' => 'manual', 'title' => 'Owner-provided business details'], ['status' => 'ready', 'retrieved_at' => now()]);
            $business->facts()->create([...$data, 'source_id' => $source->id, 'status' => 'pending', 'evidence' => 'Entered directly by the owner']);
        });
        return response()->json(['message' => 'Fact added for your confirmation.']);
    }
    public function confirm(Request $request, Business $business, BusinessFact $fact)
    {
        $this->own($request, $business); abort_unless($fact->business_id === $business->id, 404);
        $data = $request->validate(['status' => 'required|in:confirmed,rejected']);
        $this->mutate($business, function () use ($business, $fact, $data) {
            if ($data['status'] === 'confirmed' && !in_array($fact->fact_key, ['product', 'service', 'description', 'social_profile'])) {
                $business->facts()->where('fact_key', $fact->fact_key)->where('id', '!=', $fact->id)->update(['status' => 'rejected', 'confirmed_at' => null]);
            }
            if ($data['status'] === 'confirmed' && in_array($fact->fact_key, ['name', 'city']) && mb_strlen($fact->value) <= 160) $business->update([$fact->fact_key => $fact->value]);
            $fact->update(['status' => $data['status'], 'confirmed_at' => $data['status'] === 'confirmed' ? now() : null]);
        });
        return response()->json(['message' => 'Fact '.$data['status'].'.']);
    }
    public function generate(Request $request, Website $website, ?string $section = null)
    {
        $this->own($request, $website->business);
        abort_if($section && !in_array($section, WebsiteContent::TYPES), 404);
        $data = $request->validate(['instruction' => 'nullable|string|max:1000']);
        abort_unless(config('sitecraft.gemini_key'), 422, 'Configure GEMINI_API_KEY to generate content. The editor works without an API key.');
        DB::transaction(function () use ($website, $section, $data) {
            $website = Website::lockForUpdate()->findOrFail($website->id);
            app(WebsiteContent::class)->assertReady($website->business);
            abort_if($website->generation_status === 'processing', 409, 'Generation is already running.');
            $website->update(['generation_status' => 'processing', 'generation_error' => null]);
            GenerateWebsite::dispatch($website->id, $website->revision, $section, $data['instruction'] ?? '')->afterCommit();
        });
        return response()->json(['message' => $section ? 'Regenerating only the selected section.' : 'Generating your website.']);
    }
    public function section(Request $request, Website $website, string $section)
    {
        $this->own($request, $website->business); abort_unless(in_array($section, WebsiteContent::TYPES), 404);
        $data = $request->validate(['content' => 'required|array', 'visible' => 'required|boolean', 'revision' => 'required|integer']);
        $content = app(WebsiteContent::class)->validateSection($website->business, $data['content']);
        $this->mutate($website->business, function ($locked) use ($data, $content, $section) {
            abort_unless($locked->revision === $data['revision'], 409, 'This draft changed in another tab. Refresh before saving.');
            $locked->sections()->updateOrCreate(['section_type' => $section], ['content_json' => $content, 'visible' => $data['visible'], 'sort_order' => array_search($section, WebsiteContent::TYPES)]);
        });
        return response()->json(['message' => 'Draft saved. Your live website is unchanged.']);
    }
    public function design(Request $request, Website $website)
    {
        $this->own($request, $website->business);
        $data = $request->validate(['theme' => ['required', Rule::in([...explode(',', self::THEMES), $website->theme])], 'accent' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'], 'revision' => 'required|integer']);
        $this->mutate($website->business, function ($locked) use ($data) { abort_unless($locked->revision === $data['revision'], 409, 'This draft changed. Refresh before saving.'); $locked->update(['theme' => $data['theme'], 'accent' => $data['accent']]); });
        return response()->json(['message' => 'Design saved.']);
    }
    public function draft(Request $request, Website $website)
    {
        $this->own($request, $website->business);
        $data = $request->validate(['revision' => 'required|integer', 'theme' => ['required', Rule::in([...explode(',', self::THEMES), $website->theme])], 'accent' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'], 'component_styles' => 'sometimes|array|max:200', 'sections' => 'present|array|max:5', 'sections.*.section_type' => ['required', 'distinct', Rule::in(WebsiteContent::TYPES)], 'sections.*.visible' => 'required|boolean', 'sections.*.content_json' => 'required|array']);
        $this->mutate($website->business, function ($locked) use ($data, $website) {
            abort_unless($locked->revision === $data['revision'], 409, 'This draft changed. Reload before saving; keep a copy of any unsaved text.');
            foreach ($data['sections'] as $section) {
                $content = app(WebsiteContent::class)->validateSection($website->business, $section['content_json']);
                $locked->sections()->updateOrCreate(['section_type' => $section['section_type']], ['content_json' => $content, 'visible' => $section['visible'], 'sort_order' => array_search($section['section_type'], WebsiteContent::TYPES)]);
            }
            if (array_key_exists('component_styles', $data)) {
                $locked->component_styles = app(WebsiteContent::class)->validateStyles($data['component_styles']);
            }
            $locked->update(['theme' => $data['theme'], 'accent' => $data['accent']]);
        });
        return response()->json(['message' => 'Draft saved. Your published website is unchanged.']);
    }
    public function clearDraft(Request $request, Website $website)
    {
        $this->own($request, $website->business);
        $data = $request->validate(['revision' => 'required|integer']);
        $this->mutate($website->business, function ($locked) use ($data) {
            abort_unless($locked->revision === $data['revision'], 409, 'The draft changed. Refresh and try again.');
            abort_if($locked->generation_status === 'processing', 409, 'Wait for generation to finish.');
            $locked->sections()->delete();
            $locked->component_styles = null;
            $locked->update(['generation_status' => 'idle', 'generation_error' => null]);
        });
        return response()->json(['message' => 'Draft cleared.']);
    }

    public function destroy(Request $request, Business $business)
    {
        $this->own($request, $business);
        DB::transaction(function () use ($business) {
            Website::where('business_id', $business->id)->lockForUpdate()->firstOrFail();
            $business->delete();
            DB::afterCommit(fn () => Storage::disk('local')->deleteDirectory('businesses/'.$business->id));
        });
        return response()->json(['message' => 'Website and business workspace removed.']);
    }

    public function publish(Request $request, Website $website)
    {
        $this->own($request, $website->business);
        $data = $request->validate(['reviewed' => 'accepted', 'revision' => 'required|integer']);
        $version = DB::transaction(function () use ($website, $data) {
            $website = Website::lockForUpdate()->findOrFail($website->id);
            abort_unless($website->revision === $data['revision'], 409, 'The draft changed. Review the latest version before publishing.');
            abort_if($website->generation_status === 'processing', 422, 'Wait for generation to finish.');
            app(WebsiteContent::class)->assertReady($website->business);
            abort_unless($website->sections()->where('section_type', 'hero')->where('visible', true)->exists(), 422, 'Add a visible hero section before publishing.');
            $snapshot = app(WebsiteContent::class)->snapshot($website);
            $version = $website->versions()->create(['version_number' => ($website->versions()->max('version_number') ?? 0) + 1, 'snapshot_json' => $snapshot, 'published_at' => now()]);
            $website->update(['published_version_id' => $version->id, 'status' => 'published', 'reviewed_revision' => $website->revision]);
            return $version;
        });
        return response()->json(['message' => 'Version '.$version->version_number.' is now live.', 'url' => url('/sites/'.$website->slug)]);
    }
    public function unpublish(Request $request, Website $website)
    {
        $this->own($request, $website->business);
        $this->mutate($website->business, fn ($locked) => $locked->update(['published_version_id' => null, 'status' => 'draft']));
        return response()->json(['message' => 'Website unpublished. Version history is preserved.']);
    }
    public function preview(Request $request, Website $website) { $this->own($request, $website->business); return Inertia::render('public-site', ['snapshot' => app(WebsiteContent::class)->snapshot($website), 'preview' => true]); }
    public function public(string $slug) { $website = Website::where('slug', $slug)->where('status', 'published')->firstOrFail(); abort_unless($website->publishedVersion, 404); return Inertia::render('public-site', ['snapshot' => $website->publishedVersion->snapshot_json, 'preview' => false]); }
    public function media(Request $request, UploadedFile $file)
    {
        abort_unless(str_starts_with($file->mime, 'image/'), 404);
        $business = Business::findOrFail($file->business_id);
        $isOwner = $request->user()?->id === $business->user_id;
        $publicImages = $business->website?->publishedVersion?->snapshot_json['images'] ?? [];
        abort_unless($isOwner || in_array($file->id, array_column($publicImages, 'id')), 404);
        return Storage::disk('local')->response($file->file_path, null, ['Content-Type' => $file->mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }
}
