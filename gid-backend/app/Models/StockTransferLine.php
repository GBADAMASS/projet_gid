<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockTransferLine extends Model
{
    protected $fillable = ['transfer_id', 'stock_item_id', 'qty_requested', 'qty_sent', 'qty_received'];

    public function transfer(): BelongsTo
    {
        return $this->belongsTo(StockTransfer::class, 'transfer_id');
    }

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }

    public function serials(): HasMany
    {
        return $this->hasMany(StockTransferSerial::class, 'transfer_line_id');
    }
}
