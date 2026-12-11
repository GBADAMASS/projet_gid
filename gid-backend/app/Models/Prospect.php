<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Prospect avant conversion (module prospection, écrans 50 à 56). */
class Prospect extends Model
{
    protected $fillable = [
        'commercial_id', 'country', 'full_name', 'phone', 'district', 'etape', 'score', 'source',
        'category', 'product_interest', 'budget', 'payment',
        'next_action_label', 'next_action_at', 'last_contact_at', 'lost_reason', 'consent_at',
        'position', 'photo', 'sync',
    ];

    protected function casts(): array
    {
        return [
            'budget' => 'integer',
            'next_action_at' => 'date',
            'last_contact_at' => 'datetime',
            'consent_at' => 'datetime',
            'position' => 'array',
        ];
    }

    public function commercial(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commercial_id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(ProspectEvent::class)->orderBy('at');
    }
}
