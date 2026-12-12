<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Événement de la chronologie d'un prospect (création, visite, appel, WhatsApp, note). */
class ProspectEvent extends Model
{
    protected $fillable = ['prospect_id', 'user_id', 'kind', 'label', 'detail', 'at'];

    protected function casts(): array
    {
        return ['at' => 'datetime'];
    }

    public function prospect(): BelongsTo
    {
        return $this->belongsTo(Prospect::class);
    }

    /** Auteur de l'événement (commercial ou superviseur) ; null pour les données antérieures. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
