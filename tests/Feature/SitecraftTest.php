<?php
namespace Tests\Feature;
use App\Models\{User, Business, Website};
use App\Services\{WebsiteContent, FactExtractor, Research};
use App\Jobs\{GenerateWebsite, ProcessSource, ResearchBusiness};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\{Http, Queue, Storage};
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class SitecraftTest extends TestCase {
    use RefreshDatabase;
    private function business(): Business
    {
        $user = User::factory()->create(); $this->actingAs($user);
        $this->postJson('/api/businesses', ['name' => 'Honest Bakery', 'city' => 'Mumbai', 'category' => 'bakery'])->assertCreated();
        return Business::where('user_id', $user->id)->firstOrFail();
    }
    private function content(string $heading = 'Welcome'): array { return ['heading' => $heading, 'description' => '', 'button_text' => 'Explore', 'fact_ids' => [], 'image_ids' => []]; }
    private function hero(Business $b): Website
    {
        $w = $b->website; $w->sections()->create(['section_type' => 'hero', 'content_json' => $this->content(), 'visible' => true, 'sort_order' => 0]); return $w;
    }
    private function fakeGemini(array $json): void { config(['sitecraft.gemini_key' => 'fake-key']); Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode($json)]]]]]])]); }

    public function test_onboarding_accepts_minimal_details_and_confirms_only_owner_input(): void {
        $this->actingAs(User::factory()->create());
        $this->postJson('/api/businesses', ['name' => 'A Name', 'category' => 'service'])->assertCreated();
        $b = Business::first(); $this->assertNull($b->city); $this->assertSame(1, $b->facts()->count());
        $this->assertDatabaseHas('business_facts', ['fact_key' => 'name', 'status' => 'confirmed']);
    }
    public function test_onboarding_saves_custom_category_profile_and_pdf(): void
    {
        Queue::fake();
        Storage::fake('local');
        $this->actingAs(User::factory()->create());
        $url = 'https://www.instagram.com/example.business/';
        $pdf = UploadedFile::fake()->createWithContent('therapy-list.pdf', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
        $this->post('/api/businesses', ['name' => 'Example', 'category' => 'Physiotherapy clinic', 'social_url' => $url, 'pdf' => $pdf, 'theme' => 'signal'], ['Accept' => 'application/json'])->assertCreated();
        $business = Business::firstOrFail();
        $this->assertSame('Physiotherapy clinic', $business->category);
        $this->assertSame('signal', $business->website->theme);
        $this->assertTrue($business->facts()->where(['fact_key' => 'social_profile', 'value' => $url, 'status' => 'confirmed'])->exists());
        $this->assertTrue($business->sources()->where(['type' => 'link', 'url' => $url])->exists());
        $source = $business->sources()->where('type', 'pdf')->firstOrFail();
        $file = $business->files()->where('source_id', $source->id)->firstOrFail();
        Storage::disk('local')->assertExists($file->file_path);
        Queue::assertPushed(ProcessSource::class, fn ($job) => $job->sourceId === $source->id);
    }

    public function test_onboarding_rejects_invalid_attachments_before_creating_a_business(): void
    {
        $this->actingAs(User::factory()->create());
        $textFile = UploadedFile::fake()->createWithContent('example.txt', 'This is a plain text document.');
        $renamedFile = new UploadedFile($textFile->getPathname(), 'fake.pdf', 'application/pdf', null, true);
        $this->post('/api/businesses', ['name' => 'Example', 'category' => 'Other', 'social_url' => 'invalid', 'pdf' => $renamedFile], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors(['social_url', 'pdf']);
        $this->assertDatabaseCount('businesses', 0);
    }

    public function test_added_templates_survive_editing_and_publication(): void
    {
        $website = $this->hero($this->business());
        foreach (['signal', 'fiesta', 'jelly', 'relay', 'prism'] as $theme) {
            $this->putJson("/api/websites/$website->id/draft", ['revision' => $website->fresh()->revision, 'theme' => $theme, 'accent' => '#334455', 'sections' => []])->assertOk();
            $this->postJson("/api/websites/$website->id/publish", ['reviewed' => true, 'revision' => $website->fresh()->revision])->assertOk();
            $this->assertSame($theme, $website->fresh()->publishedVersion->snapshot_json['theme']);
        }
    }

    public function test_multi_file_intake_waits_for_research_and_review_then_builds_one_template_draft(): void
    {
        Storage::fake('local'); Queue::fake();
        config(['sitecraft.gemini_key' => 'test', 'sitecraft.tavily_key' => 'test']);
        $this->actingAs(User::factory()->create());
        $this->post('/api/businesses', [
            'ai_first' => '1', 'theme' => 'signal', 'name' => 'Orbit',
            'files' => [UploadedFile::fake()->image('front.jpg'), UploadedFile::fake()->create('prices.csv', 2, 'text/csv')],
            'social_urls' => ['https://www.instagram.com/orbit'], 'listing_url' => 'https://maps.google.com/?cid=123',
        ], ['Accept' => 'application/json'])->assertCreated();
        $b = Business::firstOrFail(); $w = $b->website;
        $this->assertSame(2, $b->files()->count());
        $this->assertSame('awaiting_review', $w->generation_status);
        Queue::assertPushed(ResearchBusiness::class, 1);
        Queue::assertNotPushed(GenerateWebsite::class);
        $this->post('/api/businesses/'.$b->id.'/sources', ['files' => [UploadedFile::fake()->image('studio.png'), UploadedFile::fake()->image('team.jpg')]], ['Accept' => 'application/json'])->assertOk();
        $this->assertSame(4, $b->files()->count());
        $b->sources()->update(['status' => 'ready']);
        $fact = $b->facts()->create(['fact_key' => 'phone', 'value' => '123', 'status' => 'pending']);
        \App\Services\FirstDraft::advance($b->id);
        Queue::assertNotPushed(GenerateWebsite::class);
        $this->patchJson("/api/businesses/$b->id/facts/$fact->id", ['status' => 'confirmed'])->assertOk();
        \App\Services\FirstDraft::advance($b->id);
        Queue::assertPushed(GenerateWebsite::class, 1);
        $this->fakeGemini(['sections' => array_map(fn ($type) => ['type' => $type, 'heading' => WebsiteContent::HEADINGS[0], 'fact_ids' => []], WebsiteContent::TYPES)]);
        (new GenerateWebsite($w->id, $w->fresh()->revision))->handle();
        $this->assertSame('idle', $w->fresh()->generation_status);
        $this->assertCount(5, $w->fresh()->sections);
        $this->assertCount(3, $w->sections()->where('section_type', 'gallery')->firstOrFail()->content_json['image_ids']);
        $this->assertSame('signal', $w->fresh()->theme);
    }

    public function test_photo_price_list_is_transcribed_and_only_proposes_facts_for_review(): void
    {
        Storage::fake('local'); Queue::fake();
        $b = $this->business();
        $this->post('/api/businesses/'.$b->id.'/sources', ['files' => [UploadedFile::fake()->image('prices.png')]], ['Accept' => 'application/json'])->assertOk();
        $source = $b->sources()->where('type', 'image')->firstOrFail();
        config(['sitecraft.gemini_key' => 'local-test']);
        $reply = fn ($data) => ['candidates' => [['content' => ['parts' => [['text' => json_encode($data)]]]]]];
        Http::fakeSequence()->push($reply(['text' => 'Haircut 500']))->push($reply(['facts' => [['key' => 'service', 'value' => 'Haircut 500', 'evidence' => 'Haircut 500']]]));
        (new ProcessSource($source->id))->handle();
        $this->assertSame('ready', $source->fresh()->status);
        $this->assertSame('Haircut 500', $source->fresh()->extracted_text);
        $this->assertDatabaseHas('business_facts', ['source_id' => $source->id, 'value' => 'Haircut 500', 'status' => 'pending']);
        Http::assertSent(fn ($request) => data_get($request->data(), 'contents.0.parts.1.inlineData.mimeType') === 'image/png');
    }

    public function test_component_appearance_is_validated_and_versioned(): void
    {
        $b = $this->business(); $w = $this->hero($b);
        $data = ['theme' => 'prism', 'accent' => '#123456', 'revision' => 1, 'sections' => []];
        $this->putJson("/api/websites/$w->id/draft", $data + ['component_styles' => ['hero_heading' => ['size' => 501]]])->assertUnprocessable();
        $styles = ['hero' => ['background' => '#282461', 'color' => '#ffffff'], 'hero_heading' => ['color' => '#f04e25', 'size' => 52, 'font' => 'serif', 'italic' => true]];
        $this->putJson("/api/websites/$w->id/draft", $data + ['component_styles' => $styles])->assertOk();
        $this->assertEquals($styles, $w->fresh()->component_styles);
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 2])->assertOk();
        $this->assertSame($b->category, $w->fresh()->publishedVersion->snapshot_json['category']);
        $data['revision'] = 2;
        $this->putJson("/api/websites/$w->id/draft", $data + ['component_styles' => []])->assertOk();
        $this->assertEquals($styles, $w->fresh()->publishedVersion->snapshot_json['component_styles']);
    }

    public function test_menu_photo_crops_are_added_to_draft_and_kept_private_until_publication(): void
    {
        Storage::fake('local'); Queue::fake(); $b = $this->business(); $w = $this->hero($b);
        $this->post('/api/businesses/'.$b->id.'/sources', ['files' => [UploadedFile::fake()->image('menu.png', 500, 400)]], ['Accept' => 'application/json'])->assertOk();
        $source = $b->sources()->where('type', 'image')->firstOrFail();
        $this->fakeGemini(['text' => '', 'regions' => [['page' => 1, 'box' => [0,0,500,500], 'label' => 'Menu photo']], 'subject' => '']);
        (new ProcessSource($source->id))->handle();
        $image = $b->files()->where('visual_kind', 'crop')->firstOrFail();
        $this->assertSame([$image->id], $w->sections()->where('section_type', 'hero')->first()->content_json['image_ids']);
        $this->assertSame([250,200], array_slice(getimagesize(Storage::disk('local')->path($image->file_path)),0,2));
        (new ProcessSource($source->id))->handle();
        $this->assertSame(1, $b->files()->where('visual_kind', 'crop')->count());
        auth()->logout(); $this->get('/media/'.$image->id)->assertNotFound();
        $this->actingAs($b->user);
        $this->postJson("/api/websites/$w->id/publish", ['revision' => $w->fresh()->revision, 'reviewed' => true])->assertOk();
        auth()->logout(); $this->get('/media/'.$image->id)->assertOk();
    }

    public function test_clear_keeps_publication_and_delete_removes_only_owned_business(): void
    {
        Storage::fake('local');
        $b = $this->business(); $w = $this->hero($b);
        Storage::disk('local')->put("businesses/$b->id/photo", 'image');
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 1])->assertOk();
        $this->actingAs(User::factory()->create());
        $this->deleteJson("/api/businesses/$b->id")->assertNotFound();
        $this->deleteJson("/api/websites/$w->id/draft", ['revision' => 1])->assertNotFound();
        $this->actingAs($b->user);
        $this->deleteJson("/api/websites/$w->id/draft", ['revision' => 0])->assertConflict();
        $this->deleteJson("/api/websites/$w->id/draft", ['revision' => 1])->assertOk();
        $this->assertCount(0, $w->fresh()->sections);
        $this->get('/sites/'.$w->slug)->assertOk()->assertSee('Welcome');
        $this->deleteJson("/api/businesses/$b->id")->assertOk();
        $this->get('/sites/'.$w->slug)->assertNotFound();
        Storage::disk('local')->assertMissing("businesses/$b->id/photo");
    }

    public function test_guests_and_other_owners_cannot_access_workspaces_or_mutations(): void {
        $b = $this->business(); $w = $this->hero($b);
        $this->actingAs(User::factory()->create());
        $this->getJson('/api/workspace')->assertJsonCount(0, 'businesses');
        $this->putJson('/api/websites/'.$w->id.'/sections/hero', ['content' => $this->content(), 'visible' => true, 'revision' => 1])->assertNotFound();
        $this->postJson('/api/businesses/'.$b->id.'/facts', ['fact_key' => 'phone', 'value' => '123'])->assertNotFound();
        $this->postJson('/api/websites/'.$w->id.'/publish', ['reviewed' => true, 'revision' => 1])->assertNotFound();
        $this->get('/preview/'.$w->id)->assertNotFound();
        auth()->logout(); $this->getJson('/api/workspace')->assertUnauthorized();
    }
    public function test_confirming_a_conflicting_phone_explicitly_rejects_alternatives(): void {
        $b = $this->business();
        $a = $b->facts()->create(['fact_key' => 'phone', 'value' => '111', 'status' => 'pending']);
        $other = $b->facts()->create(['fact_key' => 'phone', 'value' => '222', 'status' => 'pending']);
        $this->patchJson("/api/businesses/$b->id/facts/$a->id", ['status' => 'confirmed'])->assertOk();
        $this->assertSame('confirmed', $a->fresh()->status); $this->assertSame('rejected', $other->fresh()->status);
        $this->assertNotNull($a->fresh()->confirmed_at);
    }
    public function test_publish_blocks_pending_facts_and_requires_explicit_review(): void {
        $b = $this->business(); $w = $this->hero($b);
        $f = $b->facts()->create(['fact_key' => 'phone', 'value' => '111', 'status' => 'pending']);
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 1])->assertUnprocessable();
        $f->update(['status' => 'rejected']);
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => false, 'revision' => 1])->assertUnprocessable();
        $this->assertSame(0, $w->versions()->count());
    }
    public function test_draft_edits_do_not_mutate_published_snapshots(): void {
        $b = $this->business(); $w = $this->hero($b);
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 1])->assertOk();
        $first = $w->versions()->first();
        $this->putJson("/api/websites/$w->id/sections/hero", ['content' => $this->content('Updated draft'), 'visible' => true, 'revision' => 1])->assertOk();
        $this->assertSame('Welcome', $first->fresh()->snapshot_json['sections'][0]['content_json']['heading']);
        $this->get('/sites/'.$w->slug)->assertOk()->assertSee('Welcome');
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 2])->assertOk();
        $this->assertSame(2, $w->versions()->count());
        $this->assertSame('Updated draft', $w->fresh()->publishedVersion->snapshot_json['sections'][0]['content_json']['heading']);
        $this->assertSame('Welcome', $first->fresh()->snapshot_json['sections'][0]['content_json']['heading']);
    }
    public function test_stale_edits_and_stale_publications_are_rejected(): void {
        $b = $this->business(); $w = $this->hero($b); $w->update(['revision' => 4]);
        $this->putJson("/api/websites/$w->id/sections/hero", ['content' => $this->content('Stale'), 'visible' => true, 'revision' => 1])->assertConflict();
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 1])->assertConflict();
        $this->assertSame('Welcome', $w->sections()->first()->content_json['heading']);
    }
    public function test_foreign_or_unconfirmed_facts_and_foreign_images_are_rejected(): void {
        $b = $this->business(); $w = $this->hero($b);
        $f = $b->facts()->create(['fact_key' => 'phone', 'value' => '111', 'status' => 'pending']);
        $content = $this->content(); $content['fact_ids'] = [$f->id];
        $this->putJson("/api/websites/$w->id/sections/contact", ['content' => $content, 'visible' => true, 'revision' => 1])->assertUnprocessable();
        $content['fact_ids'] = []; $content['image_ids'] = [999999];
        $this->putJson("/api/websites/$w->id/sections/gallery", ['content' => $content, 'visible' => true, 'revision' => 1])->assertUnprocessable();
    }
    public function test_atomic_draft_save_rolls_back_all_sections_on_validation_error(): void {
        $b = $this->business(); $w = $this->hero($b); $bad = $this->content(); $bad['fact_ids'] = [999999];
        $this->putJson("/api/websites/$w->id/draft", ['revision' => 1, 'theme' => 'relay', 'accent' => '#abcdef', 'sections' => [['section_type' => 'hero', 'visible' => true, 'content_json' => $this->content('Should roll back')], ['section_type' => 'about', 'visible' => true, 'content_json' => $bad]]])->assertUnprocessable();
        $this->assertSame('Welcome', $w->sections()->first()->content_json['heading']); $this->assertSame(1, $w->fresh()->revision); $this->assertSame('fiesta', $w->fresh()->theme);
    }
    public function test_unpublish_removes_public_access_but_preserves_history(): void {
        $b = $this->business(); $w = $this->hero($b);
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 1])->assertOk();
        $this->postJson("/api/websites/$w->id/unpublish")->assertOk();
        $this->get('/sites/'.$w->slug)->assertNotFound(); $this->assertSame(1, $w->versions()->count());
    }
    public function test_extraction_discards_fabricated_facts_and_preserves_evidence(): void {
        $b = $this->business(); $s = $b->sources()->create(['type' => 'notes', 'title' => 'Menu', 'status' => 'ready', 'extracted_text' => 'Chocolate cake — ₹500']);
        $this->fakeGemini(['facts' => [['key' => 'product', 'value' => 'Chocolate cake — ₹500', 'evidence' => 'Chocolate cake — ₹500'], ['key' => 'phone', 'value' => '9876543210', 'evidence' => 'Chocolate cake — ₹500']]]);
        app(FactExtractor::class)->extract($s);
        $this->assertDatabaseHas('business_facts', ['source_id' => $s->id, 'value' => 'Chocolate cake — ₹500', 'status' => 'pending']);
        $this->assertDatabaseMissing('business_facts', ['value' => '9876543210']);
    }
    public function test_section_regeneration_leaves_other_sections_untouched(): void {
        $b = $this->business(); $w = $this->hero($b);
        $w->sections()->create(['section_type' => 'about', 'content_json' => $this->content('Original about'), 'sort_order' => 1]);
        $this->fakeGemini(['sections' => [['type' => 'hero', 'heading' => WebsiteContent::HEADINGS[0], 'fact_ids' => []]]]);
        (new GenerateWebsite($w->id, 1, 'hero', 'Warmer'))->handle();
        $this->assertSame('Original about', $w->sections()->where('section_type', 'about')->first()->content_json['heading']);
        $this->assertSame(WebsiteContent::HEADINGS[0], $w->sections()->where('section_type', 'hero')->first()->content_json['heading']);
        Http::assertSent(fn ($req) => str_contains($req->body(), 'Warmer'));
    }
    public function test_ai_cannot_add_arbitrary_claims_or_unknown_fact_ids(): void {
        $b = $this->business(); $w = $this->hero($b);
        $this->fakeGemini(['sections' => [['type' => 'hero', 'heading' => 'Award-winning since 1980. Call 9876543210.', 'fact_ids' => [999999]]]]);
        (new GenerateWebsite($w->id, 1, 'hero'))->handle();
        $this->assertSame('failed', $w->fresh()->generation_status);
        $this->assertSame('Welcome', $w->sections()->first()->content_json['heading']);
    }
    public function test_generation_never_overwrites_a_newer_draft(): void {
        $b = $this->business(); $w = $this->hero($b); $w->update(['revision' => 2]);
        $this->fakeGemini(['sections' => [['type' => 'hero', 'heading' => WebsiteContent::HEADINGS[0], 'fact_ids' => []]]]);
        (new GenerateWebsite($w->id, 1, 'hero'))->handle();
        $this->assertSame('Welcome', $w->sections()->first()->content_json['heading']);
        $this->assertStringContainsString('newer edits', $w->fresh()->generation_error);
    }
    public function test_missing_keys_return_actionable_errors_without_fake_results(): void {
        config(['sitecraft.gemini_key' => null, 'sitecraft.tavily_key' => null]);
        $b = $this->business(); $w = $b->website;
        $this->postJson("/api/websites/$w->id/generate")->assertUnprocessable();
        $this->postJson("/api/businesses/$b->id/research")->assertUnprocessable();
        $s = $b->sources()->create(['type' => 'notes', 'title' => 'Notes', 'extracted_text' => 'Cake — ₹500']);
        (new ProcessSource($s->id))->handle();
        $this->assertSame('failed', $s->fresh()->status); $this->assertSame('Cake — ₹500', $s->fresh()->extracted_text);
        $this->assertStringContainsString('GEMINI_API_KEY', $s->fresh()->error);
    }
    public function test_search_results_stay_candidates_until_owner_selects(): void {
        config(['sitecraft.tavily_key' => 'fake']);
        $b = $this->business(); $s = $b->sources()->create(['type' => 'research', 'title' => 'Search']);
        Http::fake(['api.tavily.com/search' => Http::response(['results' => [['title' => 'Bakery Andheri', 'url' => 'https://example.com/andheri', 'content' => 'Andheri, Mumbai'], ['title' => 'Bakery Dadar', 'url' => 'https://example.com/dadar', 'content' => 'Dadar, Mumbai']]])]);
        (new ResearchBusiness($s->id))->handle();
        $this->assertSame(2, $b->sources()->where('status', 'candidate')->count());
        $this->assertSame(2, $b->facts()->count());
        $this->expectException(ValidationException::class); app(WebsiteContent::class)->assertReady($b);
    }
    public function test_restricted_social_urls_are_not_scraped(): void {
        Http::preventStrayRequests();
        $this->expectException(\RuntimeException::class); $this->expectExceptionMessage('manual');
        app(Research::class)->extract('https://www.instagram.com/example');
    }
    public function test_image_upload_is_private_until_referenced_in_public_snapshot(): void {
        Queue::fake(); Storage::fake('local');
        $b = $this->business(); $w = $this->hero($b);
        $this->postJson("/api/businesses/$b->id/sources", ['file' => UploadedFile::fake()->image('photo.jpg')])->assertOk();
        $file = $b->files()->first(); $fileSource = $b->sources()->where('type', 'image')->first(); $fileSource->update(['status' => 'ready']);
        $this->get('/media/'.$file->id)->assertOk();
        auth()->logout(); $this->get('/media/'.$file->id)->assertNotFound();
        $this->actingAs($b->user); $content = $this->content(); $content['image_ids'] = [$file->id];
        $this->putJson("/api/websites/$w->id/sections/hero", ['content' => $content, 'visible' => true, 'revision' => 2])->assertOk();
        $this->postJson("/api/websites/$w->id/publish", ['reviewed' => true, 'revision' => 3])->assertOk();
        auth()->logout(); $this->get('/media/'.$file->id)->assertOk();
    }
    public function test_invalid_file_types_are_rejected(): void {
        Storage::fake('local'); $b = $this->business();
        $this->postJson("/api/businesses/$b->id/sources", ['file' => UploadedFile::fake()->create('script.php', 2, 'application/x-httpd-php')])->assertUnprocessable();
        $this->assertSame(0, $b->files()->count());
    }
    private function menuPdf(): string
    {
        $stream = "BT /F1 12 Tf 50 700 Td (Chocolate Cake - INR 500) Tj ET";
        $objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length '.strlen($stream)." >>\nstream\n".$stream."\nendstream"];
        $pdf = "%PDF-1.4\n"; $offsets = [0];
        foreach ($objects as $i => $object) { $offsets[] = strlen($pdf); $pdf .= ($i + 1)." 0 obj\n".$object."\nendobj\n"; }
        $xref = strlen($pdf); $pdf .= "xref\n0 6\n0000000000 65535 f \n";
        foreach (array_slice($offsets, 1) as $offset) $pdf .= sprintf("%010d 00000 n \n", $offset);
        $pdf .= "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n".$xref."\n%%EOF";
        return $pdf;
    }
    public function test_pdf_page_regions_are_rendered_and_cropped(): void
    {
        if (!(new \Symfony\Component\Process\ExecutableFinder)->find('pdftoppm')) $this->markTestSkipped('Poppler is provided by the Docker image.');
        Storage::fake('local'); $b = $this->business();
        Storage::disk('local')->put('menu.pdf', $this->menuPdf());
        $source = $b->sources()->create(['type' => 'pdf', 'title' => 'Menu']);
        $b->files()->create(['source_id' => $source->id, 'file_path' => 'menu.pdf', 'original_name' => 'menu.pdf', 'mime' => 'application/pdf']);
        $this->fakeGemini(['regions' => [['page' => 1, 'box' => [0,0,500,500], 'label' => 'Menu detail']], 'subject' => 'Menu', 'text' => '', 'facts' => []]);
        (new ProcessSource($source->id))->handle();
        $this->assertSame('ready', $source->fresh()->status);
        $crop = $b->files()->where('visual_kind', 'crop')->firstOrFail();
        $info = getimagesize(Storage::disk('local')->path($crop->file_path));
        $this->assertSame(720, $info[1]);
    }

    public function test_pdf_text_is_extracted_and_retained_before_fact_processing(): void {
        Storage::fake('local'); $b = $this->business();
        $pdf = $this->menuPdf();
        Storage::disk('local')->put('menu.pdf', $pdf);
        $s = $b->sources()->create(['type' => 'pdf', 'title' => 'Menu PDF']);
        $file = $b->files()->create(['source_id' => $s->id, 'file_path' => 'menu.pdf', 'original_name' => 'menu.pdf', 'mime' => 'application/pdf']);
        config(['sitecraft.gemini_key' => 'fake']);
        $reply = fn ($data) => ['candidates' => [['content' => ['parts' => [['text' => json_encode($data)]]]]]];
        $picture = UploadedFile::fake()->image('illustration.jpg', 160, 120);
        Http::fakeSequence()->push($reply(['text' => '', 'regions' => [], 'subject' => 'Chocolate cake']))
            ->push(['candidates' => [['content' => ['parts' => [['inlineData' => ['data' => base64_encode(file_get_contents($picture->getPathname()))]]]]]]])
            ->push($reply(['facts' => [['key' => 'product', 'value' => 'Chocolate Cake - INR 500', 'evidence' => 'Chocolate Cake - INR 500']]]));
        (new ProcessSource($s->id))->handle();
        $derived = $b->files()->where('visual_kind', 'illustration')->firstOrFail();
        Storage::disk('local')->assertExists($derived->file_path);
        $this->assertSame($file->id, $s->fresh()->file->id);
        $this->assertSame('ready', $s->fresh()->status);
        $this->assertStringContainsString('Chocolate Cake - INR 500', $file->fresh()->extracted_text);
        $this->assertDatabaseHas('business_facts', ['source_id' => $s->id, 'value' => 'Chocolate Cake - INR 500', 'status' => 'pending']);
    }
    public function test_source_ignore_revokes_its_facts_and_unknown_contact_is_absent(): void {
        $b = $this->business(); $w = $this->hero($b);
        $s = $b->sources()->create(['type' => 'notes', 'title' => 'Old brochure', 'status' => 'ready']);
        $f = $b->facts()->create(['source_id' => $s->id, 'fact_key' => 'phone', 'value' => '123', 'status' => 'confirmed']);
        $this->postJson("/api/businesses/$b->id/sources/$s->id", ['action' => 'ignore'])->assertOk();
        $this->assertSame('rejected', $f->fresh()->status);
        $snapshot = app(WebsiteContent::class)->snapshot($w);
        $this->assertFalse(collect($snapshot['facts'])->contains('fact_key', 'phone'));
    }
}
