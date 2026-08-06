<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'slug', 'description', 'image', 'type', 'is_active', 'order'];

    protected $casts = ['is_active' => 'boolean'];

    protected $appends = ['image_url'];

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function getImageUrlAttribute(): ?string
    {
        // Relative path — see Product::getImageUrlAttribute() for why.
        return $this->image ? '/storage/' . $this->image : null;
    }
}
