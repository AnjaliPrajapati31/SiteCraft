<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class Source extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['retrieved_at' => 'datetime']; }
    public function business() { return $this->belongsTo(Business::class); }
    public function file() { return $this->hasOne(UploadedFile::class)->whereNull('visual_kind'); }
}
