<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Prospect extends Model
{
    public const STAGES = ['nouveau', 'contacte', 'interesse', 'negociation', 'converti', 'perdu'];
    public const HEATS = ['froid', 'tiede', 'chaud'];

    protected $fillable = [
        'country', 'agent_id', 'agency_id', 'zone_id', 'converted_client_id',
        'full_name', 'phone', 'district', 'city', 'photo_path',
        'latitude', 'longitude', 'gps_accuracy',
        'source', 'product_interest', 'estimated_amount', 'payment_mode', 'heat', 'stage', 'lost_reason',
        'next_action', 'next_action_at', 'consent_at', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float', 'longitude' => 'float',
            'estimated_amount' => 'integer',
            'next_action_at' => 'date',
            'consent_at' => 'datetime',
        ];
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class);
    }

    public function zone(): BelongsTo
    {
        return $this->belongsTo(Zone::class);
    }

    public function convertedClient(): BelongsTo
    {
        return $this->belongsTo(Client::class, 'converted_client_id');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ProspectActivity::class)->orderByDesc('at');
    }
}
