<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Installment extends Model
{
    protected $fillable = [
        'installment_contract_id', 'country_code', 'created_by', 'installment_number',
        'due_date', 'amount', 'paid_amount', 'status', 'paid_at',
    ];

    protected $casts = [
        'due_date' => 'date',
        'amount' => 'integer',
        'paid_amount' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function contract(): BelongsTo
    {
        return $this->belongsTo(InstallmentContract::class, 'installment_contract_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
