<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StockItem extends Model
{
    protected $fillable = [
        'country', 'sku', 'barcode', 'category_id', 'name', 'unit',
        'cost_price', 'sale_price', 'threshold', 'safety_stock',
        'has_serial', 'has_lots', 'track_expiry', 'active',
    ];

    protected $casts = ['has_serial' => 'boolean', 'has_lots' => 'boolean', 'track_expiry' => 'boolean', 'active' => 'boolean'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function levels(): HasMany
    {
        return $this->hasMany(StockLevel::class);
    }

    public function serialNumbers(): HasMany
    {
        return $this->hasMany(SerialNumber::class);
    }

    public function lots(): HasMany
    {
        return $this->hasMany(Lot::class);
    }

    public function movements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    /** Quantité disponible dans un entrepôt (physique - réservé). */
    public function availableIn(string $warehouseId): int
    {
        $level = $this->levels->firstWhere('warehouse_id', $warehouseId);
        if (!$level) return 0;
        return max(0, $level->physical - $level->reserved);
    }

    /** Articles pour un pays (isolation section A). */
    public function scopeForCountry($query, string $country)
    {
        return $query->where('country', $country);
    }
}
