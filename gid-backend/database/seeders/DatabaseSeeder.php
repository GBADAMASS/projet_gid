<?php

namespace Database\Seeders;

use App\Models\Agency;
use App\Models\Alert;
use App\Models\AuditEntry;
use App\Models\Category;
use App\Models\Client;
use App\Models\ClientNotification;
use App\Models\InventoryCount;
use App\Models\InventoryCountLine;
use App\Models\Location;
use App\Models\Lot;
use App\Models\Operation;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderLine;
use App\Models\Reservation;
use App\Models\SerialNumber;
use App\Models\StockItem;
use App\Models\StockLevel;
use App\Models\StockMovement;
use App\Models\StockTransfer;
use App\Models\StockTransferLine;
use App\Models\User;
use App\Models\Visit;
use App\Models\Warehouse;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

/**
 * Données de démonstration : les mêmes que les maquettes du front (ancien src/data/mock.ts),
 * recalées pour que « la journée de la maquette » (09/12/2026) tombe aujourd'hui,
 * plus 6 mois d'historique généré pour alimenter les tableaux de bord.
 *
 * Tous les comptes de démo ont le mot de passe « password ».
 */
class DatabaseSeeder extends Seeder
{
    private int $shift;

    /** Identifiants de la maquette (« a1 », « cl1 », « pu1 »…) → identifiants en base. */
    private array $ids = [];

    private string $password;

    public function run(): void
    {
        $this->shift = (int) Carbon::parse('2026-12-09')->diffInDays(today(), false);
        $this->password = Hash::make('password');
        mt_srand(42);

        $this->agencies();
        $this->users();
        $this->catalog();
        $this->stock();
        $this->clients();
        $this->operations();
        $this->history();
        $this->visits();
        $this->alertsAndAudit();
        $this->notifications();

        // Assistant 6 : livraisons, SAV, inventaire planifié, bon de commande à réceptionner
        $this->call(Assistant6Seeder::class);
    }

    /** Date de la maquette décalée sur aujourd'hui. */
    private function d(string $mockDate): Carbon
    {
        return Carbon::parse($mockDate)->addDays($this->shift);
    }

    private function agencies(): void
    {
        foreach ([
            ['ag-tg-1', 'Lomé-Bè', 'Lomé', 'TG', 'Komlan Agbo'],
            ['ag-tg-2', 'Lomé-Tokoin', 'Lomé', 'TG', 'Afi Mensah'],
            ['ag-tg-3', 'Kara', 'Kara', 'TG', 'Essoham Tchala'],
            ['ag-ne-1', 'Niamey-Plateau', 'Niamey', 'NE', 'Aïcha Diallo'],
            ['ag-ne-2', 'Zinder-Centre', 'Zinder', 'NE', 'Moussa Abdou'],
            ['ag-ml-1', 'Bamako-Hamdallaye', 'Bamako', 'ML', 'Fatoumata Koné'],
            ['ag-ml-2', 'Bamako-ACI 2000', 'Bamako', 'ML', 'Oumar Traoré'],
        ] as [$key, $name, $city, $country, $manager]) {
            $this->ids[$key] = Agency::create(['name' => $name, 'city' => $city, 'country' => $country, 'manager_name' => $manager])->id;
        }
    }

    private function user(string $key, string $name, string $phone, string $role, string $country, ?string $agency = null, array $extra = []): User
    {
        $u = User::create([
            'full_name' => $name, 'phone' => User::normalizePhone($phone), 'password' => $this->password,
            'role' => $role, 'country' => $country, 'agency_id' => $agency ? $this->ids[$agency] : null, ...$extra,
        ]);
        $this->ids[$key] = $u->id;

        return $u;
    }

    private function users(): void
    {
        // Agents de terrain
        foreach ([
            ['a1', 'Yao Mensah', '+228 90 11 22 33', 'ag-tg-1', 'TG', true, '2026-12-09T17:42', true],
            ['a2', 'Essi Amouzou', '+228 91 44 55 66', 'ag-tg-1', 'TG', true, '2026-12-09T17:38', true],
            ['a3', 'Abla Kossi', '+228 92 77 88 99', 'ag-tg-2', 'TG', true, '2026-12-09T17:45', false],
            ['a4', 'Komi Tchangai', '+228 93 10 20 30', 'ag-tg-3', 'TG', true, '2026-12-08T11:18', false],
            ['a5', 'Ibrahim Seydou', '+227 96 12 34 56', 'ag-ne-1', 'NE', true, '2026-12-09T17:40', true],
            ['a6', 'Mariama Issa', '+227 97 65 43 21', 'ag-ne-2', 'NE', true, '2026-12-09T16:05', true],
            ['a7', 'Seydou Traoré', '+223 76 11 22 33', 'ag-ml-2', 'ML', true, '2026-12-09T15:12', true],
            ['a8', 'Amadou Coulibaly', '+223 66 44 55 66', 'ag-ml-1', 'ML', false, '2026-12-01T09:30', false],
        ] as [$key, $name, $phone, $agency, $country, $active, $seen, $online]) {
            $this->user($key, $name, $phone, 'agent', $country, $agency, ['active' => $active, 'online' => $online, 'last_seen_at' => $this->d($seen)]);
        }

        // Personnel
        $this->user('u-cp1', 'Komlan Agbo', '+228 90 00 11 22', 'comptable', 'TG');
        $this->user('u-cp2', 'Hadiza Moussa', '+227 90 00 11 22', 'comptable', 'NE');
        $this->user('u-cp3', 'Bintou Sangaré', '+223 70 00 11 22', 'comptable', 'ML');
        $this->user('u-sp1', 'Afi Mensah', '+228 90 00 33 44', 'superviseur', 'TG', 'ag-tg-1');
        $this->user('u-dg1', 'Direction générale', '+228 90 00 55 66', 'direction', 'TG');
        $this->user('u-ad1', 'Admin central', '+228 90 00 77 88', 'admin', 'TG');
        // Module M — Stock : magasinier
        $this->user('u-mg1', 'Kofi Gbedey', '+228 90 00 99 00', 'magasinier', 'TG');
        // Assistant 6 — livraison / recouvrement
        $this->user('u-lv1', 'Yao Livreur', '+228 90 00 88 99', 'livreur', 'TG');
        $this->user('u-rc1', 'Akossiwa Recouvrement', '+228 90 00 66 97', 'agent_recouvrement', 'TG');
    }

