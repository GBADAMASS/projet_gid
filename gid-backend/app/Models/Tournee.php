<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Tournée de prospection démarrée depuis l'écran 50. */
class Tournee extends Model
{
    protected $fillable = ['user_id', 'country', 'started_at', 'ended_at', 'position', 'selfie', 'comment', 'summary'];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'position' => 'array',
            'summary' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function positions(): HasMany
    {
        return $this->hasMany(AgentPosition::class)->orderBy('recorded_at');
    }
}
