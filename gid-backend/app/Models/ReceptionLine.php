<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReceptionLine extends Model
{
    protected $fillable = [
        'reception_id', 'purchase_order_line_id', 'stock_item_id', 'item_name',
        'qty_expected', 'qty_received', 'serial_numbers',
        'lot_number', 'expiry_date', 'condition', 'damage_photo', 'damage_note',
    ];

    protected $casts = [
        'serial_numbers' => 'array',
        'expiry_date' => 'date',
    ];

    public function reception(): BelongsTo
    {
        return $this->belongsTo(Reception::class);
    }

    public function purchaseOrderLine(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrderLine::class);
    }

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }
}
