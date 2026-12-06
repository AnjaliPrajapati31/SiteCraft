<?php
namespace App\Services;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class Research {
    private function call(string $endpoint, array $data): array
    {
        if (!config('sitecraft.tavily_key')) throw new RuntimeException('Add TAVILY_API_KEY to .env to enable web research. You can upload a document or enter details manually.');
        $response = Http::timeout(50)->withToken(config('sitecraft.tavily_key'))->post('https://api.tavily.com/'.$endpoint, $data);
        if (!$response->successful()) throw new RuntimeException('Web research failed (HTTP '.$response->status().'). Check your Tavily key and quota.');
        return $response->json();
    }
    public function search(string $name, ?string $city): array { return $this->call('search', ['query' => $name.' '.$city.' business address contact', 'max_results' => 6, 'include_raw_content' => true])['results'] ?? []; }
    public function extract(string $url): string
    {
        // Only Tavily receives the URL. The application never makes arbitrary outbound requests.
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');
        if (preg_match('/(^|\.)(instagram\.com|facebook\.com)$/', $host)) throw new RuntimeException('This platform may restrict automated access. Upload a brochure or enter your business details manually.');
        if (filter_var($host, FILTER_VALIDATE_IP) || !str_contains($host, '.') || preg_match('/\.(local|internal|test|localhost)$/', $host)) throw new RuntimeException('Please use a public business website URL.');
        $result = $this->call('extract', ['urls' => [$url], 'format' => 'text']);
        $text = $result['results'][0]['raw_content'] ?? '';
        if (!$text) throw new RuntimeException('This page could not be retrieved. Upload a document or enter its details manually.');
        return mb_substr($text, 0, 100000);
    }
}
