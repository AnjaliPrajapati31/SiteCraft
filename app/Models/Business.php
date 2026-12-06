<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo, HasMany, HasOne};
class Business extends Model {
    protected $guarded = ['id'];
    public function user(): BelongsTo { return $this->belongsTo(User::class); }
    public function sources(): HasMany { return $this->hasMany(Source::class); }
    public function facts(): HasMany { return $this->hasMany(BusinessFact::class); }
    public function files(): HasMany { return $this->hasMany(UploadedFile::class); }
    public function website(): HasOne { return $this->hasOne(Website::class); }
}
