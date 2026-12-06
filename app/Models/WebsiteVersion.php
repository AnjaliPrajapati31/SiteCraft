<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class WebsiteVersion extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['snapshot_json' => 'array', 'published_at' => 'datetime']; }
}
