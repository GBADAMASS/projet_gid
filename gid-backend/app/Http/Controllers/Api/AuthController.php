<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\User;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** Connexion unique tous profils (écran 07) : le rôle vient du compte. Jeton Sanctum (Bearer). */
class AuthController extends Controller
{
    /** Blocage du compte après ce nombre d'échecs consécutifs (section J). */
    public const MAX_ATTEMPTS = 5;

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'password' => ['required', 'string'],
        ], ['phone.required' => 'Saisissez votre numéro de téléphone.', 'password.required' => 'Saisissez votre mot de passe.']);

        $phone = User::normalizePhone($data['phone']);
        $user = User::where('phone', $phone)->first();

        if ($user?->locked_at) {
            throw ValidationException::withMessages(['phone' => 'Compte bloqué après plusieurs échecs. Contactez votre administrateur.']);
        }

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            $message = 'Numéro ou mot de passe incorrect.';
            if ($user) {
                $user->increment('failed_logins');
                $left = self::MAX_ATTEMPTS - $user->failed_logins;
                if ($left <= 0) {
                    $user->forceFill(['locked_at' => now()])->save();
                    AuditEntry::record(null, 'Échec de connexion ×'.self::MAX_ATTEMPTS, "Compte {$user->phone} bloqué", $user->country, $request);
                    $message = 'Compte bloqué après plusieurs échecs. Contactez votre administrateur.';
                } else {
                    $message = "Numéro ou mot de passe incorrect ({$left} essai".($left > 1 ? 's' : '').' restant'.($left > 1 ? 's' : '').').';
                }
            }
            throw ValidationException::withMessages(['phone' => $message]);
        }

        if (! $user->active) {
            throw ValidationException::withMessages(['phone' => 'Ce compte est désactivé.']);
        }

        $user->forceFill(['failed_logins' => 0, 'online' => true, 'last_seen_at' => now()])->save();
        AuditEntry::record($user, 'Connexion', $request->userAgent() ? substr($request->userAgent(), 0, 120) : 'API', null, $request);

        return response()->json([
            'token' => $user->createToken('gid-'.$user->role)->plainTextToken,
            'user' => Present::user($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => Present::user($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->currentAccessToken()?->delete();
        $user->forceFill(['online' => false, 'last_seen_at' => now()])->save();

        return response()->json(null, 204);
    }
}