    private function catalog(): void
    {
        foreach ([
            ['c-elec', 'Électroménager', 'refrigerator'], ['c-tv', 'TV & Électronique', 'tv'], ['c-moto', 'Mobilité', 'bike'],
            ['c-meuble', 'Meubles', 'sofa'], ['c-solaire', 'Énergie solaire', 'sun'], ['c-phone', 'Téléphonie', 'smartphone'],
        ] as [$key, $name, $icon]) {
            $this->ids[$key] = Category::create(['name' => $name, 'icon' => $icon])->id;
        }

        foreach ([
            ['p1', 'Réfrigérateur Haier 210 L', 'c-elec', 'Réfrigérateur double porte, classe A+, faible consommation, garantie 12 mois.', ['TG' => 220000, 'NE' => 235000, 'ML' => 230000], true, 148],
            ['p2', 'Congélateur coffre 200 L', 'c-elec', 'Congélateur coffre, idéal pour commerce de proximité. Garantie 12 mois.', ['TG' => 245000, 'NE' => 255000, 'ML' => 250000], true, 89],
            ['p3', 'Téléviseur LED 43"', 'c-tv', 'Smart TV 43 pouces Full HD, 2 HDMI, USB. Garantie 12 mois.', ['TG' => 165000, 'NE' => 175000, 'ML' => 170000], true, 74],
            ['p4', 'Moto 125 cc', 'c-moto', 'Moto utilitaire 125 cc, consommation réduite, entretien en agence.', ['TG' => 550000, 'NE' => 575000, 'ML' => 565000], true, 112],
            ['p5', 'Kit solaire 300 W', 'c-solaire', 'Panneau 300 W, batterie, régulateur et 4 ampoules. Installation incluse.', ['TG' => 185000, 'NE' => 190000, 'ML' => 180000], true, 115],
            ['p6', 'Canapé 3 places', 'c-meuble', 'Canapé tissu 3 places, structure bois massif.', ['TG' => 245000, 'ML' => 240000], true, 31],
            ['p7', 'Smartphone 128 Go', 'c-phone', 'Smartphone double SIM, 128 Go, écran 6,5".', ['TG' => 85000, 'NE' => 90000, 'ML' => 88000], true, 66],
            ['p8', 'Ventilateur sur pied', 'c-elec', 'Ventilateur 3 vitesses, oscillant.', ['TG' => 25000, 'NE' => 27000, 'ML' => 26000], false, 9],
        ] as [$key, $name, $cat, $desc, $prices, $active, $interest]) {
            $p = Product::create(['name' => $name, 'category_id' => $this->ids[$cat], 'description' => $desc, 'active' => $active, 'interest_count' => $interest]);
            foreach ($prices as $country => $price) {
                $p->prices()->create(['country' => $country, 'price' => $price]);
            }
            $this->ids[$key] = $p->id;
        }
    }

