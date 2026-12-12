<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockLevel extends Model
{
    protected $fillable = ['stock_item_id', 'warehouse_id', 'physical', 'reserved', 'safety'];

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    /** Disponible = physique - réservé. */
    public function getAvailableAttribute(): int
    {
        return max(0, $this->physical - $this->reserved);
    }
}
