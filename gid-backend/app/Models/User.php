<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * Compte GID. Le rôle et le pays de rattachement décident de ce que l'utilisateur voit (voir App\Support\Visibility).
 */
class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    public const ROLES = ['client', 'agent', 'commercial', 'comptable', 'superviseur', 'direction', 'admin'];

    /** Profils autorisés à voir la vue consolidée (tous pays). */
    public const CONSOLIDATING_ROLES = ['direction', 'admin'];

    protected $fillable = [
        'full_name', 'phone', 'email', 'password', 'role', 'country', 'agency_id',
        'active', 'online', 'last_seen_at', 'failed_logins', 'locked_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'active' => 'boolean',
            'online' => 'boolean',
            'last_seen_at' => 'datetime',
            'locked_at' => 'datetime',
        ];
    }

    public function agency(): BelongsTo
    {
        return $this->belongsTo(Agency::class);
    }

    /** Clients affectés (profil agent). */
    public function assignedClients(): HasMany
    {
        return $this->hasMany(Client::class, 'agent_id');
    }

    /** Dossier rattaché (profil client). */
    public function clientFile(): HasOne
    {
        return $this->hasOne(Client::class, 'user_id');
    }

    public function canConsolidate(): bool
    {
        return in_array($this->role, self::CONSOLIDATING_ROLES, true);
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    /** « +228 90 12 34 56 » → « +22890123456 ». */
    public static function normalizePhone(string $phone): string
    {
        return '+'.preg_replace('/\D/', '', $phone);
    }
}