    /** Module M — Stock : entrepôts, articles, niveaux, mouvements. */
    private function stock(): void
    {
        // Entrepôts : central par pays + dépôts d'agence
        foreach ([
            ['wh-tg-central', 'Entrepôt central — Lomé', 'central', 'TG', null, 'Zone industrielle de Lomé', 5000],
            ['wh-tg-ag1', 'Dépôt — Lomé-Bè', 'agence', 'TG', 'ag-tg-1', 'Quartier Bè', 800],
            ['wh-tg-ag2', 'Dépôt — Lomé-Tokoin', 'agence', 'TG', 'ag-tg-2', 'Quartier Tokoin', 600],
            ['wh-tg-ag3', 'Dépôt — Kara', 'agence', 'TG', 'ag-tg-3', 'Centre Kara', 500],
            ['wh-ne-central', 'Entrepôt central — Niamey', 'central', 'NE', null, 'Zone industrielle de Niamey', 4000],
            ['wh-ne-ag1', 'Dépôt — Niamey-Plateau', 'agence', 'NE', 'ag-ne-1', 'Quartier Plateau', 700],
            ['wh-ne-ag2', 'Dépôt — Zinder', 'agence', 'NE', 'ag-ne-2', 'Centre Zinder', 450],
            ['wh-ml-central', 'Entrepôt central — Bamako', 'central', 'ML', null, 'Zone industrielle de Bamako', 4500],
            ['wh-ml-ag1', 'Dépôt — Bamako-Hamdallaye', 'agence', 'ML', 'ag-ml-1', 'Quartier Hamdallaye', 600],
            ['wh-ml-ag2', 'Dépôt — Bamako-ACI 2000', 'agence', 'ML', 'ag-ml-2', 'ACI 2000', 550],
        ] as [$key, $name, $kind, $country, $agency, $address, $capacity]) {
            $this->ids[$key] = Warehouse::create([
                'name' => $name, 'kind' => $kind, 'country' => $country,
                'agency_id' => $agency ? $this->ids[$agency] : null,
                'address' => $address, 'capacity' => $capacity, 'is_mobile' => false,
            ])->id;
        }

        // Emplacements (allée-rayon-case)
        foreach ([
            ['wh-tg-central', 'TG-A-01-01', 'Allée A, Rayon 01, Case 01'],
            ['wh-tg-central', 'TG-A-01-02', 'Allée A, Rayon 01, Case 02'],
            ['wh-tg-central', 'TG-A-02-01', 'Allée A, Rayon 02, Case 01'],
            ['wh-tg-central', 'TG-B-01-01', 'Allée B, Rayon 01, Case 01'],
            ['wh-ne-central', 'NE-A-01-01', 'Allée A, Rayon 01, Case 01'],
            ['wh-ne-central', 'NE-A-01-02', 'Allée A, Rayon 01, Case 02'],
            ['wh-ml-central', 'ML-A-01-01', 'Allée A, Rayon 01, Case 01'],
            ['wh-ml-central', 'ML-A-01-02', 'Allée A, Rayon 01, Case 02'],
        ] as [$wh, $code, $label]) {
            Location::create(['warehouse_id' => $this->ids[$wh], 'code' => $code, 'label' => $label]);
        }

        // Articles de stock (plus détaillés que products)
        foreach ([
            ['si-p1', 'REF-001', '4890012345678', 'c-elec', 'Réfrigérateur Haier 210 L', 'unité', 150000, 220000, 5, 3, true, false, false, 'TG'],
            ['si-p2', 'REF-002', '4890012345679', 'c-elec', 'Congélateur coffre 200 L', 'unité', 180000, 245000, 5, 3, true, false, false, 'TG'],
            ['si-p3', 'TV-001', '4890012345680', 'c-tv', 'Téléviseur LED 43"', 'unité', 120000, 165000, 10, 5, true, false, false, 'TG'],
            ['si-p4', 'MOTO-001', '4890012345681', 'c-moto', 'Moto 125 cc', 'unité', 400000, 550000, 3, 2, true, true, false, 'TG'],
            ['si-p5', 'SOL-001', '4890012345682', 'c-solaire', 'Kit solaire 300 W', 'unité', 120000, 185000, 8, 4, true, false, true, 'TG'],
            ['si-p6', 'MEUB-001', '4890012345683', 'c-meuble', 'Canapé 3 places', 'unité', 150000, 245000, 3, 2, false, false, false, 'TG'],
            ['si-p7', 'PHONE-001', '4890012345684', 'c-phone', 'Smartphone 128 Go', 'unité', 55000, 85000, 15, 8, true, true, false, 'TG'],
            ['si-p8', 'VENT-001', '4890012345685', 'c-elec', 'Ventilateur sur pied', 'unité', 15000, 25000, 20, 10, false, false, false, 'TG'],
        ] as [$key, $sku, $barcode, $cat, $name, $unit, $cost, $sale, $threshold, $safety, $serial, $lots, $expiry, $country]) {
            $this->ids[$key] = StockItem::create([
                'country' => $country, 'sku' => $sku, 'barcode' => $barcode,
                'category_id' => $this->ids[$cat], 'name' => $name, 'unit' => $unit,
                'cost_price' => $cost, 'sale_price' => $sale,
                'threshold' => $threshold, 'safety_stock' => $safety,
                'has_serial' => $serial, 'has_lots' => $lots, 'track_expiry' => $expiry,
                'active' => true,
            ])->id;
        }

        // Niveaux de stock par entrepôt
        $stockLevels = [
            ['si-p1', 'wh-tg-central', 45, 12, 5],
            ['si-p1', 'wh-tg-ag1', 8, 3, 2],
            ['si-p2', 'wh-tg-central', 30, 5, 3],
            ['si-p3', 'wh-tg-central', 60, 8, 5],
            ['si-p3', 'wh-tg-ag2', 15, 2, 2],
            ['si-p4', 'wh-tg-central', 20, 5, 2],
            ['si-p5', 'wh-tg-central', 40, 10, 4],
            ['si-p5', 'wh-ne-central', 25, 6, 3],
            ['si-p5', 'wh-ml-central', 30, 8, 4],
            ['si-p6', 'wh-tg-central', 10, 2, 2],
            ['si-p7', 'wh-tg-central', 80, 15, 8],
            ['si-p7', 'wh-ne-central', 50, 10, 5],
            ['si-p7', 'wh-ml-central', 60, 12, 6],
            ['si-p8', 'wh-tg-central', 100, 0, 10],
        ];
        foreach ($stockLevels as [$item, $wh, $physical, $reserved, $safety]) {
            StockLevel::create([
                'stock_item_id' => $this->ids[$item],
                'warehouse_id' => $this->ids[$wh],
                'physical' => $physical,
                'reserved' => $reserved,
                'safety' => $safety,
            ]);
        }

        // Numéros de série (pour articles avec has_serial)
        $serials = [
            ['si-p4', 'wh-tg-central', 'MOTO-TG-001234', 'en_stock'],
            ['si-p4', 'wh-tg-central', 'MOTO-TG-001235', 'en_stock'],
            ['si-p4', 'wh-tg-central', 'MOTO-TG-001236', 'en_stock'],
            ['si-p7', 'wh-tg-central', 'SN-TG-100001', 'en_stock'],
            ['si-p7', 'wh-tg-central', 'SN-TG-100002', 'en_stock'],
            ['si-p7', 'wh-tg-central', 'SN-TG-100003', 'en_stock'],
        ];
        foreach ($serials as [$item, $wh, $value, $status]) {
            SerialNumber::create([
                'stock_item_id' => $this->ids[$item],
                'warehouse_id' => $this->ids[$wh],
                'value' => $value,
                'status' => $status,
                'client_id' => null,
            ]);
        }

        // Lots (pour articles périssables)
        Lot::create([
            'stock_item_id' => $this->ids['si-p5'],
            'code' => 'LOT-SOL-2024-01',
            'expiry' => now()->addMonths(18)->toDateString(),
            'qty' => ['wh-tg-central' => 20, 'wh-ne-central' => 15, 'wh-ml-central' => 20],
        ]);

        // Mouvements de stock (réceptions, réservations, livraisons)
        $movements = [
            ['si-p1', 'wh-tg-central', 'reception', 50, 'u-mg1', 'Réception fournisseur Haier'],
            ['si-p1', 'wh-tg-central', 'reservation', -12, null, 'Réservation contrat GID-TG-0142'],
            ['si-p5', 'wh-tg-central', 'reception', 60, 'u-mg1', 'Réception fournisseur SunPower'],
            ['si-p5', 'wh-tg-central', 'reservation', -10, null, 'Réservation contrat GID-TG-0143'],
            ['si-p4', 'wh-tg-central', 'reception', 25, 'u-mg1', 'Réception fournisseur Yamaha'],
            ['si-p4', 'wh-tg-central', 'livraison', -5, 'u-mg1', 'Livraison client GID-TG-0151'],
        ];
        foreach ($movements as [$item, $wh, $kind, $qty, $user, $motive]) {
            StockMovement::create([
                'stock_item_id' => $this->ids[$item],
                'warehouse_id' => $this->ids[$wh],
                'kind' => $kind,
                'qty' => $qty,
                'user_id' => $user ? $this->ids[$user] : null,
                'motive' => $motive,
            ]);
        }

        // Réservations (liées aux échéanciers) - sans clients pour l'instant
        $reservations = [
            ['si-p1', 'wh-tg-central', 'CTR-001', null, 12, now()->addDays(14)],
            ['si-p5', 'wh-tg-central', 'CTR-002', null, 10, now()->addDays(7)],
            ['si-p3', 'wh-tg-ag2', 'CTR-003', null, 2, now()->addDays(21)],
        ];
        foreach ($reservations as [$item, $wh, $contract, $client, $qty, $expires]) {
            Reservation::create([
                'stock_item_id' => $this->ids[$item],
                'warehouse_id' => $this->ids[$wh],
                'contract_ref' => $contract,
                'client_id' => null,
                'qty' => $qty,
                'expires_at' => $expires,
                'status' => 'active',
            ]);
        }

        // Transferts inter-entrepôts
        $transfer = StockTransfer::create([
            'ref' => 'TRF-20261209-001',
            'from_warehouse_id' => $this->ids['wh-tg-central'],
            'to_warehouse_id' => $this->ids['wh-tg-ag1'],
            'status' => 'en_transit',
            'requested_by' => $this->ids['u-mg1'],
            'requested_at' => $this->d('2026-12-09T10:00'),
            'shipped_at' => $this->d('2026-12-09T11:30'),
        ]);
        $this->ids['trf1'] = $transfer->id;
        StockTransferLine::create([
            'transfer_id' => $transfer->id,
            'stock_item_id' => $this->ids['si-p1'],
            'qty_requested' => 5,
            'qty_sent' => 5,
            'qty_received' => 0,
        ]);

        // Bons de commande fournisseur
        $po = PurchaseOrder::create([
            'ref' => 'PO-20261209-001',
            'warehouse_id' => $this->ids['wh-tg-central'],
            'supplier' => 'Haier West Africa',
            'status' => 'envoye',
            'expected_at' => $this->d('2026-12-20')->toDateString(),
            'created_by' => $this->ids['u-mg1'],
        ]);
        $this->ids['po1'] = $po->id;
        PurchaseOrderLine::create([
            'purchase_order_id' => $po->id,
            'stock_item_id' => $this->ids['si-p1'],
            'qty_ordered' => 20,
            'qty_received' => 0,
            'unit_cost' => 145000,
        ]);

        // Campagne d'inventaire
        $inv = InventoryCount::create([
            'ref' => 'INV-20261209-001',
            'warehouse_id' => $this->ids['wh-tg-ag1'],
            'type' => 'tournant',
            'status' => 'en_cours',
            'created_by' => $this->ids['u-mg1'],
            'started_at' => $this->d('2026-12-09T08:00'),
        ]);
        $this->ids['inv1'] = $inv->id;
        InventoryCountLine::create([
            'inventory_count_id' => $inv->id,
            'stock_item_id' => $this->ids['si-p1'],
            'location_id' => null,
            'qty_expected' => 8,
            'qty_counted' => 8,
            'variance' => 0,
        ]);
    }

