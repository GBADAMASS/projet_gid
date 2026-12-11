<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Module prospection : rôle commercial, isolation par commercial/pays, doublons, consentement, perdu. */
class ProspectionTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function commercial(string $country = 'TG', string $phone = '+22890006677'): User
    {
        $user = User::create([
            'full_name' => 'Commercial Test', 'phone' => $phone, 'password' => 'password',
            'role' => 'commercial', 'country' => $country, 'active' => true,
            'agency_id' => \App\Models\Agency::where('country', $country)->value('id'),
        ]);
        Sanctum::actingAs($user);

        return $user;
    }

    private function payload(array $over = []): array
    {
        return array_merge([
            'fullName' => 'Test Prospect', 'phone' => '55112233', 'district' => 'Bè, Lomé',
            'source' => 'porte_a_porte', 'consentAt' => now()->toIso8601String(),
        ], $over);
    }

    public function test_commercial_crud_prospect(): void
    {
        $this->commercial();
        $created = $this->postJson('/api/prospection/prospects', $this->payload())->assertCreated();
        $id = $created->json('data.id');
        $this->assertSame('nouveau', $created->json('data.etape'));

        $this->getJson('/api/prospection/prospects')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/prospection/prospects/{$id}")->assertOk()->assertJsonPath('data.phone', '55112233');

        $this->postJson("/api/prospection/prospects/{$id}/events", [
            'kind' => 'visite', 'label' => 'Visite', 'etape' => 'contacte',
        ])->assertCreated()->assertJsonPath('data.etape', 'contacte');

        $this->postJson("/api/prospection/prospects/{$id}/lost", ['reason' => 'Prix trop élevés'])
            ->assertOk()->assertJsonPath('data.etape', 'perdu');
    }

    public function test_roles_and_auth_required(): void
    {
        $this->getJson('/api/prospection/prospects')->assertUnauthorized();

        // Agent de terrain : pas accès au module commercial.
        Sanctum::actingAs(User::where('phone', '+22890112233')->firstOrFail());
        $this->getJson('/api/prospection/prospects')->assertForbidden();
        $this->postJson('/api/prospection/prospects', $this->payload())->assertForbidden();

        // Admin non plus : le module est réservé au commercial.
        Sanctum::actingAs(User::where('role', 'admin')->firstOrFail());
        $this->getJson('/api/prospection/prospects')->assertForbidden();
    }

    public function test_duplicate_phone_rejected_for_prospect_and_client(): void
    {
        $this->commercial();
        $this->postJson('/api/prospection/prospects', $this->payload())->assertCreated();
        // Même numéro, autre prospect → 422.
        $this->postJson('/api/prospection/prospects', $this->payload(['fullName' => 'Autre']))
            ->assertStatus(422)->assertJsonPath('duplicate.type', 'prospect');

        // Numéro d'un client existant (GID-TG-0142, +22890123456 → local 90123456) → 422.
        $this->postJson('/api/prospection/prospects', $this->payload(['phone' => '90123456']))
            ->assertStatus(422)->assertJsonPath('duplicate.type', 'client');
    }

    public function test_isolation_between_commercials_and_countries(): void
    {
        $this->commercial('TG', '+22890006677');
        $id = $this->postJson('/api/prospection/prospects', $this->payload())->json('data.id');

        // Un autre commercial du même pays ne voit rien.
        $this->commercial('TG', '+22890006678');
        $this->getJson('/api/prospection/prospects')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/prospection/prospects/{$id}")->assertNotFound();
        $this->postJson("/api/prospection/prospects/{$id}/lost", ['reason' => 'x'])->assertNotFound();

        // Un commercial d'un autre pays non plus (son pays est forcé côté serveur).
        $this->commercial('NE', '+22790006677');
        $created = $this->postJson('/api/prospection/prospects', $this->payload(['phone' => '66554433']))->assertCreated();
        $this->assertSame('NE', $created->json('data.country'));
    }

    public function test_validation_consent_and_lost_reason(): void
    {
        $this->commercial();
        // Sans consentement → 422.
        $this->postJson('/api/prospection/prospects', $this->payload(['consentAt' => null]))
            ->assertStatus(422);
        // Champs obligatoires.
        $this->postJson('/api/prospection/prospects', ['fullName' => '', 'phone' => '12'])
            ->assertStatus(422);

        $id = $this->postJson('/api/prospection/prospects', $this->payload())->json('data.id');
        // Motif de perte obligatoire.
        $this->postJson("/api/prospection/prospects/{$id}/lost", [])->assertStatus(422);
        // Étape et source hors liste blanche → 422.
        $this->postJson('/api/prospection/prospects', $this->payload(['etape' => 'hack', 'source' => 'hack']))
            ->assertStatus(422);
    }
}
