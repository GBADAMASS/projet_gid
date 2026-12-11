<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Operation extends Model
{
    public const METHODS = ['especes', 'mobile_money'];

    public const REJECT_REASONS = [
        'Reçu illisible', 'Reçu déjà utilisé', 'Montant non reçu en caisse', 'Écart montant reçu / déclaré', 'Autre',
    ];

    protected $fillable = [
        'uuid', 'receipt_number', 'client_id', 'purchase_id', 'agent_id', 'agency_id', 'country', 'amount', 'method',
        'captured_at', 'synced_at', 'sync', 'validation', 'validated_by', 'validated_at', 'reject_reason', 'comment',
    ];

    protected $casts = [
        'captured_at' => 'datetime',
        'synced_at' => 'datetime',
        'validated_at' => 'datetime',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    /** Un numéro de reçu physique ne sert qu'une fois par pays (section E), sauf si l'opération a été rejetée. */
    public static function receiptUsed(string $country, string $receipt): bool
    {
        return static::where('country', $country)->where('receipt_number', $receipt)
            ->where('validation', '!=', 'rejete')->exists();
    }
}
