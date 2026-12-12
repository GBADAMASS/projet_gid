<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Reservation;
use App\Models\StockItem;
use App\Models\StockTransfer;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Module M — stock avancé (écrans 79 à 86) sur les données du seeder. */
class StockApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function as(string $phone): User
    {
        $user = User::where('phone', $phone)->firstOrFail();
        Sanctum::actingAs($user);

        return $user;
    }

    public function test_stock_routes_require_stock_roles(): void
    {
        $this->as('+22890112233'); // agent
        $this->getJson('/api/stock/dashboard')->assertForbidden();
        $this->as('+22890123456'); // client
        $this->getJson('/api/stock/items')->assertForbidden();
        $this->as('+22890003344'); // superviseur
        $this->getJson('/api/stock/items')->assertForbidden();
    }

    public function test_magasinier_reads_all_stock_screens(): void
    {
        $this->as('+22890009900'); // magasinier TG

        $dash = $this->getJson('/api/stock/dashboard')->assertOk()
            ->assertJsonStructure(['warehouses', 'kpi' => ['stock_value', 'ruptures', 'sous_seuil', 'transfers_in_transit', 'reservations_pending'], 'to_treat', 'movements'])
            ->json();
        $this->assertGreaterThan(0, $dash['kpi']['stock_value']);
        $this->assertSame(['TG'], collect($dash['warehouses'])->pluck('country')->unique()->values()->all());

        $items = $this->getJson('/api/stock/items')->assertOk()->json();
        $this->assertNotEmpty($items);

        $item = StockItem::where('sku', 'REF-001')->firstOrFail();
        $this->getJson("/api/stock/items/{$item->id}")->assertOk();
        $this->getJson('/api/stock/items?q=REF-001')->assertOk()->assertJsonCount(1);

        $this->getJson('/api/stock/warehouses')->assertOk();
        $this->getJson('/api/stock/movements')->assertOk();
        $this->getJson('/api/stock/transfers')->assertOk();
        $this->getJson('/api/stock/purchase-orders')->assertOk();
        $this->getJson('/api/stock/inventories')->assertOk();
    }

    public function test_country_scope_cannot_be_overridden_by_non_consolidating_roles(): void
    {
        $this->as('+22890001122'); // comptable Togo
        $countries = collect($this->getJson('/api/stock/dashboard?scope=NE')->assertOk()->json('warehouses'))
            ->pluck('country')->unique()->values()->all();
        $this->assertSame(['TG'], $countries);

        $this->as('+22890005566'); // direction : vue consolidée autorisée
        $countries = collect($this->getJson('/api/stock/dashboard?scope=ALL')->assertOk()->json('warehouses'))
            ->pluck('country')->unique()->sort()->values()->all();
        $this->assertSame(['ML', 'NE', 'TG'], $countries);
    }

    public function test_dashboard_reservation_alerts_respect_the_warehouse_country_scope(): void
    {
        $nigerWarehouse = Warehouse::where('country', 'NE')->firstOrFail();
        $nigerItem = StockItem::create([
            'country' => 'NE',
            'sku' => 'TEST-NE-RESERVATION',
            'name' => 'Article test Niger',
            'cost_price' => 100,
            'sale_price' => 100,
        ]);
        $nigerClient = Client::where('country', 'NE')->firstOrFail();
        $expired = Reservation::create([
            'stock_item_id' => $nigerItem->id,
            'warehouse_id' => $nigerWarehouse->id,
            'contract_ref' => 'TEST-NE-EXPIRED',
            'client_id' => $nigerClient->id,
            'qty' => 1,
            'expires_at' => now()->subDay(),
            'status' => 'active',
        ]);
        $expiring = Reservation::create([
            'stock_item_id' => $nigerItem->id,
            'warehouse_id' => $nigerWarehouse->id,
            'contract_ref' => 'TEST-NE-EXPIRING',
            'client_id' => $nigerClient->id,
            'qty' => 1,
            'expires_at' => now()->addDays(3),
            'status' => 'active',
        ]);

        $this->as('+22890009900');
        $alerts = $this->getJson('/api/stock/dashboard')->assertOk()->json('to_treat');
        $this->assertNotContains($expired->id, collect($alerts['expired_reservations'])->pluck('id')->all());
        $this->assertNotContains($expiring->id, collect($alerts['expiring_reservations'])->pluck('id')->all());

        $this->as('+22890005566');
        $alerts = $this->getJson('/api/stock/dashboard?scope=ALL')->assertOk()->json('to_treat');
        $this->assertContains($expired->id, collect($alerts['expired_reservations'])->pluck('id')->all());
        $this->assertContains($expiring->id, collect($alerts['expiring_reservations'])->pluck('id')->all());
    }

    public function test_transfer_creation_and_validation_rules(): void
    {
        $user = $this->as('+22890009900');
        $central = Warehouse::where('name', 'Entrepôt central — Lomé')->firstOrFail();
        $depot = Warehouse::where('name', 'Dépôt — Lomé-Bè')->firstOrFail();
        $niger = Warehouse::where('name', 'Entrepôt central — Niamey')->firstOrFail();
        $item = StockItem::where('sku', 'TV-001')->firstOrFail();

        $res = $this->postJson('/api/stock/transfers', [
            'from_warehouse_id' => $central->id, 'to_warehouse_id' => $depot->id,
            'lines' => [['stock_item_id' => $item->id, 'qty' => 3]],
        ])->assertOk()->assertJsonPath('status', 'demande')->json();
        $transfer = StockTransfer::findOrFail($res['id']);
        $this->assertSame($user->id, $transfer->requested_by);
        $this->assertSame(3, (int) $transfer->lines()->value('qty_requested'));

        // Même entrepôt, quantité nulle, lignes absentes : refusés
        $this->postJson('/api/stock/transfers', [
            'from_warehouse_id' => $central->id, 'to_warehouse_id' => $central->id,
            'lines' => [['stock_item_id' => $item->id, 'qty' => 0]],
        ])->assertStatus(422)->assertJsonValidationErrors(['to_warehouse_id', 'lines.0.qty']);

        $crossCountry = [
            'from_warehouse_id' => $central->id, 'to_warehouse_id' => $niger->id,
            'lines' => [['stock_item_id' => $item->id, 'qty' => 1]],
        ];
        // Le magasinier togolais ne voit même pas l'entrepôt nigérien
        $this->postJson('/api/stock/transfers', $crossCountry)->assertNotFound();
        // La direction voit les deux, mais le transfert entre pays reste interdit
        $this->as('+22890005566');
        $this->postJson('/api/stock/transfers', $crossCountry)->assertForbidden();
    }

    public function test_inventory_campaign_creation(): void
    {
        $this->as('+22890009900');
        $depot = Warehouse::where('name', 'Dépôt — Kara')->firstOrFail();

        $this->postJson('/api/stock/inventories', ['warehouse_id' => $depot->id, 'type' => 'tournant'])
            ->assertOk()->assertJsonPath('status', 'en_cours')->assertJsonPath('type', 'tournant');
        $this->postJson('/api/stock/inventories', ['warehouse_id' => $depot->id, 'type' => 'partiel'])
            ->assertStatus(422);
        $this->assertSame(1, $this->getJson("/api/stock/inventories?warehouse_id={$depot->id}")->json('total'));
    }
}
