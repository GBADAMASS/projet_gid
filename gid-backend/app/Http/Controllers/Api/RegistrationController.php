<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\Client;
use App\Models\OtpCode;
use App\Models\User;
use App\Services\OtpService;
use App\Support\Present;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Inscription client (écrans 02 à 06) et mot de passe oublié (écran 08), par code SMS.
 *
 * Inscription : POST register/otp → register/verify → [register/link si un agent a déjà ouvert un dossier] → register/complete.
 * Mot de passe oublié : POST password/otp → password/verify → password/reset.
 */
class RegistrationController extends Controller
{
    private const DIAL = ['TG' => '+228', 'NE' => '+227', 'ML' => '+223'];

    /** Nombre d'essais de rattachement avant de devoir passer en agence (section D). */
    private const MAX_LINK_ATTEMPTS = 3;

    public function __construct(private readonly OtpService $otp) {}

    // ───────────────────────────── Inscription ─────────────────────────────

    public function sendRegisterCode(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'country' => ['required', Rule::in(array_keys(self::DIAL))],
        ], ['phone.required' => 'Saisissez votre numéro de téléphone.']);

        $phone = $this->phoneIn($data['phone'], $data['country']);
        if (User::where('phone', $phone)->exists()) {
            throw ValidationException::withMessages(['phone' => 'Un compte existe déjà avec ce numéro. Connectez-vous.']);
        }

        ['code' => $code] = $this->otp->send($phone, $data['country'], 'register', $request->ip());

        return $this->sentResponse($phone, $code);
    }

    public function verifyRegisterCode(Request $request): JsonResponse
    {
        $data = $this->validateCode($request);
        ['otp' => $otp, 'token' => $token] = $this->otp->verify(User::normalizePhone($data['phone']), 'register', $data['code']);

        $client = $this->unlinkedDossier($otp);

        return response()->json([
            'verificationToken' => $token,
            'dossier' => $client ? $this->dossierSummary($client) : null,
        ]);
    }

    /** Contrôle d'identité avant de rattacher le dossier terrain : nom complet + n° d'un reçu papier. */
    public function linkDossier(Request $request): JsonResponse
    {
        $data = $request->validate([
            'verificationToken' => ['required', 'string'],
            'fullName' => ['required', 'string', 'max:120'],
            'receiptNumber' => ['nullable', 'string', 'max:30'],
        ], ['fullName.required' => 'Saisissez votre nom complet.']);

        $otp = $this->otp->fromToken($data['verificationToken'], 'register');
        $client = $this->unlinkedDossier($otp) ?? throw ValidationException::withMessages(['fullName' => 'Aucun dossier à rattacher pour ce numéro.']);

        if ($otp->link_attempts >= self::MAX_LINK_ATTEMPTS) {
            throw ValidationException::withMessages(['fullName' => 'Rattachement bloqué après 3 tentatives : présentez-vous en agence avec une pièce d\'identité.']);
        }

        $receipts = $client->operations()->pluck('receipt_number');
        $receiptOk = $receipts->isEmpty() || $receipts->contains(trim((string) ($data['receiptNumber'] ?? '')));

        if (! $this->sameName($data['fullName'], $client->full_name) || ! $receiptOk) {
            $otp->increment('link_attempts');
            $left = self::MAX_LINK_ATTEMPTS - $otp->link_attempts;
            throw ValidationException::withMessages(['fullName' => $left > 0
                ? "Les informations ne correspondent pas au dossier ({$left} essai".($left > 1 ? 's' : '').' restant'.($left > 1 ? 's' : '').').'
                : 'Rattachement bloqué après 3 tentatives : présentez-vous en agence avec une pièce d\'identité.']);
        }

        $otp->update(['client_id' => $client->id]);

        return response()->json(['linked' => true, 'dossier' => $this->dossierSummary($client, masked: false)]);
    }

    /** Dernière étape : mot de passe, création du compte client, connexion. */
    public function completeRegistration(Request $request): JsonResponse
    {
        $data = $request->validate([
            'verificationToken' => ['required', 'string'],
            'fullName' => ['nullable', 'string', 'max:120'],
            'password' => ['required', 'confirmed', $this->passwordRule()],
        ], $this->passwordMessages());

        $otp = $this->otp->fromToken($data['verificationToken'], 'register');
        $client = $otp->client_id ? Client::whereNull('user_id')->find($otp->client_id) : null;
        $fullName = $client?->full_name ?? trim((string) ($data['fullName'] ?? ''));
        if ($fullName === '') {
            throw ValidationException::withMessages(['fullName' => 'Saisissez votre nom complet.']);
        }
        if (User::where('phone', $otp->phone)->exists()) {
            throw ValidationException::withMessages(['verificationToken' => 'Un compte existe déjà avec ce numéro. Connectez-vous.']);
        }

        $user = DB::transaction(function () use ($otp, $client, $fullName, $data, $request) {
            $user = User::create([
                'full_name' => $fullName, 'phone' => $otp->phone, 'password' => $data['password'],
                'role' => 'client', 'country' => $otp->country, 'online' => true, 'last_seen_at' => now(),
            ]);
            $client?->update(['user_id' => $user->id]);
            $otp->update(['consumed_at' => now()]);
            AuditEntry::record($user, 'Inscription client', $client ? "Dossier {$client->dossier} rattaché" : 'Compte sans dossier', $otp->country, $request);

            return $user;
        });

        return response()->json([
            'token' => $user->createToken('gid-client')->plainTextToken,
            'user' => Present::user($user),
        ], 201);
    }

    // ─────────────────────────── Mot de passe oublié ───────────────────────────

    /** Réponse identique que le numéro existe ou non : on ne révèle pas quels numéros ont un compte. */
    public function sendResetCode(Request $request): JsonResponse
    {
        $data = $request->validate(['phone' => ['required', 'string', 'max:30']], ['phone.required' => 'Saisissez votre numéro de téléphone.']);
        $phone = User::normalizePhone($data['phone']);
        $user = User::where('phone', $phone)->where('active', true)->first();

        $code = null;
        if ($user) {
            ['code' => $code] = $this->otp->send($phone, $user->country, 'reset', $request->ip());
        }

        return $this->sentResponse($phone, $code);
    }

    public function verifyResetCode(Request $request): JsonResponse
    {
        $data = $this->validateCode($request);
        ['token' => $token] = $this->otp->verify(User::normalizePhone($data['phone']), 'reset', $data['code']);

        return response()->json(['verificationToken' => $token]);
    }

    /** Nouveau mot de passe : débloque le compte et ferme toutes les sessions ouvertes. */
    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'verificationToken' => ['required', 'string'],
            'password' => ['required', 'confirmed', $this->passwordRule()],
        ], $this->passwordMessages());

        $otp = $this->otp->fromToken($data['verificationToken'], 'reset');
        $user = User::where('phone', $otp->phone)->firstOrFail();

        DB::transaction(function () use ($user, $otp, $data, $request) {
            $user->tokens()->delete();
            $user->forceFill(['password' => $data['password'], 'failed_logins' => 0, 'locked_at' => null, 'online' => true, 'last_seen_at' => now()])->save();
            $otp->update(['consumed_at' => now()]);
            AuditEntry::record($user, 'Réinitialisation mot de passe', 'Par code SMS — sessions fermées', $user->country, $request);
        });

        return response()->json([
            'token' => $user->createToken('gid-'.$user->role)->plainTextToken,
            'user' => Present::user($user),
        ]);
    }

    // ─────────────────────────────── Outils ───────────────────────────────

    private function phoneIn(string $raw, string $country): string
    {
        $phone = User::normalizePhone($raw);
        $dial = self::DIAL[$country];
        if (! str_starts_with($phone, $dial) || strlen($phone) !== strlen($dial) + 8) {
            throw ValidationException::withMessages(['phone' => "Numéro invalide : {$dial} suivi de 8 chiffres."]);
        }

        return $phone;
    }

    private function validateCode(Request $request): array
    {
        return $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'code' => ['required', 'digits:6'],
        ], ['code.required' => 'Saisissez le code reçu par SMS.', 'code.digits' => 'Le code comporte 6 chiffres.']);
    }

    private function sentResponse(string $phone, ?string $code): JsonResponse
    {
        return response()->json(array_filter([
            'phone' => Present::phone($phone),
            'expiresIn' => OtpService::TTL_MINUTES * 60,
            'resendIn' => OtpService::RESEND_SECONDS,
            'devCode' => OtpService::exposeCode() ? $code : null,
        ], fn ($v) => $v !== null));
    }

    /** Dossier ouvert par un agent à ce numéro, pas encore rattaché à un compte. */
    private function unlinkedDossier(OtpCode $otp): ?Client
    {
        return Client::where('phone', $otp->phone)->where('country', $otp->country)->whereNull('user_id')->first();
    }

    private function dossierSummary(Client $c, bool $masked = true): array
    {
        $mask = fn (string $name) => collect(explode(' ', $name))->map(fn ($w) => Str::substr($w, 0, 1).str_repeat('*', max(1, Str::length($w) - 1)))->implode(' ');

        return [
            'dossier' => $c->dossier,
            'agency' => $c->agency?->name,
            'name' => $masked ? $mask($c->full_name) : $c->full_name,
            'purchases' => $c->purchases()->count(),
            'needsReceipt' => $c->operations()->exists(),
        ];
    }

    /** Comparaison tolérante : sans accents, casse ni ordre des mots (« mensah kofi » = « Kofi Mensah »). */
    private function sameName(string $a, string $b): bool
    {
        $norm = fn (string $s) => collect(preg_split('/[\s\-]+/', Str::lower(Str::ascii(trim($s))), -1, PREG_SPLIT_NO_EMPTY))->sort()->values()->all();

        return $norm($a) === $norm($b);
    }

    /** Mêmes règles que l'écran 06 : 8 caractères, 1 chiffre, 1 majuscule. */
    private function passwordRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            $value = (string) $value;
            if (mb_strlen($value) < 8) {
                $fail('Le mot de passe doit comporter 8 caractères minimum.');
            } elseif (! preg_match('/\d/', $value)) {
                $fail('Le mot de passe doit contenir au moins 1 chiffre.');
            } elseif (! preg_match('/\p{Lu}/u', $value)) {
                $fail('Le mot de passe doit contenir au moins 1 majuscule.');
            }
        };
    }

    private function passwordMessages(): array
    {
        return [
            'password.required' => 'Choisissez un mot de passe.',
            'password.confirmed' => 'Les deux mots de passe ne sont pas identiques.',
        ];
    }
}
