<?php
namespace Database\Seeders;
use App\Models\{User, Business};
use App\Services\WebsiteContent;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
class SitecraftDemoSeeder extends Seeder {
    public function run(): void
    {
        if (app()->environment('production')) throw new \RuntimeException('Demo fixtures must not be seeded in production.');
        $user = User::firstOrCreate(['email' => 'demo@sitecraft.test'], ['name' => 'Alex Morgan', 'password' => Hash::make('DemoPassword!2026'), 'email_verified_at' => now()]);
        if (Business::where('user_id', $user->id)->exists()) return;
        foreach ([['Sweet Crumbs', 'Mumbai', 'bakery', 'sweet-crumbs-demo', '#866143'], ['Lumière Studio', 'Bengaluru', 'salon', 'lumiere-studio-demo', '#9b657d']] as [$name, $city, $category, $slug, $accent]) {
            $b = Business::create(['user_id' => $user->id, 'name' => $name, 'city' => $city, 'category' => $category]);
            $source = $b->sources()->create(['type' => 'manual', 'title' => 'Fictional demo fixture — '.$name, 'status' => 'ready', 'extracted_text' => 'Fictional sample data for an interview demonstration, not a real business.', 'retrieved_at' => now()]);
            $rows = $category === 'bakery' ? [['name', $name], ['city', $city], ['description', 'Cakes, pastries and a little everyday joy.'], ['service', 'Custom cakes for your celebrations.'], ['product', 'Chocolate cake — ₹500'], ['product', 'Vanilla cake — ₹450'], ['product', 'Butter croissant — ₹120']] : [['name', $name], ['city', $city], ['description', 'A space for hair, beauty and a moment of calm.'], ['service', 'Haircuts and personalised styling.'], ['product', 'Signature haircut — ₹800'], ['product', 'Hair spa — ₹1,500']];
            foreach ($rows as [$key, $value]) $b->facts()->create(['source_id' => $source->id, 'fact_key' => $key, 'value' => $value, 'status' => 'confirmed', 'confirmed_at' => now(), 'evidence' => 'Fictional sample data: '.$value]);
            $w = $b->website()->create(['slug' => $slug, 'theme' => $category === 'bakery' ? 'fiesta' : 'jelly', 'accent' => $accent]);
            $facts = $b->facts()->get();
            foreach (WebsiteContent::TYPES as $i => $type) {
                $heading = match($type) { 'hero' => $category === 'bakery' ? 'A little sweeter. Every day.' : 'A little time. Just for you.', 'about' => 'Our story, your everyday', 'products' => $category === 'bakery' ? 'Find your favourite' : 'A moment of self-care', 'gallery' => 'A closer look', default => 'Let’s connect' };
                $ids = $facts->whereIn('fact_key', match($type) { 'hero', 'about' => ['description', 'service'], 'products' => ['product'], 'contact' => ['city'], default => [] })->pluck('id')->all();
                $w->sections()->create(['section_type' => $type, 'sort_order' => $i, 'visible' => $type !== 'gallery', 'content_json' => ['heading' => $heading, 'description' => in_array($type, ['hero', 'about']) ? $facts->where('fact_key', 'description')->first()->value : '', 'button_text' => $type === 'hero' ? 'Explore our collection' : '', 'fact_ids' => $ids, 'image_ids' => []]]);
            }
            if ($category === 'bakery') {
                $version = $w->versions()->create(['version_number' => 1, 'snapshot_json' => app(WebsiteContent::class)->snapshot($w), 'published_at' => now()]);
                $w->update(['status' => 'published', 'published_version_id' => $version->id, 'reviewed_revision' => 1]);
            } else {
                foreach (['Demo brochure' => '+91 00000 11111', 'Demo listing' => '+91 00000 22222'] as $label => $value) {
                    $s = $b->sources()->create(['type' => 'notes', 'title' => $label.' (fictional)', 'status' => 'ready', 'extracted_text' => 'Fictional contact example: '.$value, 'retrieved_at' => now()]);
                    $b->facts()->create(['source_id' => $s->id, 'fact_key' => 'phone', 'value' => $value, 'status' => 'pending', 'evidence' => $s->extracted_text]);
                }
            }
        }
    }
}
