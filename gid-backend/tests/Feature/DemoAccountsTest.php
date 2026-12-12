<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Tous les comptes de démonstration (un par profil, tous modules confondus) se connectent avec « password ». */
class DemoAccountsTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\ProspectionSeeder::class); // comptes commerciaux du module K
    }

    public static function accounts(): array
    {
        return [
            'client' => ['+22890123456', 'client'],
            'agent' => ['+22890112233', 'agent'],
            'commercial (module K)' => ['+22890006677', 'commercial'],
            'comptable' => ['+22890001122', 'comptable'],
            'superviseur' => ['+22890003344', 'superviseur'],
            'direction' => ['+22890005566', 'direction'],
            'admin' => ['+22890007788', 'admin'],
            'magasinier (module M)' => ['+22890009900', 'magasinier'],
            'livreur (assistant 6)' => ['+22890008899', 'livreur'],
            'recouvrement (assistant 6)' => ['+22890006697', 'agent_recouvrement'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('accounts')]
    public function test_demo_account_can_log_in(string $phone, string $role): void
    {
        $token = $this->postJson('/api/auth/login', ['phone' => $phone, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.role', $role)->json('token');

        $this->withToken($token)->getJson('/api/bootstrap')->assertOk();
    }
}