    private function clients(): void
    {
        // [clé, dossier, nom, téléphone, quartier, pays, agence, agent, compte rattaché, créé le, statut visite,
        //  achats : [clé, article, prix, payé validé, en attente, début]]
        $rows = [
            ['cl1', 'GID-TG-0142', 'Kofi Mensah', '+228 90 12 34 56', 'Bè-Kpota, Lomé', 'TG', 'ag-tg-1', 'a1', true, '2026-10-02', 'visite',
                [['pu1', 'p1', 220000, 175000, 20000, '2026-10-02'], ['pu2', 'p5', 185000, 40000, 0, '2026-11-25']]],
            ['cl2', 'GID-TG-0143', 'Akossiwa Lawson', '+228 91 48 22 10', 'Bè-Hédzé, Lomé', 'TG', 'ag-tg-1', 'a1', false, '2026-10-05', 'a_visiter',
                [['pu3', 'p3', 165000, 102300, 15000, '2026-10-05']]],
            ['cl3', 'GID-TG-0151', 'Kodjo Adjamgbo', '+228 92 33 19 04', 'Nyékonakpoè, Lomé', 'TG', 'ag-tg-1', 'a1', true, '2026-10-19', 'visite',
                [['pu4', 'p4', 550000, 240000, 0, '2026-10-19']]],
            ['cl4', 'GID-TG-0163', 'Sénam Kpogo', '+228 96 60 44 12', 'Bè-Château, Lomé', 'TG', 'ag-tg-1', 'a1', false, '2026-11-03', 'non_visite',
                [['pu5', 'p6', 245000, 150000, 10000, '2026-11-03']]],
            ['cl5', 'GID-TG-0170', 'Yao Akakpo', '+228 90 87 65 43', 'Adakpamé, Lomé', 'TG', 'ag-tg-1', 'a1', true, '2026-11-12', 'a_visiter',
                [['pu6', 'p1', 220000, 175000, 0, '2026-11-12']]],
            ['cl6', 'GID-TG-0178', 'Edem Koffi', '+228 98 71 04 33', 'Tokoin-Hôpital, Lomé', 'TG', 'ag-tg-2', 'a3', false, '2026-11-20', 'non_visite',
                [['pu7', 'p7', 85000, 30000, 30000, '2026-11-20']]],
            ['cl7', 'GID-NE-0088', 'Moussa Abdou', '+227 96 44 18 70', 'Plateau, Niamey', 'NE', 'ag-ne-1', 'a5', true, '2026-09-28', 'visite',
                [['pu8', 'p5', 190000, 130000, 20000, '2026-09-28']]],
            ['cl8', 'GID-NE-0091', 'Aminata Garba', '+227 98 20 55 31', 'Lazaret, Niamey', 'NE', 'ag-ne-1', 'a5', false, '2026-10-11', 'a_visiter',
                [['pu9', 'p2', 255000, 165000, 0, '2026-10-11']]],
            ['cl9', 'GID-ML-0054', 'Aminata Diallo', '+223 76 11 89 04', 'Hamdallaye, Bamako', 'ML', 'ag-ml-2', 'a7', true, '2026-10-01', 'visite',
                [['pu10', 'p1', 230000, 150000, 25000, '2026-10-01']]],
            ['cl10', 'GID-ML-0061', 'Moussa Coulibaly', '+223 66 52 10 38', 'ACI 2000, Bamako', 'ML', 'ag-ml-2', 'a7', false, '2026-10-22', 'non_visite',
                [['pu11', 'p4', 565000, 425000, 0, '2026-10-22']]],
        ];

        foreach ($rows as [$key, $dossier, $name, $phone, $district, $country, $agency, $agent, $linked, $created, $visit, $purchases]) {
            // Un dossier rattaché correspond à un compte dans l'application client.
            $userId = $linked ? $this->user("u-{$key}", $name, $phone, 'client', $country)->id : null;
            $client = Client::create([
                'dossier' => $dossier, 'full_name' => $name, 'phone' => User::normalizePhone($phone), 'district' => $district,
                'country' => $country, 'agency_id' => $this->ids[$agency], 'agent_id' => $this->ids[$agent], 'user_id' => $userId,
                'visit_status' => $visit, 'created_at' => $this->d($created),
            ]);
            $this->ids[$key] = $client->id;
            foreach ($purchases as [$pk, $product, $price, $paid, $pending, $start]) {
                $this->ids[$pk] = $client->purchases()->create([
                    'product_id' => $this->ids[$product], 'price' => $price, 'paid_validated' => $paid, 'pending' => $pending, 'started_at' => $this->d($start),
                ])->id;
            }
        }
    }

