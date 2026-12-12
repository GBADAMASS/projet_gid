<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CollectionCase extends Model
{
    public const STATUSES = ['a_traiter', 'promesse', 'en_cours', 'contentieux', 'solde'];

    private const TRANSITIONS = [
        'a_traiter' => ['promesse', 'en_cours', 'contentieux', 'solde'],
        'promesse' => ['a_traiter', 'en_cours', 'contentieux', 'solde'],
        'en_cours' => ['a_traiter', 'promesse', 'contentieux', 'solde'],
        'contentieux' => ['en_cours', 'solde'],
        'solde' => [],
    ];

    protected $fillable = [
        'installment_contract_id', 'client_id', 'country_code', 'created_by',
        'status', 'promise_date', 'promise_amount', 'last_contact_at', 'notes', 'closed_at',
    ];

    protected $casts = [
        'promise_date' => 'date',
        'promise_amount' => 'integer',
        'last_contact_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    public function contract(): BelongsTo
    {
        return $this->belongsTo(InstallmentContract::class, 'installment_contract_id');
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function canTransitionTo(string $status): bool
    {
        return in_array($status, self::TRANSITIONS[$this->status] ?? [], true);
    }
}
