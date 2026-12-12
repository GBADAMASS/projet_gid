<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Commission extends Model
{
    public const DRAFT = 'brouillon';

    public const VALIDATED = 'valide';

    public const PAID = 'paye';

    protected $fillable = [
        'agent_id', 'country_code', 'created_by', 'period_start', 'period_end',
        'conversion_amount', 'collection_amount', 'eligible_sales',
        'conversion_count', 'per_conversion_amount', 'commission_rate_percent',
        'commission_amount', 'status', 'validated_by', 'validated_at', 'paid_by', 'paid_at',
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end' => 'date',
        'conversion_amount' => 'integer',
        'collection_amount' => 'integer',
        'eligible_sales' => 'integer',
        'conversion_count' => 'integer',
        'per_conversion_amount' => 'integer',
        'commission_rate_percent' => 'decimal:2',
        'commission_amount' => 'integer',
        'validated_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by');
    }
}
