<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    /** Stock at or below this (but above 0) counts as "stock faible". Mirrored in the frontend. */
    public const LOW_STOCK_THRESHOLD = 3;

    protected $fillable = [
        'category_id', 'name', 'slug', 'description', 'price', 'original_price',
        'image', 'images', 'brand', 'model', 'year', 'is_electric',
        'is_featured', 'is_available', 'stock', 'specifications',
    ];

    protected $casts = [
        'price'          => 'decimal:2',
        'original_price' => 'decimal:2',
        'images'         => 'array',
        'specifications' => 'array',
        'is_electric'    => 'boolean',
        'is_featured'    => 'boolean',
        'is_available'   => 'boolean',
    ];

    protected $appends = ['image_url', 'image_urls', 'discount_percent'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function warranties(): HasMany
    {
        return $this->hasMany(Warranty::class);
    }

    public function getImageUrlAttribute(): ?string
    {
        // Relative path, not an absolute host-bound URL (e.g. asset()) — the
        // frontend proxies /storage to the API, so this works from any device
        // that can reach the frontend, regardless of the API's own host/IP.
        return $this->image ? '/storage/' . $this->image : null;
    }

    public function getImageUrlsAttribute(): array
    {
        return collect($this->images ?? [])
            ->map(fn($path) => '/storage/' . $path)
            ->values()
            ->all();
    }

    public function getDiscountPercentAttribute(): ?int
    {
        if ($this->original_price && $this->original_price > $this->price) {
            return (int) round((($this->original_price - $this->price) / $this->original_price) * 100);
        }
        return null;
    }
}