    private function operations(): void
    {
        $validators = ['Komlan Agbo' => 'u-cp1', 'Hadiza Moussa' => 'u-cp2', 'Bintou Sangaré' => 'u-cp3'];
        // [reçu, client, achat, agent, agence, pays, montant, mode, saisi, synchronisé, sync, validation, validé par, validé le, motif]
        $rows = [
            ['004582', 'cl1', 'pu1', 'a1', 'ag-tg-1', 'TG', 20000, 'especes', '2026-12-09T14:32', '2026-12-09T14:35', 'synchronise', 'en_attente', null, null, null],
            ['004581', 'cl2', 'pu3', 'a1', 'ag-tg-1', 'TG', 15000, 'mobile_money', '2026-12-09T13:45', null, 'local', 'en_attente', null, null, null],
            ['004580', 'cl3', 'pu4', 'a1', 'ag-tg-1', 'TG', 25000, 'especes', '2026-12-09T11:30', '2026-12-09T11:31', 'synchronise', 'valide', 'Komlan Agbo', '2026-12-09T15:20', null],
            ['004579', 'cl4', 'pu5', 'a1', 'ag-tg-1', 'TG', 10000, 'especes', '2026-12-09T10:15', null, 'local', 'en_attente', null, null, null],
            ['004578', 'cl5', 'pu6', 'a1', 'ag-tg-1', 'TG', 15000, 'especes', '2026-12-09T09:05', '2026-12-09T09:06', 'synchronise', 'rejete', 'Komlan Agbo', '2026-12-09T12:10', 'Reçu illisible'],
            ['004419', 'cl1', 'pu1', 'a1', 'ag-tg-1', 'TG', 25000, 'mobile_money', '2026-12-02T10:12', '2026-12-02T10:13', 'synchronise', 'valide', 'Komlan Agbo', '2026-12-02T16:40', null],
            ['004105', 'cl1', 'pu2', 'a2', 'ag-tg-1', 'TG', 20000, 'especes', '2026-11-21T09:30', '2026-11-21T09:31', 'synchronise', 'valide', 'Komlan Agbo', '2026-11-21T15:00', null],
            ['003988', 'cl1', 'pu1', 'a2', 'ag-tg-1', 'TG', 15000, 'especes', '2026-11-14T11:10', '2026-11-14T11:12', 'synchronise', 'rejete', 'Komlan Agbo', '2026-11-14T17:02', 'Reçu déjà utilisé'],
            ['004583', 'cl6', 'pu7', 'a3', 'ag-tg-2', 'TG', 30000, 'especes', '2026-12-09T14:55', '2026-12-09T15:01', 'synchronise', 'en_attente', null, null, null],
            ['NE-0813', 'cl7', 'pu8', 'a5', 'ag-ne-1', 'NE', 20000, 'especes', '2026-12-09T14:22', '2026-12-09T14:30', 'synchronise', 'en_attente', null, null, null],
            ['NE-0812', 'cl8', 'pu9', 'a5', 'ag-ne-1', 'NE', 45000, 'mobile_money', '2026-12-09T10:02', '2026-12-09T10:05', 'synchronise', 'valide', 'Hadiza Moussa', '2026-12-09T13:10', null],
            ['ML-0511', 'cl9', 'pu10', 'a7', 'ag-ml-2', 'ML', 25000, 'especes', '2026-12-09T14:28', null, 'local', 'en_attente', null, null, null],
            ['ML-0498', 'cl9', 'pu10', 'a7', 'ag-ml-2', 'ML', 25000, 'especes', '2026-12-01T09:40', '2026-12-01T09:42', 'synchronise', 'valide', 'Bintou Sangaré', '2026-12-01T14:00', null],
        ];

        foreach ($rows as [$receipt, $client, $pu, $agent, $agency, $country, $amount, $method, $at, $synced, $sync, $validation, $by, $vat, $reason]) {
            Operation::create([
                'receipt_number' => $receipt, 'client_id' => $this->ids[$client], 'purchase_id' => $this->ids[$pu],
                'agent_id' => $this->ids[$agent], 'agency_id' => $this->ids[$agency], 'country' => $country,
                'amount' => $amount, 'method' => $method, 'captured_at' => $this->d($at),
                'synced_at' => $synced ? $this->d($synced) : null, 'sync' => $sync, 'validation' => $validation,
                'validated_by' => $by ? $this->ids[$validators[$by]] : null, 'validated_at' => $vat ? $this->d($vat) : null,
                'reject_reason' => $reason,
            ]);
        }
    }

