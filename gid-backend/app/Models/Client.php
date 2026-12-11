<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Client extends Model
{
    protected $fillable = [
        'dossier', 'full_name', 'phone', 'phone2', 'district', 'id_type', 'id_number',
        'country', 'agency_id', 'agent_id', 'user_id', 'visit_status', 'created_at',
    ];

    public function purchases(): HasMany
    {
        return $this->hasMany(Purchase::class);
    }

    public function operations(): HasMany
    {
        return $this->hasMany(Operation::class);
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Prochain numéro de dossier du pays : GID-TG-0179. */
    public static function nextDossier(string $country): string
    {
        $last = static::where('country', $country)->orderByDesc('dossier')->value('dossier');
        $n = $last ? (int) substr($last, -4) + 1 : 1;

        return sprintf('GID-%s-%04d', $country, $n);
    }
}
