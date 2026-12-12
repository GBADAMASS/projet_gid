<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InventoryCount;
use App\Models\InventoryCountLine;
use App\Models\StockLevel;
use App\Models\StockMovement;
use App\Support\Present;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Écran 87 — Comptage d'inventaire mobile (magasinier).
 * Le comptage se fait à l'aveugle : qty_expected n'est exposé qu'après validation.
 */
class InventoryController extends Controller
{
    public function show(Request $request, InventoryCount $inventory)
    {
        $this->authorizeInventory($request, $inventory);
        $inventory->load(['warehouse', 'lines.stockItem', 'lines.location', 'lines.countedBy', 'createdBy', 'validatedBy']);

        $data = Present::inventoryCount($inventory);

        // Comptage à l'aveugle : masquer la quantité attendue tant que la ligne n'est pas comptée.
        if ($inventory->status === 'en_cours') {
            $data['lines'] = collect($data['lines'])->map(function ($line) {
                if ($line['countedQty'] === null) {
                    $line['expectedQty'] = null;
                }
                return $line;
            })->values();
        }

        return response()->json($data);
    }

    /** Démarrer une campagne planifiée. */
    public function start(Request $request, InventoryCount $inventory)
    {
        $this->authorizeInventory($request, $inventory);
        abort_unless(in_array($inventory->status, ['planifie', 'en_cours'], true), 422, 'Cet inventaire ne peut pas être démarré.');

        if ($inventory->status === 'planifie') {
            $inventory->update(['status' => 'en_cours', 'started_at' => now()]);
        }

        return response()->json(Present::inventoryCount($inventory->fresh('warehouse', 'lines.stockItem')));
    }

    /** Enregistrer le comptage d'une ligne (qty_counted + écart + motif éventuel). */
    public function recordCount(Request $request, InventoryCount $inventory)
    {
        $this->authorizeInventory($request, $inventory);
        $validated = $request->validate([
            'line_id' => 'required|exists:inventory_count_lines,id',
            'counted_qty' => 'required|integer|min:0',
            'motive' => 'nullable|string|max:200',
        ]);

        abort_unless($inventory->status === 'en_cours', 422, 'L\'inventaire n\'est pas en cours.');

        $line = InventoryCountLine::where('inventory_count_id', $inventory->id)
            ->with('stockItem')->findOrFail($validated['line_id']);
        abort_if($line->counted_at !== null, 422, 'Cette ligne a déjà été comptée.');

        // Si la quantité attendue est masquée (null), on la fige depuis le niveau de stock.
        if ($line->qty_expected === null) {
            $level = StockLevel::where('stock_item_id', $line->stock_item_id)
                ->where('warehouse_id', $inventory->warehouse_id)->first();
            $line->qty_expected = $level?->physical ?? 0;
        }

        $line->update([
            'qty_counted' => $validated['counted_qty'],
            'variance' => $validated['counted_qty'] - $line->qty_expected,
            'motive' => $validated['motive'] ?? null,
            'counted_by' => $request->user()->id,
            'counted_at' => now(),
        ]);

        return response()->json(Present::inventoryLine($line->fresh('stockItem', 'location', 'countedBy')));
    }

    /** Soumettre l'inventaire à validation (toutes les lignes comptées). */
    public function submit(Request $request, InventoryCount $inventory)
    {
        $this->authorizeInventory($request, $inventory);
        abort_unless($inventory->status === 'en_cours', 422, 'L\'inventaire doit être en cours.');

        $uncounted = $inventory->lines()->whereNull('counted_at')->count();
        abort_if($uncounted > 0, 422, "{$uncounted} articles n'ont pas été comptés.");

        $inventory->update(['status' => 'en_validation']);

        return response()->json(Present::inventoryCount($inventory->fresh('warehouse', 'lines.stockItem')));
    }

    /** Valider : applique les écarts au stock. Réservé supervision/admin. */
    public function validate(Request $request, InventoryCount $inventory)
    {
        $this->authorizeInventory($request, $inventory);
        $user = $request->user();
        abort_unless(in_array($user->role, ['superviseur', 'admin', 'direction'], true), 403, 'Validation réservée à la supervision.');
        abort_unless($inventory->status === 'en_validation', 422, 'L\'inventaire doit être soumis pour validation.');

        DB::transaction(function () use ($inventory, $user) {
            $lines = $inventory->lines()->with('stockItem')->whereNotNull('counted_at')->get();

            foreach ($lines as $line) {
                $diff = $line->variance ?? 0;
                if ($diff === 0) {
                    continue;
                }

                $level = StockLevel::firstOrCreate(
                    ['stock_item_id' => $line->stock_item_id, 'warehouse_id' => $inventory->warehouse_id],
                    ['physical' => 0, 'reserved' => 0, 'safety' => $line->stockItem?->safety_stock]
                );
                $level->increment('physical', $diff);

                StockMovement::create([
                    'stock_item_id' => $line->stock_item_id,
                    'warehouse_id' => $inventory->warehouse_id,
                    'kind' => 'ajustement',
                    'qty' => $diff,
                    'user_id' => $user->id,
                    'motive' => $line->motive ?? "Ajustement inventaire {$inventory->ref} (attendu {$line->qty_expected}, compté {$line->qty_counted})",
                ]);
            }

            $inventory->update([
                'status' => 'valide',
                'validated_by' => $user->id,
                'validated_at' => now(),
                'completed_at' => now(),
            ]);
        });

        return response()->json(Present::inventoryCount($inventory->fresh('warehouse', 'lines.stockItem', 'validatedBy')));
    }

    /** Liste des inventaires (périmètre pays via l'entrepôt). */
    public function index(Request $request)
    {
        $query = InventoryCount::with(['warehouse', 'createdBy', 'validatedBy']);
        $this->scope($query, $request);

        if ($request->has('warehouse_id')) {
            $query->where('warehouse_id', $request->warehouse_id);
        }
        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('type')) {
            $query->where('type', $request->type);
        }

        $inventories = $query->orderBy('started_at', 'desc')->paginate(20);

        return response()->json([
            'inventories' => collect($inventories->items())->map(fn ($i) => Present::inventoryCount($i))->values(),
            'pagination' => ['page' => $inventories->currentPage(), 'total' => $inventories->total()],
        ]);
    }

    /** Inventaire d'un entrepôt hors du pays de l'utilisateur : 404. */
    private function authorizeInventory(Request $request, InventoryCount $inventory): void
    {
        $user = $request->user();
        abort_unless($user->canConsolidate() || $inventory->warehouse?->country === $user->country, 404);
    }

    /** Isolation pays : via l'entrepôt (les tables stock n'ont pas de colonne country). */
    private function scope($query, Request $request): void
    {
        $user = $request->user();
        if ($user->canConsolidate()) {
            if ($request->has('country')) {
                $query->whereHas('warehouse', fn ($q) => $q->where('country', $request->country));
            }
        } else {
            $query->whereHas('warehouse', fn ($q) => $q->where('country', $user->country));
        }
    }
}