    /**
     * 6 mois d'historique par pays (clients des autres agents), pour que les recettes mensuelles,
     * performances et rapprochements reposent sur de vraies opérations en base.
     */
    private function history(): void
    {
        $first = ['Kossi', 'Ama', 'Komla', 'Afi', 'Mawuli', 'Abla', 'Ibrahim', 'Hadiza', 'Issa', 'Fatouma', 'Oumar', 'Mariam', 'Boubacar', 'Awa', 'Seydou', 'Kadiatou'];
        $last = ['Agbeko', 'Dossou', 'Tchala', 'Amegah', 'Abdou', 'Garba', 'Moussa', 'Souley', 'Traoré', 'Keïta', 'Diarra', 'Sidibé', 'Coulibaly', 'Kouyaté'];
        $plan = [
            'TG' => ['n' => 120, 'agents' => ['a2', 'a3', 'a4'], 'dial' => '+228 9', 'districts' => ['Agoè, Lomé', 'Hédzranawoé, Lomé', 'Kara-Centre', 'Bè-Akodessewa, Lomé'], 'receipt' => fn ($i) => sprintf('%06d', 1000 + $i)],
            'NE' => ['n' => 80, 'agents' => ['a5', 'a6'], 'dial' => '+227 9', 'districts' => ['Yantala, Niamey', 'Dar Es Salam, Niamey', 'Zinder-Birni'], 'receipt' => fn ($i) => sprintf('NE-%04d', 100 + $i)],
            'ML' => ['n' => 80, 'agents' => ['a7'], 'dial' => '+223 7', 'districts' => ['Badalabougou, Bamako', 'Kalaban Coura, Bamako', 'Lafiabougou, Bamako'], 'receipt' => fn ($i) => sprintf('ML-%04d', $i + 1)],
        ];
        $products = Product::with('prices')->where('active', true)->get();
        $accountant = ['TG' => $this->ids['u-cp1'], 'NE' => $this->ids['u-cp2'], 'ML' => $this->ids['u-cp3']];
        $today = today();

        foreach ($plan as $country => $cfg) {
            $receipt = 0;
            $agents = User::whereIn('id', array_map(fn ($k) => $this->ids[$k], $cfg['agents']))->get()->values();
            $sellable = $products->filter(fn ($p) => $p->priceIn($country))->values();
            for ($i = 0; $i < $cfg['n']; $i++) {
                $agent = $agents[$i % $agents->count()];
                $product = $sellable[mt_rand(0, $sellable->count() - 1)];
                $price = $product->priceIn($country);
                $start = $today->copy()->subMonths(6)->addDays(mt_rand(0, 40));
                $client = Client::create([
                    'dossier' => sprintf('GID-%s-%04d', $country, 200 + $i),
                    'full_name' => $first[mt_rand(0, count($first) - 1)].' '.$last[mt_rand(0, count($last) - 1)],
                    'phone' => User::normalizePhone($cfg['dial'].sprintf('%07d', 1000000 + $i * 37)),
                    'district' => $cfg['districts'][$i % count($cfg['districts'])],
                    'country' => $country, 'agency_id' => $agent->agency_id, 'agent_id' => $agent->id,
                    'visit_status' => 'visite', 'created_at' => $start,
                ]);
                $purchase = $client->purchases()->create(['product_id' => $product->id, 'price' => $price, 'started_at' => $start]);

                $installment = max(5000, (int) (round($price / 8 / 5000) * 5000));
                $paid = 0;
                $pending = 0;
                for ($at = $start->copy()->addDays(mt_rand(5, 25)); $at->lt($today); $at->addDays(mt_rand(26, 34))) {
                    if ($paid + $pending + $installment > $price) {
                        break;
                    }
                    $captured = $at->copy()->setTime(mt_rand(8, 17), mt_rand(0, 59));
                    $recent = $captured->diffInDays($today) < 3;
                    $status = $recent && mt_rand(1, 100) <= 60 ? 'en_attente' : (mt_rand(1, 100) <= 6 ? 'rejete' : 'valide');
                    Operation::create([
                        'receipt_number' => ($cfg['receipt'])($receipt++), 'client_id' => $client->id, 'purchase_id' => $purchase->id,
                        'agent_id' => $agent->id, 'agency_id' => $agent->agency_id, 'country' => $country,
                        'amount' => $installment, 'method' => mt_rand(1, 100) <= 35 ? 'mobile_money' : 'especes',
                        'captured_at' => $captured, 'synced_at' => $captured->copy()->addMinutes(mt_rand(1, 90)), 'sync' => 'synchronise',
                        'validation' => $status,
                        'validated_by' => $status === 'en_attente' ? null : $accountant[$country],
                        'validated_at' => $status === 'en_attente' ? null : $captured->copy()->addHours(mt_rand(2, 20)),
                        'reject_reason' => $status === 'rejete' ? 'Montant non reçu en caisse' : null,
                    ]);
                    if ($status === 'valide') {
                        $paid += $installment;
                    } elseif ($status === 'en_attente') {
                        $pending += $installment;
                    }
                }
                $purchase->update(['paid_validated' => $paid, 'pending' => $pending]);
            }
        }
    }

