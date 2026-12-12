<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Operation;
use App\Models\User;
use Database\Seeders\ProspectionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Tous les comptes de démonstration (un par profil, tous modules confondus) se connectent avec « password ». */
class DemoAccountsTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProspectionSeeder::class); // comptes commerciaux du module K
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

    #[DataProvider('accounts')]
    public function test_demo_account_can_log_in(string $phone, string $role): void
    {
        $token = $this->postJson('/api/auth/login', ['phone' => $phone, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.role', $role)->json('token');

        $this->withToken($token)->getJson('/api/bootstrap')->assertOk();
    }

    public function test_commercial_cannot_read_country_clients_or_operations(): void
    {
        $client = Client::where('country', 'TG')->firstOrFail();
        $operation = Operation::where('country', 'TG')->firstOrFail();
        $commercial = User::where('phone', '+22890006677')->firstOrFail();
        Sanctum::actingAs($commercial);

        $bootstrap = $this->getJson('/api/bootstrap')->assertOk();
        $this->assertSame([], $bootstrap->json('clients'));
        $this->assertSame([], $bootstrap->json('operations'));
        $this->getJson("/api/clients/{$client->id}")->assertNotFound();
        $this->getJson("/api/operations/{$operation->id}")->assertNotFound();
    }
}
