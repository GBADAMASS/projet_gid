<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Delivery extends Model
{
    protected $fillable = [
        'country', 'ref', 'warehouse_id', 'client_id', 'serial_number_id',
        'purchase_id', 'driver_id', 'status', 'address', 'latitude', 'longitude',
        'signature', 'photo', 'failure_reason', 'failure_note', 'scheduled_at', 'started_at', 'completed_at',
    ];

    protected $casts = [
        'latitude' => 'decimal:7',
        'longitude' => 'decimal:7',
        'scheduled_at' => 'datetime',
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function serialNumber(): BelongsTo
    {
        return $this->belongsTo(SerialNumber::class);
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'driver_id');
    }

    public function scopeForCountry($query, string $country)
    {
        return $query->where('country', $country);
    }

    public function scopeForDriver($query, string $driverId)
    {
        return $query->where('driver_id', $driverId)
            ->whereIn('status', ['a_livrer', 'en_route']);
    }
}
