<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use App\Services\Sms\SmsSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** Inscription client et mot de passe oublié par code SMS. */
class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    /** Faux opérateur : garde les SMS au lieu de les envoyer. */
    private object $sms;

    protected function setUp(): void
    {
        parent::setUp();
        $this->sms = new class implements SmsSender {
            /** @var list<array{0:string,1:string}> */
            public array $sent = [];

            public function send(string $phone, string $message): void
            {
                $this->sent[] = [$phone, $message];
            }
        };
        $this->app->instance(SmsSender::class, $this->sms);
    }

    private function lastCode(): string
    {
        preg_match('/\b(\d{6})\b/', end($this->sms->sent)[1], $m);

        return $m[1];
    }

    private function verified(string $phone, string $country = 'TG'): array
    {
        $this->postJson('/api/auth/register/otp', ['phone' => $phone, 'country' => $country])->assertOk();

        return $this->postJson('/api/auth/register/verify', ['phone' => $phone, 'code' => $this->lastCode()])->assertOk()->json();
    }

    public function test_new_client_without_dossier_registers_and_is_logged_in(): void
    {
        $this->postJson('/api/auth/register/otp', ['phone' => '+228 99 11 22 33', 'country' => 'TG'])
            ->assertOk()->assertJsonPath('resendIn', 45)->assertJsonMissingPath('devCode');
        $this->assertSame('+22899112233', $this->sms->sent[0][0]);

        $v = $this->postJson('/api/auth/register/verify', ['phone' => '+22899112233', 'code' => $this->lastCode()])
            ->assertOk()->assertJsonPath('dossier', null)->json();

        $this->postJson('/api/auth/register/complete', ['verificationToken' => $v['verificationToken'], 'password' => 'Secret123', 'password_confirmation' => 'Secret123'])
            ->assertStatus(422)->assertJsonValidationErrors('fullName');

        $this->postJson('/api/auth/register/complete', [
            'verificationToken' => $v['verificationToken'], 'fullName' => 'Ama Dossou', 'password' => 'Secret123', 'password_confirmation' => 'Secret123',
        ])->assertCreated()->assertJsonPath('user.role', 'client')->assertJsonPath('user.country', 'TG')->assertJsonStructure(['token']);

        // Le jeton de vérification ne sert qu'une fois.
        $this->postJson('/api/auth/register/complete', [
            'verificationToken' => $v['verificationToken'], 'fullName' => 'X', 'password' => 'Secret123', 'password_confirmation' => 'Secret123',
        ])->assertStatus(422)->assertJsonValidationErrors('verificationToken');

        $this->postJson('/api/auth/login', ['phone' => '+22899112233', 'password' => 'Secret123'])->assertOk();
    }

    public function test_otp_codes_are_never_returned_in_local_log_mode(): void
    {
        $this->app['env'] = 'local';
        config(['services.sms.driver' => 'log']);

        $this->postJson('/api/auth/register/otp', [
            'phone' => '+22899112234',
            'country' => 'TG',
        ])->assertOk()->assertJsonMissingPath('devCode');

        $this->postJson('/api/auth/password/otp', [
            'phone' => '+22890001122',
        ])->assertOk()->assertJsonMissingPath('devCode');
    }

    public function test_log_sms_driver_is_rejected_outside_local_and_testing(): void
    {
        $this->app['env'] = 'production';
        config(['services.sms.driver' => 'log']);

        $this->expectException(\LogicException::class);
        (new \App\Providers\AppServiceProvider($this->app))->boot();
    }

    public function test_existing_dossier_is_linked_after_identity_check(): void
    {
        // Akossiwa Lawson (GID-TG-0143) : dossier créé par l'agent, sans compte.
        $v = $this->verified('+228 91 48 22 10');
        $this->assertSame('GID-TG-0143', $v['dossier']['dossier']);
        $this->assertSame('A******* L*****', $v['dossier']['name']);
        $this->assertTrue($v['dossier']['needsReceipt']);

        $this->postJson('/api/auth/register/link', ['verificationToken' => $v['verificationToken'], 'fullName' => 'Akossiwa Lawson', 'receiptNumber' => '999999'])
            ->assertStatus(422)->assertJsonPath('errors.fullName.0', 'Les informations ne correspondent pas au dossier (2 essais restants).');

        // Nom sans accents ni ordre imposé + reçu papier réel de ce client.
        $this->postJson('/api/auth/register/link', ['verificationToken' => $v['verificationToken'], 'fullName' => 'lawson AKOSSIWA', 'receiptNumber' => '004581'])
            ->assertOk()->assertJsonPath('dossier.name', 'Akossiwa Lawson');

        $user = $this->postJson('/api/auth/register/complete', ['verificationToken' => $v['verificationToken'], 'password' => 'Secret123', 'password_confirmation' => 'Secret123'])
            ->assertCreated()->assertJsonPath('user.fullName', 'Akossiwa Lawson')->json('user');

        $this->assertSame((int) $user['id'], Client::where('dossier', 'GID-TG-0143')->value('user_id'));
    }

    public function test_linking_is_blocked_after_three_failures(): void
    {
        $v = $this->verified('+22891482210');
        foreach (range(1, 3) as $_) {
            $this->postJson('/api/auth/register/link', ['verificationToken' => $v['verificationToken'], 'fullName' => 'Quelqu un', 'receiptNumber' => '1']);
        }
        $this->postJson('/api/auth/register/link', ['verificationToken' => $v['verificationToken'], 'fullName' => 'Akossiwa Lawson', 'receiptNumber' => '004581'])
            ->assertStatus(422)->assertJsonPath('errors.fullName.0', fn ($m) => str_contains($m, 'agence'));
    }

    public function test_code_rules(): void
    {
        $this->postJson('/api/auth/register/otp', ['phone' => '+228 90 12 34 56', 'country' => 'TG'])
            ->assertStatus(422)->assertJsonPath('errors.phone.0', 'Un compte existe déjà avec ce numéro. Connectez-vous.');
        $this->postJson('/api/auth/register/otp', ['phone' => '+227 99 11 22 33', 'country' => 'TG'])
            ->assertStatus(422)->assertJsonValidationErrors('phone');

        $this->postJson('/api/auth/register/otp', ['phone' => '+22899000001', 'country' => 'TG'])->assertOk();
        // Délai entre deux envois.
        $this->postJson('/api/auth/register/otp', ['phone' => '+22899000001', 'country' => 'TG'])->assertStatus(422);

        $good = $this->lastCode();
        $bad = $good === '000000' ? '111111' : '000000';
        $this->postJson('/api/auth/register/verify', ['phone' => '+22899000001', 'code' => $bad])
            ->assertStatus(422)->assertJsonPath('errors.code.0', 'Code incorrect (4 essais restants).');

        // Code expiré après 10 minutes.
        Carbon::setTestNow(now()->addMinutes(11));
        $this->postJson('/api/auth/register/verify', ['phone' => '+22899000001', 'code' => $good])
            ->assertStatus(422)->assertJsonPath('errors.code.0', 'Code expiré. Demandez un nouveau code.');
        Carbon::setTestNow();
    }

    public function test_password_rules_are_enforced(): void
    {
        $v = $this->verified('+22899000002');
        $this->postJson('/api/auth/register/complete', ['verificationToken' => $v['verificationToken'], 'fullName' => 'A B', 'password' => 'secret123', 'password_confirmation' => 'secret123'])
            ->assertStatus(422)->assertJsonPath('errors.password.0', 'Le mot de passe doit contenir au moins 1 majuscule.');
    }

    public function test_password_reset_unlocks_account_and_revokes_sessions(): void
    {
        $agent = User::where('phone', '+22890112233')->firstOrFail();
        $agent->createToken('ancienne-session');
        $agent->forceFill(['locked_at' => now(), 'failed_logins' => 5])->save();

        $this->postJson('/api/auth/password/otp', ['phone' => '+228 90 11 22 33'])->assertOk();
        $v = $this->postJson('/api/auth/password/verify', ['phone' => '+22890112233', 'code' => $this->lastCode()])->assertOk()->json();
        $this->postJson('/api/auth/password/reset', ['verificationToken' => $v['verificationToken'], 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123'])
            ->assertOk()->assertJsonPath('user.role', 'agent');

        $this->assertNull($agent->fresh()->locked_at);
        $this->assertSame(1, $agent->tokens()->count(), 'Seule la nouvelle session reste ouverte');
        $this->postJson('/api/auth/login', ['phone' => '+22890112233', 'password' => 'Nouveau123'])->assertOk();
    }

    public function test_reset_does_not_reveal_unknown_numbers(): void
    {
        $this->postJson('/api/auth/password/otp', ['phone' => '+22899999999'])->assertOk();
        $this->assertSame([], $this->sms->sent);
    }
}
