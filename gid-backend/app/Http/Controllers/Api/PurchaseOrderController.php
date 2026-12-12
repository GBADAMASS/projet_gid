<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderLine;
use App\Models\StockItem;
use App\Models\Warehouse;
use App\Support\Present;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Bons de commande fournisseurs (assistant 5 pour la lecture,
 * assistant 6 pour la création / l'envoi depuis le back-office).
 */
class PurchaseOrderController extends Controller
{
    public function index(Request $request)
    {
        $query = PurchaseOrder::with(['warehouse', 'createdBy', 'validatedBy', 'lines.stockItem']);
        $this->scope($query, $request);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('warehouse_id')) {
            $query->where('warehouse_id', $request->warehouse_id);
        }
        if ($request->has('supplier')) {
            $query->where('supplier', 'like', '%'.$request->supplier.'%');
        }

        $orders = $query->orderBy('created_at', 'desc')->paginate(20);

        return response()->json([
            'orders' => collect($orders->items())->map(fn ($o) => Present::purchaseOrder($o))->values(),
            'pagination' => ['page' => $orders->currentPage(), 'total' => $orders->total()],
        ]);
    }

    public function show(Request $request, PurchaseOrder $order)
    {
        $order->load(['warehouse', 'createdBy', 'validatedBy', 'lines.stockItem', 'receptions.lines']);
        $this->assertCountry($request, $order->warehouse?->country);

        return response()->json(Present::purchaseOrder($order));
    }

    /** Créer un bon de commande brouillon. */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'warehouse_id' => 'required|exists:warehouses,id',
            'supplier' => 'required|string|max:200',
            'expected_at' => 'nullable|date',
            'lines' => 'required|array|min:1',
            'lines.*.stock_item_id' => 'required|exists:stock_items,id',
            'lines.*.qty_ordered' => 'required|integer|min:1',
            'lines.*.unit_cost' => 'required|integer|min:0',
        ]);

        $warehouse = Warehouse::findOrFail($validated['warehouse_id']);
        $this->assertCountry($request, $warehouse->country);

        $order = DB::transaction(function () use ($validated, $warehouse, $request) {
            $order = PurchaseOrder::create([
                'ref' => 'BC-'.now()->format('Y').'-'.str_pad((string) (PurchaseOrder::count() + 1), 4, '0', STR_PAD_LEFT),
                'warehouse_id' => $warehouse->id,
                'supplier' => $validated['supplier'],
                'status' => 'brouillon',
                'expected_at' => $validated['expected_at'] ?? null,
                'created_by' => $request->user()->id,
            ]);

            foreach ($validated['lines'] as $line) {
                $item = StockItem::findOrFail($line['stock_item_id']);
                PurchaseOrderLine::create([
                    'purchase_order_id' => $order->id,
                    'stock_item_id' => $item->id,
                    'qty_ordered' => $line['qty_ordered'],
                    'qty_received' => 0,
                    'unit_cost' => $line['unit_cost'],
                ]);
            }

            return $order;
        });

        return response()->json(Present::purchaseOrder($order->load('lines.stockItem')), 201);
    }

    /** Envoyer le bon au fournisseur (brouillon → envoye). */
    public function send(Request $request, PurchaseOrder $order)
    {
        $this->assertCountry($request, $order->warehouse?->country);
        abort_unless($order->status === 'brouillon', 422, 'Seul un brouillon peut être envoyé.');

        $order->update(['status' => 'envoye']);

        return response()->json(Present::purchaseOrder($order->fresh('lines.stockItem')));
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
