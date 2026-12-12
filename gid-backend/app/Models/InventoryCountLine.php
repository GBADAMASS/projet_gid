<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryCountLine extends Model
{
    protected $fillable = ['inventory_count_id', 'stock_item_id', 'location_id', 'qty_expected', 'qty_counted', 'variance', 'motive', 'counted_by', 'counted_at'];

    protected $casts = ['counted_at' => 'datetime', 'qty_expected' => 'integer', 'qty_counted' => 'integer', 'variance' => 'integer'];

    public function countedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'counted_by');
    }

    public function inventoryCount(): BelongsTo
    {
        return $this->belongsTo(InventoryCount::class);
    }

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }
}
