<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Operation;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Règles métier critiques : isolation par pays, rôles, reçu unique, cycle déclaré → validé / rejeté, synchro hors ligne. */
class GidApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function as(string $phone): User
    {
        $user = User::where('phone', $phone)->firstOrFail();
        Sanctum::actingAs($user);

        return $user;
    }

    public function test_login_returns_token_and_counts_failures(): void
    {
        $this->postJson('/api/auth/login', ['phone' => '+228 90 11 22 33', 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.role', 'agent')->assertJsonStructure(['token']);

        $this->postJson('/api/auth/login', ['phone' => '+22890112233', 'password' => 'mauvais'])
            ->assertStatus(422)->assertJsonPath('errors.phone.0', 'Numéro ou mot de passe incorrect (4 essais restants).');
    }

    public function test_account_is_locked_after_five_failures(): void
    {
        foreach (range(1, 5) as $_) {
            $this->postJson('/api/auth/login', ['phone' => '+22890001122', 'password' => 'x']);
        }
        $this->postJson('/api/auth/login', ['phone' => '+22890001122', 'password' => 'password'])->assertStatus(422);
        $this->assertNotNull(User::where('phone', '+22890001122')->value('locked_at'));
    }

    public function test_country_isolation(): void
    {
        $this->as('+22890001122'); // comptable Togo
        $data = $this->getJson('/api/bootstrap')->assertOk()->json();
        $this->assertSame(['TG'], collect($data['clients'])->pluck('country')->unique()->values()->all());
        $this->assertSame(['TG'], collect($data['operations'])->pluck('country')->unique()->values()->all());

        $niger = Operation::where('country', 'NE')->where('validation', 'en_attente')->where('sync', 'synchronise')->firstOrFail();
        $this->postJson("/api/operations/{$niger->id}/validate")->assertNotFound();

        $this->as('+22890005566'); // direction : vue consolidée
        $countries = collect($this->getJson('/api/bootstrap')->json('clients'))->pluck('country')->unique()->sort()->values()->all();
        $this->assertSame(['ML', 'NE', 'TG'], $countries);
    }

    public function test_agent_and_client_only_see_their_own_files(): void
    {
        $agent = $this->as('+22890112233');
        $ids = collect($this->getJson('/api/bootstrap')->json('clients'))->pluck('agentId')->unique()->all();
        $this->assertSame([(string) $agent->id], $ids);

        $this->as('+22890123456'); // client Kofi Mensah
        $clients = $this->getJson('/api/bootstrap')->json('clients');
        $this->assertCount(1, $clients);
        $this->assertSame('GID-TG-0142', $clients[0]['dossier']);
        $other = Client::where('dossier', 'GID-TG-0143')->value('id');
        $this->getJson("/api/clients/{$other}")->assertNotFound();
    }

    public function test_roles_are_enforced(): void
    {
        $this->as('+22890112233'); // agent
        $op = Operation::where('validation', 'en_attente')->firstOrFail();
        $this->postJson("/api/operations/{$op->id}/validate")->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
    }

    public function test_payment_lifecycle_updates_wallet_and_notifies_client(): void
    {
        $agent = $this->as('+22890112233');
        $client = Client::where('dossier', 'GID-TG-0142')->firstOrFail();
        $purchase = $client->purchases()->orderBy('id')->firstOrFail();
        $before = $purchase->only('paid_validated', 'pending');

        $id = $this->postJson('/api/operations', [
            'clientId' => $client->id, 'purchaseId' => $purchase->id, 'amount' => 5000, 'method' => 'especes', 'receiptNumber' => '777001',
        ])->assertCreated()->assertJsonPath('data.validation', 'en_attente')->json('data.id');
        $this->assertSame($before['pending'] + 5000, $purchase->fresh()->pending);

        // Le même reçu ne peut pas resservir.
        $this->postJson('/api/operations', [
            'clientId' => $client->id, 'purchaseId' => $purchase->id, 'amount' => 1000, 'method' => 'especes', 'receiptNumber' => '777001',
        ])->assertStatus(422)->assertJsonValidationErrors('receiptNumber');

        $this->as('+22890001122');
        $this->postJson("/api/operations/{$id}/validate")->assertOk()->assertJsonPath('data.validation', 'valide');
        $fresh = $purchase->fresh();
        $this->assertSame($before['paid_validated'] + 5000, $fresh->paid_validated);
        $this->assertSame($before['pending'], $fresh->pending);
        $this->assertDatabaseHas('client_notifications', ['user_id' => $client->user_id, 'kind' => 'validation']);

        // Une opération déjà traitée ne peut pas l'être une seconde fois.
        $this->postJson("/api/operations/{$id}/reject", ['reason' => 'Reçu illisible'])->assertStatus(422);
    }

    public function test_reject_requires_known_reason_and_releases_pending(): void
    {
        $this->as('+22890001122');
        $op = Operation::where('country', 'TG')->where('validation', 'en_attente')->where('sync', 'synchronise')->firstOrFail();
        $pending = Purchase::find($op->purchase_id)->pending;

        $this->postJson("/api/operations/{$op->id}/reject", [])->assertStatus(422)->assertJsonValidationErrors('reason');
        $this->postJson("/api/operations/{$op->id}/reject", ['reason' => 'Reçu illisible'])->assertOk()->assertJsonPath('data.validation', 'rejete');
        $this->assertSame($pending - $op->amount, Purchase::find($op->purchase_id)->pending);
    }

    public function test_amount_cannot_exceed_remaining_balance(): void
    {
        $this->as('+22890112233');
        $client = Client::where('dossier', 'GID-TG-0142')->firstOrFail();
        $purchase = $client->purchases()->orderBy('id')->firstOrFail();

        $this->postJson('/api/operations', [
            'clientId' => $client->id, 'purchaseId' => $purchase->id, 'amount' => $purchase->price, 'method' => 'especes', 'receiptNumber' => '777002',
        ])->assertStatus(422)->assertJsonValidationErrors('amount');
    }

    public function test_offline_sync_is_idempotent_and_reports_failures(): void
    {
        $this->as('+22890112233');
        $client = Client::where('dossier', 'GID-TG-0142')->firstOrFail();
        $purchase = $client->purchases()->orderBy('id')->firstOrFail();
        $payload = ['operations' => [
            ['uuid' => '11111111-1111-4111-8111-111111111111', 'clientId' => $client->id, 'purchaseId' => $purchase->id, 'amount' => 2000, 'method' => 'mobile_money', 'receiptNumber' => '888001', 'capturedAt' => now()->subHour()->toIso8601String()],
            ['uuid' => '22222222-2222-4222-8222-222222222222', 'clientId' => $client->id, 'purchaseId' => $purchase->id, 'amount' => 2000, 'method' => 'especes', 'receiptNumber' => '004582'],
        ]];

        $this->postJson('/api/operations/sync', $payload)->assertOk()->assertJsonCount(1, 'synced')->assertJsonCount(1, 'failed');
        $this->postJson('/api/operations/sync', $payload)->assertOk()->assertJsonCount(1, 'synced');
        $this->assertSame(1, Operation::where('uuid', '11111111-1111-4111-8111-111111111111')->count());
    }

    public function test_new_client_detects_duplicate_phone_in_same_country(): void
    {
        $this->as('+22890112233');
        $this->postJson('/api/clients', ['fullName' => 'Doublon', 'phone' => '+228 90 12 34 56', 'district' => 'Bè'])
            ->assertStatus(422)->assertJsonPath('errors.phone.0', 'Ce numéro existe déjà : Kofi Mensah (GID-TG-0142).');

        $this->postJson('/api/clients', ['fullName' => 'Nouvelle Cliente', 'phone' => '+228 99 00 00 01', 'district' => 'Bè'])
            ->assertCreated()->assertJsonPath('data.country', 'TG');
    }

    public function test_admin_price_change_is_audited(): void
    {
        $this->as('+22890007788');
        $product = \App\Models\Product::where('name', 'Kit solaire 300 W')->firstOrFail();
        $this->putJson("/api/admin/products/{$product->id}", ['prices' => ['NE' => 199000]])
            ->assertOk()->assertJsonPath('data.prices.NE', 199000);
        $this->assertDatabaseHas('audit_entries', ['action' => 'Modification tarifaire', 'country' => 'NE']);
    }
}
