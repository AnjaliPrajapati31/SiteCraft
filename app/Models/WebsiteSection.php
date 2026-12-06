<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class WebsiteSection extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['content_json' => 'array', 'visible' => 'boolean']; }
}
