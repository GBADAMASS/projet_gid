<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\Delivery;
use App\Models\InventoryCount;
use App\Models\InventoryCountLine;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderLine;
use App\Models\SavAction;
use App\Models\SavTicket;
use App\Models\SerialNumber;
use App\Models\StockItem;
use App\Models\StockLevel;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Database\Seeder;

/**
 * Données de démonstration de l'assistant 6 (Togo) : tournée de livraison du jour, tickets SAV,
 * inventaire planifié et bon de commande à réceptionner. Lancé par DatabaseSeeder.
 *
 * Comptes : livreur +228 90 00 88 99, magasinier +228 90 00 99 00, client Kofi Mensah +228 90 12 34 56
 * (mot de passe « password »).
 */
class Assistant6Seeder extends Seeder
{
    public function run(): void
    {
        $driver = User::where('role', 'livreur')->where('country', 'TG')->first();
        $storekeeper = User::where('role', 'magasinier')->where('country', 'TG')->first();
        $admin = User::where('role', 'admin')->first();
        $supervisor = User::where('role', 'superviseur')->where('country', 'TG')->first();
        $central = Warehouse::where('country', 'TG')->where('kind', 'central')->first();
        $phone = StockItem::where('sku', 'PHONE-001')->first();
        $moto = StockItem::where('sku', 'MOTO-001')->first();
        $tv = StockItem::where('sku', 'TV-001')->first();
        $fridge = StockItem::where('sku', 'REF-001')->first();
        if (! $driver || ! $central || ! $phone || ! $moto) {
            return; // socle absent (seeder lancé seul sur une base vide)
        }
        $kofi = User::where('phone', '+22890123456')->first()?->clientFile;
        $clients = Client::where('country', 'TG')->orderBy('id')->take(6)->get();
        $serial = fn (StockItem $item, string $value, string $status, ?Client $client = null) => SerialNumber::create([
            'stock_item_id' => $item->id, 'warehouse_id' => $central->id, 'value' => $value, 'status' => $status, 'client_id' => $client?->id,
        ]);
        $today = today();

        // ------------------------------------------------ Tournée de livraison du jour (écran 89)
        $plan = [
            // [client, article, n° de série, statut, heure, motif d'échec]
            [$clients[0], $phone, 'SN-TG-200101', 'livre', '08:30', null],
            [$clients[1], $moto, 'MOTO-TG-002001', 'en_route', '10:00', null],
            [$clients[2], $phone, 'SN-TG-200102', 'a_livrer', '11:30', null],
            [$clients[3], $phone, 'SN-TG-200103', 'a_livrer', '14:00', null],
            [$clients[4] ?? $clients[0], $moto, 'MOTO-TG-002002', 'a_livrer', '15:30', null],
        ];
        foreach ($plan as $i => [$client, $item, $value, $status, $time, $reason]) {
            $sn = $serial($item, $value, $status === 'livre' ? 'livre' : 'reserve', $status === 'livre' ? $client : null);
            [$h, $m] = explode(':', $time);
            $at = $today->copy()->setTime((int) $h, (int) $m);
            Delivery::create([
                'country' => 'TG', 'ref' => sprintf('LIV-TG-%s-%02d', $today->format('Ymd'), $i + 1),
                'warehouse_id' => $central->id, 'client_id' => $client->id, 'serial_number_id' => $sn->id,
                'driver_id' => $driver->id, 'status' => $status, 'address' => $client->district ?? 'Lomé',
                'scheduled_at' => $at,
                'started_at' => in_array($status, ['en_route', 'livre'], true) ? $at->copy()->subMinutes(20) : null,
                'completed_at' => $status === 'livre' ? $at->copy()->addMinutes(15) : null,
                'signature' => $status === 'livre' ? 'signature-demo' : null,
                'latitude' => $status === 'livre' ? 6.1319 : null, 'longitude' => $status === 'livre' ? 1.2228 : null,
            ]);
        }
        // Échec de la veille (client absent), reprogrammable
        $snFail = $serial($tv ?? $phone, 'SN-TG-200099', 'reserve');
        Delivery::create([
            'country' => 'TG', 'ref' => 'LIV-TG-'.$today->copy()->subDay()->format('Ymd').'-01', 'warehouse_id' => $central->id,
            'client_id' => $clients[5]->id ?? $clients[0]->id, 'serial_number_id' => $snFail->id, 'driver_id' => $driver->id,
            'status' => 'echec', 'address' => ($clients[5] ?? $clients[0])->district ?? 'Lomé',
            'scheduled_at' => $today->copy()->subDay()->setTime(16, 0), 'started_at' => $today->copy()->subDay()->setTime(15, 40),
            'completed_at' => $today->copy()->subDay()->setTime(16, 10), 'failure_reason' => 'absent',
            'failure_note' => 'Client injoignable, voisin prévenu. À reprogrammer.',
        ]);

        // ------------------------------------------------ SAV (écrans 91 et 93)
        if ($kofi) {
            // Smartphone livré à Kofi il y a 2 mois : sous garantie
            $snKofi = $serial($phone, 'SN-TG-199950', 'sav', $kofi);
            Delivery::create([
                'country' => 'TG', 'ref' => 'LIV-TG-'.$today->copy()->subMonths(2)->format('Ymd').'-03', 'warehouse_id' => $central->id,
                'client_id' => $kofi->id, 'serial_number_id' => $snKofi->id, 'driver_id' => $driver->id, 'status' => 'livre',
                'address' => $kofi->district ?? 'Lomé', 'scheduled_at' => $today->copy()->subMonths(2)->setTime(10, 0),
                'completed_at' => $today->copy()->subMonths(2)->setTime(10, 20), 'signature' => 'signature-demo',
            ]);
            $t1 = SavTicket::create([
                'country' => 'TG', 'ref' => 'SAV-'.$today->format('Y').'-0001', 'client_id' => $kofi->id, 'serial_number_id' => $snKofi->id,
                'status' => 'diagnostic', 'category' => 'batterie', 'priority' => 'normale',
                'description' => 'La batterie se décharge en moins de 3 heures depuis une semaine.',
                'opened_at' => now()->subDays(3), 'sla_deadline' => now()->subDays(3)->addDays(7), 'diagnosed_at' => now()->subDays(2),
                'diagnosis' => 'Batterie défectueuse confirmée au test de charge.', 'assigned_to' => $supervisor?->id,
            ]);
            $this->actions($t1, [
                [null, 'creation', 'Ticket créé par le client via l\'application', 3],
                [$supervisor, 'appel', 'Client rappelé : dépôt de l\'appareil à l\'agence Lomé-Bè.', 3],
                [$supervisor, 'diagnostic', 'Batterie défectueuse confirmée, remplacement sous garantie.', 2],
            ], $kofi);
        }
        $other = $clients[1];
        $snOther = $serial($moto, 'MOTO-TG-001990', 'sav', $other);
        $t2 = SavTicket::create([
            'country' => 'TG', 'ref' => 'SAV-'.$today->format('Y').'-0002', 'client_id' => $other->id, 'serial_number_id' => $snOther->id,
            'status' => 'ouvert', 'category' => 'autre', 'priority' => 'haute',
            'description' => 'La moto ne démarre plus à froid, bruit anormal au démarreur.',
            'opened_at' => now()->subDays(5), 'sla_deadline' => now()->subDays(2), // délai dépassé
        ]);
        $this->actions($t2, [[null, 'creation', 'Ticket créé par l\'agent pour le client', 5]]);

        // ------------------------------------------------ Inventaire planifié de l'entrepôt central (écran 87)
        $inv = InventoryCount::create([
            'ref' => 'INV-'.$today->format('Ymd').'-002', 'warehouse_id' => $central->id, 'type' => 'tournant',
            'status' => 'planifie', 'started_at' => $today->copy()->addDay()->setTime(8, 0), 'created_by' => $storekeeper?->id ?? $admin->id,
        ]);
        foreach (array_filter([$fridge, $tv, $phone, $moto]) as $item) {
            $level = StockLevel::where('stock_item_id', $item->id)->where('warehouse_id', $central->id)->first();
            InventoryCountLine::create([
                'inventory_count_id' => $inv->id, 'stock_item_id' => $item->id,
                'qty_expected' => $level?->physical ?? 0,
            ]);
        }

        // ------------------------------------------------ Bon de commande envoyé, à réceptionner (écran 88)
        $po = PurchaseOrder::create([
            'ref' => 'PO-'.$today->format('Ymd').'-002', 'warehouse_id' => $central->id, 'supplier' => 'Tecno Mobile Afrique',
            'status' => 'envoye', 'expected_at' => $today->toDateString(), 'created_by' => $admin->id,
        ]);
        PurchaseOrderLine::create(['purchase_order_id' => $po->id, 'stock_item_id' => $phone->id, 'qty_ordered' => 3, 'qty_received' => 0, 'unit_cost' => 52000]);
        PurchaseOrderLine::create(['purchase_order_id' => $po->id, 'stock_item_id' => ($tv ?? $phone)->id, 'qty_ordered' => 4, 'qty_received' => 0, 'unit_cost' => 115000]);
    }

    /** @param  array<int, array{0: ?User, 1: string, 2: string, 3: int}>  $rows */
    private function actions(SavTicket $ticket, array $rows, ?Client $client = null): void
    {
        foreach ($rows as [$user, $kind, $note, $daysAgo]) {
            $a = SavAction::create([
                'ticket_id' => $ticket->id, 'user_id' => $user?->id ?? $client?->user_id, 'action' => $kind, 'note' => $note,
            ]);
            $a->created_at = now()->subDays($daysAgo);
            $a->save();
        }
    }
}
