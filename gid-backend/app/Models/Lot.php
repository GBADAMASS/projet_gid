<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Lot extends Model
{
    protected $fillable = ['stock_item_id', 'code', 'expiry', 'qty'];

    protected $casts = ['expiry' => 'date', 'qty' => 'array'];

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }

    /** Tri FEFO : premier expiré d'abord. */
    public function scopeFefo($query)
    {
        return $query->orderBy('expiry');
    }
}
