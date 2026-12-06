<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class UploadedFile extends Model {
    protected $guarded = ['id'];
    public function source() { return $this->belongsTo(Source::class); }
    protected $appends = ['url'];
    protected $hidden = ['file_path', 'extracted_text'];
    public function getUrlAttribute(): ?string { return str_starts_with($this->mime, 'image/') ? url('/media/'.$this->id) : null; }
}
