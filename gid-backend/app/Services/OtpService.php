<?php

namespace App\Services;

use App\Models\OtpCode;
use App\Services\Sms\SmsException;
use App\Services\Sms\SmsSender;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Codes de vérification à 6 chiffres envoyés par SMS.
 *
 * - valables 10 minutes, un seul code actif par numéro et par usage ;
 * - 45 s entre deux envois, 5 envois par heure au maximum ;
 * - 5 saisies erronées maximum par code ;
 * - une fois vérifié, le code est échangé contre un jeton (30 min) qui autorise les étapes suivantes.
 */
class OtpService
{
    public const TTL_MINUTES = 10;

    public const RESEND_SECONDS = 45;

    public const MAX_PER_HOUR = 5;

    public const MAX_ATTEMPTS = 5;

    public const TOKEN_MINUTES = 30;

    public function __construct(private readonly SmsSender $sms) {}

    /**
     * Crée et envoie un code. Renvoie le code en clair uniquement pour le mode développement (voir exposeCode()).
     *
     * @return array{otp: OtpCode, code: string}
     */
    public function send(string $phone, string $country, string $purpose, ?string $ip): array
    {
        $recent = OtpCode::where('phone', $phone)->where('purpose', $purpose)->where('created_at', '>=', now()->subHour());
        $last = (clone $recent)->latest('id')->first();
        if ($last && $last->created_at->gt(now()->subSeconds(self::RESEND_SECONDS))) {
            $wait = self::RESEND_SECONDS - (int) $last->created_at->diffInSeconds(now());
            throw ValidationException::withMessages(['phone' => "Patientez {$wait} s avant de demander un nouveau code."]);
        }
        if ($recent->count() >= self::MAX_PER_HOUR) {
            throw ValidationException::withMessages(['phone' => 'Trop de codes demandés pour ce numéro. Réessayez dans une heure.']);
        }

        // Un seul code actif : les précédents sont annulés.
        OtpCode::where('phone', $phone)->where('purpose', $purpose)->whereNull('consumed_at')->update(['consumed_at' => now()]);

        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $otp = OtpCode::create([
            'phone' => $phone, 'country' => $country, 'purpose' => $purpose, 'ip' => $ip,
            'code_hash' => Hash::make($code), 'expires_at' => now()->addMinutes(self::TTL_MINUTES),
        ]);

        try {
            $this->sms->send($phone, "GID : votre code de vérification est {$code}. Valable ".self::TTL_MINUTES.' minutes. Ne le communiquez à personne.');
        } catch (SmsException $e) {
            Log::error('Échec envoi OTP', ['phone' => $phone, 'error' => $e->getMessage()]);
            $otp->update(['consumed_at' => now()]);
            throw ValidationException::withMessages(['phone' => "Le SMS n'a pas pu être envoyé. Réessayez dans quelques minutes."]);
        }

        return ['otp' => $otp, 'code' => $code];
    }

    /** Vérifie le code saisi ; renvoie le jeton qui autorise la suite du parcours. */
    public function verify(string $phone, string $purpose, string $code): array
    {
        $otp = OtpCode::where('phone', $phone)->where('purpose', $purpose)
            ->whereNull('consumed_at')->whereNull('verified_at')->latest('id')->first();

        if (! $otp || $otp->expires_at->isPast()) {
            throw ValidationException::withMessages(['code' => 'Code expiré. Demandez un nouveau code.']);
        }
        if ($otp->attempts >= self::MAX_ATTEMPTS) {
            throw ValidationException::withMessages(['code' => 'Trop de tentatives. Demandez un nouveau code.']);
        }
        if (! Hash::check($code, $otp->code_hash)) {
            $otp->increment('attempts');
            $left = self::MAX_ATTEMPTS - $otp->attempts;
            throw ValidationException::withMessages(['code' => $left > 0
                ? "Code incorrect ({$left} essai".($left > 1 ? 's' : '').' restant'.($left > 1 ? 's' : '').').'
                : 'Trop de tentatives. Demandez un nouveau code.']);
        }

        $token = Str::random(48);
        $otp->update(['verified_at' => now(), 'token_hash' => hash('sha256', $token)]);

        return ['otp' => $otp, 'token' => $token];
    }

    /** Retrouve le code vérifié correspondant à un jeton encore valide. */
    public function fromToken(?string $token, string $purpose): OtpCode
    {
        $otp = $token ? OtpCode::where('token_hash', hash('sha256', $token))->where('purpose', $purpose)->whereNull('consumed_at')->first() : null;
        if (! $otp || $otp->verified_at->lt(now()->subMinutes(self::TOKEN_MINUTES))) {
            throw ValidationException::withMessages(['verificationToken' => 'Vérification expirée. Recommencez avec un nouveau code.']);
        }

        return $otp;
    }

    /** En développement (pilote « log »), le code est aussi renvoyé dans la réponse pour pouvoir tester sans téléphone. */
    public static function exposeCode(): bool
    {
        return config('services.sms.driver') === 'log' && app()->environment('local');
    }
}
