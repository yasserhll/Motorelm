<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Warranty extends Model
{
    /** Window for the "Expire bientôt" filter / dashboard card. Mirrored in the frontend. */
    public const EXPIRING_SOON_DAYS = 30;

    protected $fillable = [
        'product_id', 'client_name', 'client_phone', 'reference', 'chassis_number',
        'warranty_start_date', 'warranty_end_date', 'notes',
    ];

    protected $casts = [
        'warranty_start_date' => 'date',
        'warranty_end_date'   => 'date',
        'is_voided'           => 'boolean',
        'voided_at'           => 'datetime',
    ];

    // is_voided/voided_reason/voided_at/voided_by are intentionally excluded
    // from $fillable — they may only change through the dedicated void()/
    // restore() controller actions, not the generic update() endpoint.
    protected $appends = ['is_active', 'status'];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    // Named voidedByUser (not voidedBy) because Eloquent snake_cases relation
    // names for array/JSON output — 'voidedBy' would serialize to the key
    // "voided_by", colliding with and silently overwriting the raw FK column.
    public function voidedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function getIsActiveAttribute(): bool
    {
        return $this->status === 'active';
    }

    public function getStatusAttribute(): string
    {
        if ($this->is_voided) {
            return 'voided';
        }

        // Cast to 'date' truncates time to 00:00:00, so compare against
        // today's start-of-day — otherwise a warranty ending "today" would
        // already read as expired once the clock passes midnight.
        if ($this->warranty_end_date !== null && $this->warranty_end_date->greaterThanOrEqualTo(now()->startOfDay())) {
            return 'active';
        }

        return 'expired';
    }
}
