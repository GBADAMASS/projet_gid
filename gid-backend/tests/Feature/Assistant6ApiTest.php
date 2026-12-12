<?php

namespace Tests\Feature;

use App\Models\Delivery;
use App\Models\InventoryCount;
use App\Models\PurchaseOrder;
use App\Models\SavTicket;
use App\Models\SerialNumber;
use App\Models\StockLevel;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Assistant 6 : livraison (89-90), SAV (91, 93), inventaire terrain (87), réception (88) — sur les données du seeder. */
class Assistant6ApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function as(string $phone): User
    {
        $user = User::where('phone', $phone)->firstOrFail();
        Sanctum::actingAs($user);

        return $user;
    }

    private const LIVREUR = '+22890008899';
    private const MAGASINIER = '+22890009900';
    private const CLIENT = '+22890123456';
    private const SUPERVISEUR = '+22890003344';
    private const COMPTABLE_NE = '+22790001122';

    public function test_driver_route_and_delivery_lifecycle(): void
    {
        $this->as(self::LIVREUR);
        $route = $this->getJson('/api/delivery/route')->assertOk()->json();
        $this->assertSame(5, $route['kpi']['total']);
        $this->assertSame(3, $route['kpi']['a_livrer']);
        $this->assertSame('SN-TG-200101', $route['deliveries'][0]['serialValue']);
        $this->assertCount(1, $route['routes']);

        $d = Delivery::where('status', 'a_livrer')->orderBy('scheduled_at')->firstOrFail();
        $this->postJson("/api/delivery/deliveries/{$d->id}/complete", ['signature' => 'x'])->assertStatus(422); // pas en route
        $this->postJson("/api/delivery/deliveries/{$d->id}/start")->assertOk()->assertJsonPath('status', 'en_route');

        // Signature au doigt : data URL de plusieurs Ko (colonne élargie)
        $signature = 'data:image/png;base64,'.str_repeat('A', 6000);
        $this->postJson("/api/delivery/deliveries/{$d->id}/complete", ['signature' => $signature, 'latitude' => 6.13, 'longitude' => 1.22])
            ->assertOk()->assertJsonPath('status', 'livre');
        $this->assertSame($signature, $d->fresh()->signature);
        $this->assertSame('livre', SerialNumber::find($d->serial_number_id)->status);
        $this->assertSame($d->client_id, SerialNumber::find($d->serial_number_id)->client_id);

        $next = Delivery::where('status', 'a_livrer')->orderBy('scheduled_at')->firstOrFail();
        $this->postJson("/api/delivery/deliveries/{$next->id}/start")->assertOk();
        $this->postJson("/api/delivery/deliveries/{$next->id}/fail", ['reason' => 'inconnu'])->assertStatus(422);
        $this->postJson("/api/delivery/deliveries/{$next->id}/fail", ['reason' => 'absent', 'note' => 'Porte close'])
            ->assertOk()->assertJsonPath('failureReason', 'absent');
    }

    public function test_a_driver_cannot_act_on_another_drivers_delivery(): void
    {
        $other = User::create(['full_name' => 'Autre livreur', 'phone' => '+22890008800', 'password' => 'password', 'role' => 'livreur', 'country' => 'TG', 'active' => true]);
        $d = Delivery::where('status', 'en_route')->firstOrFail();
        Sanctum::actingAs($other);

        $this->getJson('/api/delivery/route')->assertOk()->assertJsonPath('kpi.total', 0);
        $this->getJson("/api/delivery/deliveries/{$d->id}")->assertForbidden();
        $this->postJson("/api/delivery/deliveries/{$d->id}/complete", ['signature' => 'x'])->assertForbidden();
        $this->postJson("/api/delivery/deliveries/{$d->id}/fail", ['reason' => 'absent'])->assertForbidden();
        $this->assertSame('en_route', $d->fresh()->status);
        $this->assertSame(0, $this->getJson('/api/delivery/deliveries')->json('pagination.total'));
    }

    public function test_back_office_sees_deliveries_of_its_country_only(): void
    {
        $this->as(self::SUPERVISEUR);
        $this->assertSame(7, $this->getJson('/api/delivery/deliveries')->assertOk()->json('pagination.total'));
        $this->getJson('/api/delivery/routes')->assertOk()->assertJsonCount(1);
        $this->postJson('/api/delivery/deliveries/'.Delivery::first()->id.'/start')->assertForbidden(); // action réservée au livreur

        $this->as(self::COMPTABLE_NE);
        $this->assertSame(0, $this->getJson('/api/delivery/deliveries')->json('pagination.total'));
        $this->getJson('/api/delivery/deliveries/'.Delivery::first()->id)->assertNotFound();
        $this->as(self::CLIENT);
        $this->getJson('/api/delivery/deliveries')->assertForbidden();
    }

    public function test_client_opens_and_follows_sav_tickets(): void
    {
        $this->as(self::CLIENT);
        $serials = $this->getJson('/api/sav/serials')->assertOk()->json();
        $this->assertContains('SN-TG-199950', array_column($serials, 'value'));

        $tracking = $this->getJson('/api/sav/tracking')->assertOk()->json('tickets');
        $this->assertCount(1, $tracking);
        $this->assertTrue($tracking[0]['warranty']); // livré il y a 2 mois

        $serialId = SerialNumber::where('value', 'SN-TG-200101')->value('id'); // livré à un autre client
        $mine = SerialNumber::where('value', 'SN-TG-199950')->firstOrFail();
        $this->postJson('/api/sav/tickets', ['serial_number_id' => $mine->id, 'category' => 'ecran', 'description' => 'court'])->assertStatus(422);
        $created = $this->postJson('/api/sav/tickets', ['serial_number_id' => $mine->id, 'category' => 'ecran', 'description' => 'Écran fissuré après une chute.'])
            ->assertCreated()->assertJsonPath('status', 'ouvert')->json();
        $this->getJson("/api/sav/tickets/{$created['id']}")->assertOk();

        $foreign = SavTicket::where('client_id', '!=', $mine->client_id)->firstOrFail();
        $this->getJson("/api/sav/tickets/{$foreign->id}")->assertNotFound();
        $this->getJson('/api/sav/dashboard')->assertForbidden();
        $this->assertNotNull($serialId);
    }

    public function test_back_office_processes_sav_with_state_machine(): void
    {
        $this->as(self::SUPERVISEUR);
        $dash = $this->getJson('/api/sav/dashboard')->assertOk()->json();
        $this->assertSame(2, $dash['kpi']['total']);
        $this->assertCount(1, $dash['overdue']); // ticket « haute » au délai dépassé

        $t = SavTicket::where('status', 'ouvert')->firstOrFail();
        $this->postJson("/api/sav/tickets/{$t->id}/status", ['status' => 'echange'])->assertStatus(422); // ouvert → échange interdit
        $this->postJson("/api/sav/tickets/{$t->id}/status", ['status' => 'diagnostic', 'diagnosis' => 'Démarreur HS'])->assertOk();
        $this->postJson("/api/sav/tickets/{$t->id}/actions", ['type' => 'appel', 'note' => 'Client prévenu', 'is_internal' => true])->assertCreated();
        $this->postJson("/api/sav/tickets/{$t->id}/assign", ['technician_id' => User::where('phone', self::CLIENT)->value('id')])->assertStatus(422);
        $this->postJson("/api/sav/tickets/{$t->id}/status", ['status' => 'clos', 'resolution' => 'Démarreur remplacé'])->assertOk();
        $this->assertSame('vendu', $t->serialNumber->fresh()->status);
        $detail = $this->getJson("/api/sav/tickets/{$t->id}")->assertOk()->json();
        $this->assertGreaterThanOrEqual(3, count($detail['actions']));

        $this->as(self::COMPTABLE_NE);
        $this->getJson("/api/sav/tickets/{$t->id}")->assertNotFound();
        $this->postJson("/api/sav/tickets/{$t->id}/actions", ['type' => 'appel', 'note' => 'x'])->assertNotFound();
    }

    public function test_blind_inventory_count_then_validation_adjusts_stock(): void
    {
        $inv = InventoryCount::where('status', 'planifie')->firstOrFail();
        $this->as(self::MAGASINIER);
        $this->postJson("/api/inventories/{$inv->id}/start")->assertOk()->assertJsonPath('status', 'en_cours');

        $show = $this->getJson("/api/inventories/{$inv->id}")->assertOk()->json();
        $this->assertNull($show['lines'][0]['expectedQty']); // comptage à l'aveugle

        $lines = $inv->lines()->get();
        foreach ($lines as $i => $line) {
            $counted = $i === 0 ? $line->qty_expected - 2 : $line->qty_expected;
            $res = $this->postJson("/api/inventories/{$inv->id}/count", ['line_id' => $line->id, 'counted_qty' => $counted, 'motive' => $i === 0 ? 'Casse' : null])
                ->assertOk()->json();
            $this->assertSame($i === 0 ? -2 : 0, $res['variance']);
        }
        $this->postJson("/api/inventories/{$inv->id}/count", ['line_id' => $lines[0]->id, 'counted_qty' => 1])->assertStatus(422); // déjà comptée
        $this->postJson("/api/inventories/{$inv->id}/submit")->assertOk()->assertJsonPath('status', 'en_validation');
        $this->postJson("/api/inventories/{$inv->id}/validate")->assertForbidden(); // réservé à la supervision

        $before = StockLevel::where('stock_item_id', $lines[0]->stock_item_id)->where('warehouse_id', $inv->warehouse_id)->value('physical');
        $this->as(self::SUPERVISEUR);
        $this->postJson("/api/inventories/{$inv->id}/validate")->assertOk()->assertJsonPath('status', 'valide')->assertJsonPath('totalVariance', -2);
        $this->assertSame($before - 2, StockLevel::where('stock_item_id', $lines[0]->stock_item_id)->where('warehouse_id', $inv->warehouse_id)->value('physical'));
    }

    public function test_reception_updates_stock_and_order_status(): void
    {
        $po = PurchaseOrder::where('supplier', 'Tecno Mobile Afrique')->firstOrFail();
        [$phoneLine, $tvLine] = $po->lines()->orderBy('id')->get()->all();
        $this->as(self::MAGASINIER);

        $rec = $this->postJson("/api/purchase-orders/{$po->id}/receptions")->assertCreated()->json();
        $before = (int) StockLevel::where('stock_item_id', $phoneLine->stock_item_id)->where('warehouse_id', $po->warehouse_id)->value('physical');

        $this->postJson("/api/receptions/{$rec['id']}/lines", ['purchase_order_line_id' => $phoneLine->id, 'qty_received' => 3, 'condition' => 'ok',
            'serial_numbers' => ['SN-TG-300001', 'SN-TG-300002']])->assertStatus(422); // 2 numéros pour 3 unités
        $this->postJson("/api/receptions/{$rec['id']}/lines", ['purchase_order_line_id' => $phoneLine->id, 'qty_received' => 3, 'condition' => 'ok',
            'serial_numbers' => ['SN-TG-300001', 'SN-TG-300002', 'SN-TG-300003']])->assertCreated();
        $this->assertSame($before + 3, (int) StockLevel::where('stock_item_id', $phoneLine->stock_item_id)->where('warehouse_id', $po->warehouse_id)->value('physical'));
        $this->assertSame(3, SerialNumber::where('value', 'like', 'SN-TG-3000%')->where('status', 'en_stock')->count());

        $this->getJson('/api/purchase-orders/'.$po->id)->assertOk()->assertJsonPath('status', 'recu_partiellement');
        $this->postJson("/api/receptions/{$rec['id']}/complete")->assertStatus(422); // ligne TV non reçue
        $this->postJson("/api/receptions/{$rec['id']}/lines", ['purchase_order_line_id' => $tvLine->id, 'qty_received' => 5, 'condition' => 'ok'])->assertStatus(422); // > commandé
        $this->postJson("/api/receptions/{$rec['id']}/lines", ['purchase_order_line_id' => $tvLine->id, 'qty_received' => 4, 'condition' => 'endommage', 'damage_note' => 'Cartons écrasés'])->assertCreated();
        $this->postJson("/api/receptions/{$rec['id']}/complete")->assertOk()->assertJsonPath('status', 'valide');
        $this->assertSame('recu', $po->fresh()->status);

        $this->as(self::COMPTABLE_NE);
        $this->getJson("/api/receptions/{$rec['id']}")->assertForbidden(); // rôle comptable non autorisé
    }
}
