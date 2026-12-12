<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockTransfer extends Model
{
    protected $fillable = [
        'ref', 'from_warehouse_id', 'to_warehouse_id', 'status',
        'requested_by', 'received_by', 'requested_at', 'shipped_at', 'received_at', 'reject_reason',
    ];

    protected $casts = ['requested_at' => 'datetime', 'shipped_at' => 'datetime', 'received_at' => 'datetime'];

    public function fromWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'from_warehouse_id');
    }

    public function toWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'to_warehouse_id');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(StockTransferLine::class, 'transfer_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class, 'transfer_id');
    }
}
