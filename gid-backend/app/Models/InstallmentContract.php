<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class InstallmentContract extends Model
{
    public const ACTIVE = 'actif';

    public const SETTLED = 'solde';

    public const ARCHIVED = 'archive';

    protected $fillable = [
        'payment_plan_id', 'client_id', 'purchase_id', 'country_code', 'created_by',
        'principal_amount', 'fee_amount', 'total_amount', 'paid_amount', 'fee_percent',
        'installment_count', 'frequency', 'status', 'rescheduled_from_id',
        'superseded_by_id', 'reschedule_reason', 'archived_at',
    ];

    protected $casts = [
        'principal_amount' => 'integer',
        'fee_amount' => 'integer',
        'total_amount' => 'integer',
        'paid_amount' => 'integer',
        'fee_percent' => 'decimal:2',
        'archived_at' => 'datetime',
    ];

    public function plan(): BelongsTo
    {
        return $this->belongsTo(PaymentPlan::class, 'payment_plan_id');
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function installments(): HasMany
    {
        return $this->hasMany(Installment::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(InstallmentPayment::class);
    }

    public function collectionCase(): HasOne
    {
        return $this->hasOne(CollectionCase::class);
    }

    public function predecessor(): BelongsTo
    {
        return $this->belongsTo(self::class, 'rescheduled_from_id');
    }

    public function successor(): BelongsTo
    {
        return $this->belongsTo(self::class, 'superseded_by_id');
    }

    public function balanceDue(): int
    {
        return max(0, $this->total_amount - $this->paid_amount);
    }

    public function principalBalance(): int
    {
        return max(0, $this->principal_amount - min($this->paid_amount, $this->principal_amount));
    }
}
