<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Order extends Model
{
    /** Order lifecycle. Mirrored in frontend/src/lib/orders.ts. */
    public const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

    /** Statuses in which the ordered quantities are taken out of stock. */
    public const STOCK_STATUSES = ['confirmed', 'shipped', 'delivered'];

    protected $fillable = [
        'reference', 'customer_name', 'customer_phone', 'customer_email', 'customer_address',
        'customer_city', 'notes', 'admin_notes', 'status', 'total',
    ];

    // stock_applied is managed only by changeStatus(), never mass-assigned
    protected $casts = [
        'total'         => 'decimal:2',
        'stock_applied' => 'boolean',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public static function newReference(): string
    {
        do {
            $ref = 'CMD-' . now()->format('Ymd') . '-' . Str::upper(Str::random(4));
        } while (static::where('reference', $ref)->exists());

        return $ref;
    }

    /**
     * Changes the status and keeps product stock consistent: quantities are
     * removed when the order is confirmed (or later status) and given back if
     * it goes back to pending or is cancelled.
     */
    public function changeStatus(string $status): void
    {
        DB::transaction(function () use ($status) {
            $needsStock = in_array($status, self::STOCK_STATUSES, true);

            if ($needsStock !== $this->stock_applied) {
                foreach ($this->items()->with('product')->get() as $item) {
                    if (!$item->product) {
                        continue; // product deleted since: nothing to adjust
                    }
                    $item->product->stock = $needsStock
                        ? max(0, $item->product->stock - $item->quantity)
                        : $item->product->stock + $item->quantity;
                    $item->product->save();
                }
                $this->stock_applied = $needsStock;
            }

            $this->status = $status;
            $this->save();
        });
    }
}
