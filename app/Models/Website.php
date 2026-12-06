<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Website extends Model {
    protected $casts = ['component_styles' => 'array'];
    protected $guarded = ['id'];
    public function business() { return $this->belongsTo(Business::class); }
    public function sections() { return $this->hasMany(WebsiteSection::class)->orderBy('sort_order'); }
    public function versions() { return $this->hasMany(WebsiteVersion::class)->orderByDesc('version_number'); }
    public function publishedVersion() { return $this->belongsTo(WebsiteVersion::class, 'published_version_id'); }
}
