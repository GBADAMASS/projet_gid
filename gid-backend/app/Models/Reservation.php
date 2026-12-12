<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Reservation extends Model
{
    protected $fillable = ['stock_item_id', 'warehouse_id', 'contract_ref', 'client_id', 'qty', 'expires_at', 'status'];

    protected $casts = ['expires_at' => 'datetime'];

    public function stockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class);
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /** Réservations expirées (libération automatique). */
    public function scopeExpired($query)
    {
        return $query->where('expires_at', '<', now())->where('status', 'active');
    }

    /** Réservations actives. */
    public function scopeActive($query)
    {
        return $query->where('status', 'active');
    }
}
