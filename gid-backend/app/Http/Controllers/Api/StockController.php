<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InventoryCount;
use App\Models\Location;
use App\Models\PurchaseOrder;
use App\Models\Reservation;
use App\Models\SerialNumber;
use App\Models\StockItem;
use App\Models\StockLevel;
use App\Models\StockMovement;
use App\Models\StockTransfer;
use App\Models\Warehouse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockController extends Controller
{
    /**
     * Pays consulté (section A : isolation stricte par pays).
     * Seules la direction et l'administration centrale peuvent choisir un autre pays ou la vue consolidée (ALL) ;
     * les autres profils sont toujours ramenés à leur propre pays, quel que soit le paramètre « scope ».
     */
    private function scope(Request $request): string
    {
        $user = $request->user();
        if (in_array($user->role, ['direction', 'admin'], true)) {
            $scope = strtoupper((string) $request->query('scope', $user->country));

            return in_array($scope, ['TG', 'NE', 'ML', 'ALL'], true) ? $scope : $user->country;
        }

        return $user->country;
    }

    /** Refuse l'accès à un entrepôt hors du périmètre de l'utilisateur (404 pour ne pas révéler son existence). */
    private function ensureWarehouseVisible(Request $request, Warehouse $warehouse): void
    {
        $scope = $this->scope($request);
        abort_if($scope !== 'ALL' && $warehouse->country !== $scope && !in_array($request->user()->role, ['direction', 'admin'], true), 404);
    }
    /** Écran 79 — Tableau de bord stock. */
    public function dashboard(Request $request)
    {
        $scope = $this->scope($request); // TG, NE, ML, ou ALL pour direction/admin
        $warehouseId = $request->query('warehouse_id');

        $query = Warehouse::query();
        if ($scope !== 'ALL') {
            $query->where('country', $scope);
        }
        if ($warehouseId) {
            $query->where('id', $warehouseId);
        }
        $warehouses = $query->get();
        $warehouseIds = $warehouses->pluck('id');

        // KPI
        $stockValue = StockLevel::whereIn('warehouse_id', $warehouseIds)
            ->get()
            ->sum(fn($l) => $l->physical * $l->stockItem->cost_price);

        $ruptures = StockLevel::whereIn('warehouse_id', $warehouseIds)
            ->whereColumn('physical', '<=', 'reserved')
            ->get();

        $sousSeuil = StockLevel::whereIn('warehouse_id', $warehouseIds)
            ->whereColumn('physical', '>', DB::raw('reserved'))
            ->whereColumn('physical', '<=', DB::raw('stock_items.threshold + reserved'))
            ->join('stock_items', 'stock_levels.stock_item_id', '=', 'stock_items.id')
            ->get();

        $transit = StockTransfer::where('status', 'en_transit')
            ->where(fn ($q) => $q->whereIn('from_warehouse_id', $warehouseIds)
                ->orWhereIn('to_warehouse_id', $warehouseIds))
            ->get();

        $reservations = Reservation::active()
            ->whereIn('warehouse_id', $warehouseIds)
            ->with(['stockItem', 'client', 'warehouse'])
            ->get();

        return response()->json([
            'warehouses' => $warehouses,
            'kpi' => [
                'stock_value' => $stockValue,
                'ruptures' => $ruptures->count(),
                'sous_seuil' => $sousSeuil->count(),
                'transfers_in_transit' => $transit->count(),
                'reservations_pending' => $reservations->sum('qty'),
            ],
            'to_treat' => [
                'expired_reservations' => Reservation::expired()->whereIn('warehouse_id', $warehouseIds)->get(),
                'expiring_reservations' => Reservation::active()
                    ->whereIn('warehouse_id', $warehouseIds)
                    ->where('expires_at', '<=', now()->addDays(7))
                    ->get(),
                'transfers' => $transit,
                'inventories' => InventoryCount::whereIn('warehouse_id', $warehouseIds)->where('status', 'en_cours')->get(),
            ],
            'movements' => StockMovement::whereIn('warehouse_id', $warehouseIds)
                ->with(['stockItem', 'warehouse', 'user'])
                ->orderByDesc('created_at')
                ->limit(50)
                ->get(),
        ]);
    }

    /** Écran 80 — Articles en stock. */
    public function items(Request $request)
    {
        $scope = $this->scope($request);
        $warehouseId = $request->query('warehouse_id');
        $state = $request->query('state', 'tous'); // tous, rupture, seuil, ok
        $q = $request->query('q');

        $query = StockItem::query();
        if ($scope !== 'ALL') {
            $query->where('country', $scope);
        }
        if ($q) {
            $query->where(function ($query) use ($q) {
                $query->where('name', 'like', "%{$q}%")
                    ->orWhere('sku', 'like', "%{$q}%")
                    ->orWhere('barcode', 'like', "%{$q}%");
            });
        }

        $items = $query->with(['category', 'levels'])->get();

        // Filtrage par état
        $filtered = $items->filter(function ($item) use ($warehouseId, $state) {
            $level = $warehouseId ? $item->levels->firstWhere('warehouse_id', $warehouseId) : $item->levels->first();
            if (!$level) return $state === 'rupture';

            $available = $level->available;
            if ($state === 'rupture') return $available <= 0;
            if ($state === 'seuil') return $available > 0 && $available <= $item->threshold;
            if ($state === 'ok') return $available > $item->threshold;
            return true;
        });

        return response()->json($filtered->values());
    }

    /** Écran 81 — Fiche article stock. */
    public function itemDetail(Request $request, string $id)
    {
        $warehouseId = $request->query('warehouse_id');

        $item = StockItem::with(['category', 'levels.warehouse', 'serialNumbers.client', 'lots', 'movements.warehouse', 'reservations.client.warehouse'])
            ->findOrFail($id);
        $scope = $this->scope($request);
        abort_if($scope !== 'ALL' && $item->country !== $scope, 404);

        $serials = $item->serialNumbers;
        if ($warehouseId) {
            $serials = $serials->where('warehouse_id', $warehouseId);
        }

        $movements = $item->movements;
        if ($warehouseId) {
            $movements = $movements->where('warehouse_id', $warehouseId);
        }

        $reservations = $item->reservations;
        if ($warehouseId) {
            $reservations = $reservations->where('warehouse_id', $warehouseId);
        }

        return response()->json([
            'item' => $item,
            'levels' => $item->levels->filter(fn($l) => !$warehouseId || (int) $l->warehouse_id === (int) $warehouseId)->values(),
            'serials' => $serials,
            'lots' => $item->lots()->fefo()->get(),
            'movements' => $movements->take(20),
            'reservations' => $reservations,
            'locations' => Location::whereIn('warehouse_id', $item->levels->pluck('warehouse_id'))->get(),
        ]);
    }

    /** Écran 82 — Entrepôts & emplacements. */
    public function warehouses(Request $request)
    {
        $scope = $this->scope($request);

        $query = Warehouse::query();
        if ($scope !== 'ALL') {
            $query->where('country', $scope);
        }

        $warehouses = $query->with(['agency', 'locations', 'stockLevels.stockItem'])->get();

        return response()->json($warehouses->map(function ($w) {
            $units = $w->stockLevels->sum('physical');
            $capacity = $w->capacity ?? 0;
            $occupancy = $capacity > 0 ? ($units / $capacity) * 100 : 0;

            return [
                'id' => $w->id,
                'name' => $w->name,
                'kind' => $w->kind,
                'country' => $w->country,
                'address' => $w->address,
                'capacity' => $capacity,
                'units' => $units,
                'occupancy' => round($occupancy, 1),
                'is_mobile' => $w->is_mobile,
                'agency' => $w->agency,
                'locations' => $w->locations,
                'stock_value' => $w->stockLevels->sum(fn($l) => $l->physical * $l->stockItem->cost_price),
            ];
        }));
    }

    /** Écran 83 — Journal des mouvements. */
    public function movements(Request $request)
    {
        $scope = $this->scope($request);
        $warehouseId = $request->query('warehouse_id');
        $type = $request->query('type');
        $itemId = $request->query('item_id');
        $period = $request->query('period', '30'); // jours

        $query = StockMovement::with(['stockItem', 'warehouse', 'user']);

        if ($scope !== 'ALL') {
            $query->whereHas('warehouse', fn($q) => $q->where('country', $scope));
        }
        if ($warehouseId) {
            $query->where('warehouse_id', $warehouseId);
        }
        if ($type) {
            $query->where('kind', $type);
        }
        if ($itemId) {
            $query->where('stock_item_id', $itemId);
        }
        if ($period) {
            $query->where('created_at', '>=', now()->subDays((int)$period));
        }

        return response()->json($query->orderByDesc('created_at')->paginate(50));
    }

    /** Écran 84 — Transferts inter-entrepôts. */
    public function transfers(Request $request)
    {
        $scope = $this->scope($request);

        $query = StockTransfer::with(['fromWarehouse', 'toWarehouse', 'requestedBy', 'receivedBy', 'lines.stockItem']);

        if ($scope !== 'ALL') {
            $query->where(function ($q) use ($scope) {
                $q->whereHas('fromWarehouse', fn($w) => $w->where('country', $scope))
                    ->orWhereHas('toWarehouse', fn($w) => $w->where('country', $scope));
            });
        }

        return response()->json($query->orderByDesc('requested_at')->paginate(50));
    }

    /** Créer un transfert. */
    public function createTransfer(Request $request)
    {
        $validated = $request->validate([
            'from_warehouse_id' => 'required|exists:warehouses,id',
            'to_warehouse_id' => 'required|exists:warehouses,id|different:from_warehouse_id',
            'lines' => 'required|array',
            'lines.*.stock_item_id' => 'required|exists:stock_items,id',
            'lines.*.qty' => 'required|integer|min:1',
        ]);

        $from = Warehouse::findOrFail($validated['from_warehouse_id']);
        $to = Warehouse::findOrFail($validated['to_warehouse_id']);
        $this->ensureWarehouseVisible($request, $from);
        $this->ensureWarehouseVisible($request, $to);

        // Vérifier isolation par pays (section A)
        if ($from->country !== $to->country) {
            return response()->json(['error' => 'Transfert entre pays interdit sans validation de la direction'], 403);
        }

        return DB::transaction(function () use ($validated, $request) {
            $transfer = StockTransfer::create([
                'ref' => 'TRF-' . date('Ymd-His'),
                'from_warehouse_id' => $validated['from_warehouse_id'],
                'to_warehouse_id' => $validated['to_warehouse_id'],
                'status' => 'demande',
                'requested_by' => $request->user()->id,
                'requested_at' => now(),
            ]);

            foreach ($validated['lines'] as $line) {
                $transfer->lines()->create([
                    'stock_item_id' => $line['stock_item_id'],
                    'qty_requested' => $line['qty'],
                ]);
            }

            return response()->json($transfer->load('lines.stockItem'));
        });
    }

    /** Écran 85 — Bons de commande fournisseur. */
    public function purchaseOrders(Request $request)
    {
        $scope = $this->scope($request);
        $warehouseId = $request->query('warehouse_id');
        $status = $request->query('status');

        $query = PurchaseOrder::with(['warehouse', 'createdBy', 'validatedBy', 'lines.stockItem']);

        if ($scope !== 'ALL') {
            $query->whereHas('warehouse', fn($q) => $q->where('country', $scope));
        }
        if ($warehouseId) {
            $query->where('warehouse_id', $warehouseId);
        }
        if ($status) {
            $query->where('status', $status);
        }

        return response()->json($query->orderByDesc('created_at')->paginate(50));
    }

    /** Écran 86 — Inventaires. */
    public function inventories(Request $request)
    {
        $scope = $this->scope($request);
        $warehouseId = $request->query('warehouse_id');

        $query = InventoryCount::with(['warehouse', 'createdBy', 'validatedBy', 'lines.stockItem']);

        if ($scope !== 'ALL') {
            $query->whereHas('warehouse', fn($q) => $q->where('country', $scope));
        }
        if ($warehouseId) {
            $query->where('warehouse_id', $warehouseId);
        }

        return response()->json($query->orderByDesc('started_at')->paginate(50));
    }

    /** Créer une campagne d'inventaire. */
    public function createInventory(Request $request)
    {
        $validated = $request->validate([
            'warehouse_id' => 'required|exists:warehouses,id',
            'type' => 'required|in:complet,tournant',
        ]);
        $this->ensureWarehouseVisible($request, Warehouse::findOrFail($validated['warehouse_id']));

        $inventory = InventoryCount::create([
            'ref' => 'INV-' . date('Ymd-His'),
            'warehouse_id' => $validated['warehouse_id'],
            'type' => $validated['type'],
            'status' => 'en_cours',
            'created_by' => $request->user()->id,
            'started_at' => now(),
        ]);

        return response()->json($inventory);
    }
}
