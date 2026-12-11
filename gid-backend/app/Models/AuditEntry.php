<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditEntry extends Model
{
    protected $fillable = ['at', 'user_id', 'actor', 'role', 'action', 'target', 'country', 'ip'];

    protected $casts = ['at' => 'datetime'];

    /** Trace une action (section J). */
    public static function record(?User $user, string $action, string $target, ?string $country = null, ?Request $request = null): self
    {
        return static::create([
            'at' => now(),
            'user_id' => $user?->id,
            'actor' => $user?->full_name ?? 'Inconnu',
            'role' => $user?->role ?? 'agent',
            'action' => $action,
            'target' => $target,
            'country' => $country ?? $user?->country ?? 'TG',
            'ip' => $request?->ip(),
        ]);
    }
}
