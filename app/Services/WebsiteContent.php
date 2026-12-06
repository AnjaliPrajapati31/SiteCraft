<?php
namespace App\Services;
use App\Models\{Business, Website};
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class WebsiteContent {
    public const TYPES = ['hero', 'about', 'products', 'gallery', 'contact'];
    public const HEADINGS = ['A little discovery. A lovely possibility.', 'Something wonderful starts here.', 'Welcome to our world.', 'Discover what makes us, us.', 'Made for your everyday.', 'Find your next favourite.', 'Good things await.', 'Let’s make a connection.'];
    public function assertReady(Business $business): void
    {
        if ($business->facts()->where('status', 'pending')->exists()) $this->fail('Resolve every pending fact before generating or publishing.');
        if ($business->sources()->whereIn('status', ['pending', 'processing', 'candidate'])->exists()) $this->fail('Finish processing or resolve candidate sources before continuing.');
        if (!$business->facts()->where('fact_key', 'name')->where('status', 'confirmed')->exists()) $this->fail('Confirm the business name before continuing.');
    }
    public function generate(Website $website, ?string $only = null, string $instruction = ''): array
    {
        $this->assertReady($website->business);
        $facts = $website->business->facts()->where('status', 'confirmed')->get();
        $headings = array_values(array_unique([...self::HEADINGS, $facts->firstWhere('fact_key', 'name')->value, 'Our services', 'Our collection', 'Get in touch', 'Gallery', 'About us']));
        $result = app(Gemini::class)->json(
            'Design website copy using only the provided confirmed facts. Choose a heading from the allowed list and order relevant fact IDs for each requested section. Do not invent text, IDs, prices, claims or testimonials. Hero/about use description and service facts; products use product facts; contact uses phone, email, address, city, website, social_profile, opening_hours. Never change factual values. Use no facts for gallery.',
            ['template' => $website->theme, 'facts' => $facts->map->only(['id', 'fact_key', 'value'])->all(), 'sections' => $only ? [$only] : self::TYPES, 'tone_request' => $instruction],
            ['type' => 'object', 'properties' => ['sections' => ['type' => 'array', 'items' => ['type' => 'object', 'properties' => ['type' => ['type' => 'string', 'enum' => $only ? [$only] : self::TYPES], 'heading' => ['type' => 'string', 'enum' => $headings], 'fact_ids' => ['type' => 'array', 'items' => ['type' => 'integer']]], 'required' => ['type', 'heading', 'fact_ids'], 'additionalProperties' => false]]], 'required' => ['sections'], 'additionalProperties' => false]
        );
        // Validate headings without comma-separated rules: approved phrases contain punctuation.
        Validator::make($result, ['sections' => 'required|array|size:'.($only ? 1 : 5), 'sections.*.type' => ['required', 'distinct', \Illuminate\Validation\Rule::in($only ? [$only] : self::TYPES)], 'sections.*.heading' => ['required', \Illuminate\Validation\Rule::in($headings)], 'sections.*.fact_ids' => 'present|array|max:40', 'sections.*.fact_ids.*' => ['integer', \Illuminate\Validation\Rule::in($facts->pluck('id')->all())]])->validate();
        $sections = [];
        $hasProducts = $facts->whereIn('fact_key', ['product', 'service'])->isNotEmpty();
        $hasContact = $facts->whereIn('fact_key', ['phone', 'email', 'address', 'city', 'website', 'social_profile', 'opening_hours', 'delivery'])->isNotEmpty();
        foreach ($result['sections'] as $item) {
            $type = $item['type'];
            $allowed = match ($type) { 'hero', 'about' => ['description', 'service'], 'products' => ['product', 'service'], 'contact' => ['phone', 'email', 'address', 'city', 'website', 'social_profile', 'opening_hours', 'delivery'], default => [] };
            $selected = $facts->whereIn('id', $item['fact_ids'])->whereIn('fact_key', $allowed);
            // Contact and product values are always rendered from the complete confirmed set.
            if (in_array($type, ['products', 'contact'])) $selected = $facts->whereIn('fact_key', $allowed);
            $selected = $selected->take(40);
            $sections[$type] = ['heading' => $item['heading'], 'description' => in_array($type, ['hero', 'about']) ? $selected->pluck('value')->implode(' · ') : '', 'button_text' => $type !== 'hero' ? '' : ($hasProducts ? 'Explore our collection' : ($hasContact ? 'Get in touch' : '')), 'fact_ids' => $selected->pluck('id')->values()->all(), 'image_ids' => []];
        }
        return $sections;
    }
    public function validateSection(Business $business, array $content): array
    {
        $data = Validator::make($content, ['heading' => 'required|string|max:180', 'description' => 'present|nullable|string|max:3000', 'button_text' => 'present|nullable|string|max:60', 'fact_ids' => 'present|array|max:40', 'fact_ids.*' => 'integer', 'image_ids' => 'present|array|max:12', 'image_ids.*' => 'integer'])->validate();
        $data['description'] = $data['description'] ?? '';
        $data['button_text'] = $data['button_text'] ?? '';
        $validFacts = $business->facts()->where('status', 'confirmed')->pluck('id')->all();
        $validImages = $business->files()->where('mime', 'like', 'image/%')->pluck('id')->all();
        if (array_diff($data['fact_ids'], $validFacts) || array_diff($data['image_ids'], $validImages)) $this->fail('This section references unconfirmed facts or unavailable images.');
        return $data;
    }
    public function validateStyles(array $styles): array
    {
        foreach (array_keys($styles) as $key) {
            if (!preg_match('/^(header|brand|nav|footer|hero|about|products|gallery|contact)(_(heading|label|body|button|image|card|entry|photo))?(_[0-9]+)?$/D', (string) $key)) {
                $this->fail('Unknown design component.');
            }
        }
        return Validator::make(['styles' => $styles], [
            'styles' => 'present|array|max:200',
            'styles.*' => 'array:background,color,size,font,weight,italic',
            'styles.*.background' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'styles.*.color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'styles.*.size' => 'integer|min:10|max:100',
            'styles.*.font' => 'in:sans,serif,mono',
            'styles.*.weight' => 'in:400,500,600,700,800',
            'styles.*.italic' => 'boolean',
        ])->validate()['styles'];
    }

    public function snapshot(Website $website): array
    {
        $business = $website->business;
        $facts = $business->facts()->where('status', 'confirmed')->get(['id', 'fact_key', 'value', 'source_id', 'confirmed_at']);
        $sections = $website->sections()->get();
        foreach ($sections as $section) $this->validateSection($business, $section->content_json);
        $imageIds = $sections->flatMap(fn ($section) => $section->content_json['image_ids'] ?? [])->unique();
        return ['name' => $facts->firstWhere('fact_key', 'name')?->value ?? $business->name, 'category' => $business->category, 'theme' => $website->theme, 'accent' => $website->accent, 'component_styles' => (object) ($website->component_styles ?? []), 'sections' => $sections->toArray(), 'facts' => $facts->toArray(), 'images' => $business->files()->whereIn('id', $imageIds)->get()->toArray(), 'revision' => $website->revision];
    }
    public function fail(string $message): never { throw ValidationException::withMessages(['content' => $message]); }
}
