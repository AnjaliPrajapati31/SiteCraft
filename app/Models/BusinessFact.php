<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class BusinessFact extends Model {
    protected $guarded = ['id'];
    protected function casts(): array { return ['confirmed_at' => 'datetime']; }
}
