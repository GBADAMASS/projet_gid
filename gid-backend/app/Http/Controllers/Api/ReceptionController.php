<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderLine;
use App\Models\Reception;
use App\Models\ReceptionLine;
use App\Models\SerialNumber;
use App\Models\StockItem;
use App\Models\StockLevel;
use App\Models\StockMovement;
use App\Support\Present;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Écran 88 — Réception de marchandise (magasinier mobile).
 * Scanne les numéros de série, photographié les avaries, met à jour le stock.
 */
class ReceptionController extends Controller
{
    /** Détail d'une réception avec le bon de commande attendu. */
    public function show(Request $request, Reception $reception)
    {
        $this->authorizeReception($request, $reception);
        $reception->load(['purchaseOrder.lines.stockItem', 'lines.stockItem', 'receivedBy', 'warehouse']);

        return response()->json(Present::reception($reception));
    }

    /** Ouvrir (ou reprendre) la réception d'un bon de commande envoyé. */
    public function start(Request $request, PurchaseOrder $order)
    {
        abort_unless(in_array($order->status, ['envoye', 'recu_partiel'], true),
            422, 'Seul un bon de commande envoyé peut être réceptionné.');

        $this->assertCountry($request, $order->warehouse?->country);

        $reception = Reception::firstOrCreate(
            ['purchase_order_id' => $order->id, 'status' => 'en_cours'],
            [
                'warehouse_id' => $order->warehouse_id,
                'received_by' => $request->user()->id,
                'received_at' => now(),
            ]
        );

        return response()->json(Present::reception(
            $reception->fresh(['purchaseOrder.lines.stockItem', 'lines.stockItem', 'receivedBy', 'warehouse'])
        ), $reception->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * Enregistrer une ligne reçue : quantité, numéros de série, lot/péremption,
     * état de la marchandise (ok / endommagé / rejeté).
     */
    public function recordLine(Request $request, Reception $reception)
    {
        $this->authorizeReception($request, $reception);
        $validated = $request->validate([
            'purchase_order_line_id' => 'required|exists:purchase_order_lines,id',
            'qty_received' => 'required|integer|min:1',
            'serial_numbers' => 'nullable|array',
            'serial_numbers.*' => 'string|max:60',
            'lot_number' => 'nullable|string|max:60',
            'expiry_date' => 'nullable|date',
            'condition' => 'required|in:ok,endommage,rejete',
            'damage_photo' => 'nullable|string',
            'damage_note' => 'nullable|string|max:500',
        ]);

        abort_unless($reception->status === 'en_cours', 422, 'La réception n\'est pas en cours.');

        $orderLine = PurchaseOrderLine::where('purchase_order_id', $reception->purchase_order_id)
            ->with('stockItem')->findOrFail($validated['purchase_order_line_id']);

        $remaining = $orderLine->qty_ordered - $orderLine->qty_received;
        abort_if($validated['qty_received'] > $remaining, 422,
            "Quantité supérieure au restant attendu ({$remaining}).");

        // Cohérence numéros de série ↔ quantité pour les articles sérialisés.
        if ($orderLine->stockItem?->has_serial && ! empty($validated['serial_numbers'])) {
            abort_unless(count($validated['serial_numbers']) === $validated['qty_received'],
                422, 'Le nombre de numéros de série doit correspondre à la quantité reçue.');
        }

        $line = DB::transaction(function () use ($reception, $orderLine, $validated, $request, $remaining) {
            $line = ReceptionLine::create([
                'reception_id' => $reception->id,
                'purchase_order_line_id' => $orderLine->id,
                'stock_item_id' => $orderLine->stock_item_id,
                'item_name' => $orderLine->stockItem?->name ?? '',
                'qty_expected' => $remaining,
                'qty_received' => $validated['qty_received'],
                'serial_numbers' => $validated['serial_numbers'] ?? null,
                'lot_number' => $validated['lot_number'] ?? null,
                'expiry_date' => $validated['expiry_date'] ?? null,
                'condition' => $validated['condition'],
                'damage_photo' => $validated['damage_photo'] ?? null,
                'damage_note' => $validated['damage_note'] ?? null,
            ]);

            $orderLine->increment('qty_received', $validated['qty_received']);

            // Entrée en stock uniquement pour la marchandise saine.
            if ($validated['condition'] === 'ok') {
                $this->applyStockEntry($orderLine, $reception, $validated, $request->user()->id);
            } else {
                StockMovement::create([
                    'stock_item_id' => $orderLine->stock_item_id,
                    'warehouse_id' => $reception->warehouse_id,
                    'kind' => 'reception',
                    'qty' => 0,
                    'user_id' => $request->user()->id,
                    'motive' => "Réception {$reception->purchaseOrder?->ref} — {$validated['qty_received']} × {$orderLine->stockItem?->name} ({$validated['condition']})",
                    'condition' => $this->movementCondition($validated['condition']),
                    'purchase_order_id' => $reception->purchase_order_id,
                    'attachment' => $validated['damage_photo'] ?? null,
                ]);
            }

            // Statut du bon : partiel ou complet.
            $pending = $reception->purchaseOrder->lines()
                ->whereColumn('qty_received', '<', 'qty_ordered')->exists();
            $reception->purchaseOrder->update(['status' => $pending ? 'recu_partiel' : 'recu']);

            return $line;
        });

        return response()->json(Present::receptionLine($line->fresh('stockItem')), 201);
    }

    /** Clôturer la réception : toutes les lignes du bon doivent être traitées. */
    public function complete(Request $request, Reception $reception)
    {
        $this->authorizeReception($request, $reception);
        abort_unless($reception->status === 'en_cours', 422, 'La réception doit être en cours.');

        $pending = $reception->purchaseOrder->lines()
            ->whereColumn('qty_received', '<', 'qty_ordered')->count();

        abort_if($pending > 0, 422, "{$pending} lignes n'ont pas été réceptionnées.");

        $reception->update(['status' => 'valide', 'received_at' => now()]);

        if ($reception->purchaseOrder->status !== 'recu') {
            $reception->purchaseOrder->update(['status' => 'recu']);
        }

        return response()->json(Present::reception(
            $reception->fresh(['purchaseOrder.lines', 'lines.stockItem', 'receivedBy', 'warehouse'])
        ));
    }

    /** Rejeter une réception avec motif (photographie des avaries). */
    public function reject(Request $request, Reception $reception)
    {
        $this->authorizeReception($request, $reception);
        $validated = $request->validate([
            'notes' => 'required|string|max:1000',
            'damage_photos' => 'nullable|array',
        ]);

        abort_unless($reception->status === 'en_cours', 422, 'La réception doit être en cours.');

        $reception->update([
            'status' => 'rejete',
            'notes' => $validated['notes'],
            'damage_photos' => $validated['damage_photos'] ?? null,
        ]);

        return response()->json(Present::reception($reception->fresh(['purchaseOrder', 'lines', 'receivedBy', 'warehouse'])));
    }

    /** Liste des réceptions (périmètre pays via l'entrepôt). */
    public function index(Request $request)
    {
        $query = Reception::with(['purchaseOrder', 'warehouse', 'receivedBy']);
        $this->scope($query, $request);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('warehouse_id')) {
            $query->where('warehouse_id', $request->warehouse_id);
        }

        $receptions = $query->orderBy('created_at', 'desc')->paginate(20);

        return response()->json([
            'receptions' => collect($receptions->items())->map(fn ($r) => Present::reception($r))->values(),
            'pagination' => ['page' => $receptions->currentPage(), 'total' => $receptions->total()],
        ]);
    }

    /** Entrée en stock + mouvement + création des numéros de série. */
    private function applyStockEntry(PurchaseOrderLine $orderLine, Reception $reception, array $validated, int $userId): void
    {
        $qty = $validated['qty_received'];

        $level = StockLevel::firstOrCreate(
            ['stock_item_id' => $orderLine->stock_item_id, 'warehouse_id' => $reception->warehouse_id],
            ['physical' => 0, 'reserved' => 0, 'safety' => $orderLine->stockItem?->safety_stock]
        );
        $level->increment('physical', $qty);

        StockMovement::create([
            'stock_item_id' => $orderLine->stock_item_id,
            'warehouse_id' => $reception->warehouse_id,
            'kind' => 'reception',
            'qty' => $qty,
            'user_id' => $userId,
            'condition' => 'neuf',
            'purchase_order_id' => $reception->purchase_order_id,
            'attachment' => $validated['damage_photo'] ?? null,
        ]);

        // Numéros de série réceptionnés (état : en_stock).
        foreach ($validated['serial_numbers'] ?? [] as $value) {
            SerialNumber::firstOrCreate(
                ['stock_item_id' => $orderLine->stock_item_id, 'warehouse_id' => $reception->warehouse_id, 'value' => $value],
                ['status' => 'en_stock']
            );
        }
    }

    /** État de la marchandise → vocabulaire des mouvements de stock (neuf, bon, usage, rebut). */
    private function movementCondition(string $condition): string
    {
        return match ($condition) {
            'ok' => 'neuf',
            'endommage' => 'usage',
            default => 'rebut',
        };
    }

    /** Réception d'un entrepôt hors du pays de l'utilisateur : 404. */
    private function authorizeReception(Request $request, Reception $reception): void
    {
        $user = $request->user();
        abort_unless($user->canConsolidate() || $reception->warehouse?->country === $user->country, 404);
    }

    private function assertCountry(Request $request, ?string $country): void
    {
        $user = $request->user();
        if (! $user->canConsolidate() && $country !== $user->country) {
            abort(403, 'Ce bon de commande ne fait pas partie de votre périmètre.');
        }
    }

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