    private function visits(): void
    {
        foreach ([
            ['cl1', 'a1', true, null], ['cl2', 'a1', false, null], ['cl3', 'a1', true, null],
            ['cl4', 'a1', false, 'Client absent lors du passage'], ['cl5', 'a1', false, null],
            ['cl6', 'a3', false, 'Boutique fermée pour inventaire'], ['cl10', 'a7', false, null],
        ] as [$client, $agent, $done, $reason]) {
            Visit::create(['client_id' => $this->ids[$client], 'agent_id' => $this->ids[$agent], 'date' => $this->d('2026-12-09'), 'done' => $done, 'reason' => $reason]);
        }
    }

    private function alertsAndAudit(): void
    {
        foreach ([
            ['critique', 'Synchronisation retardée (> 24 h)', 'Agent Komi Tchangai — 2 opérations locales non transmises', 'TG', '2026-12-09T16:00'],
            ['attention', 'Reçu physique déjà utilisé', 'Reçu 003988 saisi deux fois — Agence Lomé-Bè', 'TG', '2026-12-09T14:10'],
            ['attention', 'Écart de caisse', 'Lomé-Bè : 25 000 FCFA déclarés non remis', 'TG', '2026-12-09T18:00'],
            ['attention', '5 clients non visités depuis 10 jours', 'Agence Niamey-Plateau', 'NE', '2026-12-09T08:00'],
            ['info', 'Agent inactif depuis 8 jours', 'Amadou Coulibaly — Bamako-Hamdallaye', 'ML', '2026-12-09T07:30'],
            ['critique', 'Tentatives de connexion échouées', '5 échecs consécutifs — compte bloqué (ML)', 'ML', '2026-12-08T22:14'],
        ] as [$level, $title, $detail, $country, $at]) {
            Alert::create(['level' => $level, 'title' => $title, 'detail' => $detail, 'country' => $country, 'at' => $this->d($at)]);
        }

        foreach ([
            ['2026-12-09T16:40', 'u-ad1', 'Admin central', 'admin', 'Modification tarifaire', 'Kit solaire 300 W (NE) : 185 000 → 190 000', 'NE', '41.203.18.92'],
            ['2026-12-09T15:20', 'u-cp1', 'Komlan Agbo', 'comptable', 'Validation opération', 'Reçu 004580 — 25 000 FCFA', 'TG', '196.170.42.18'],
            ['2026-12-09T15:12', 'u-ad1', 'Admin central', 'admin', 'Désactivation compte', 'Amadou Coulibaly (agent, ML)', 'ML', '41.203.18.92'],
            ['2026-12-09T12:10', 'u-cp1', 'Komlan Agbo', 'comptable', 'Rejet opération', 'Reçu 004578 — motif : montant illisible', 'TG', '196.170.42.18'],
            ['2026-12-09T07:58', 'a1', 'Yao Mensah', 'agent', 'Connexion (OTP SMS)', 'Application agent — Android', 'TG', '102.64.12.7'],
            ['2026-12-08T22:14', null, 'Inconnu', 'agent', 'Échec de connexion ×5', 'Compte +223 66 44 55 66 bloqué', 'ML', '102.67.14.9'],
        ] as [$at, $user, $actor, $role, $action, $target, $country, $ip]) {
            AuditEntry::create([
                'at' => $this->d($at), 'user_id' => $user ? $this->ids[$user] : null, 'actor' => $actor, 'role' => $role,
                'action' => $action, 'target' => $target, 'country' => $country, 'ip' => $ip,
            ]);
        }
    }

    private function notifications(): void
    {
        $kofi = $this->ids['u-cl1'];
        foreach ([
            ['validation', 'Paiement validé', 'Votre versement de 25 000 FCFA (reçu 004419) a été validé.', '2026-12-02T16:40', false],
            ['rappel', 'Prochain versement', 'Échéance conseillée dans 6 jours pour votre réfrigérateur.', '2026-12-09T08:00', false],
            ['recap', 'Récapitulatif du mois dernier', '45 000 FCFA versés le mois dernier. Solde restant : 45 000 FCFA.', '2026-12-01T08:00', true],
            ['catalogue', 'Nouveau produit disponible', 'Le kit solaire 300 W est disponible à Lomé.', '2026-11-28T10:00', true],
        ] as [$kind, $title, $body, $at, $read]) {
            ClientNotification::create([
                'user_id' => $kofi, 'kind' => $kind, 'title' => $title, 'body' => $body,
                'at' => $this->d($at), 'read_at' => $read ? $this->d($at) : null,
            ]);
        }
    }
}
