<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CommissionRate extends Model
{
    protected $fillable = [
        'country_code', 'per_conversion', 'rate_on_collected', 'actif', 'created_by',
    ];

    protected $casts = [
        'per_conversion' => 'integer',
        'rate_on_collected' => 'decimal:2',
        'actif' => 'boolean',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
