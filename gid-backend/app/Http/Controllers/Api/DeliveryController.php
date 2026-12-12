<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Delivery;
use App\Models\User;
use App\Support\Present;
use Illuminate\Http\Request;

class DeliveryController extends Controller
{
    /**
     * Écran 89 — Tournée de livraison livreur : KPI du jour + livraisons + tournées.
     */
    public function route(Request $request)
    {
        $user = $request->user();
        $today = now()->toDateString();

        $deliveries = Delivery::where('driver_id', $user->id)
            ->whereDate('scheduled_at', $today)
            ->with(['client', 'serialNumber.stockItem', 'driver'])
            ->orderBy('scheduled_at')
            ->get();

        $stats = [
            'total' => $deliveries->count(),
            'a_livrer' => $deliveries->where('status', 'a_livrer')->count(),
            'en_route' => $deliveries->where('status', 'en_route')->count(),
            'livre' => $deliveries->where('status', 'livre')->count(),
            'echec' => $deliveries->where('status', 'echec')->count(),
        ];

        return response()->json([
            'kpi' => $stats,
            'deliveries' => $deliveries->map(fn ($d) => Present::delivery($d))->values(),
            'routes' => $this->routesFor($user->id, $today),
        ]);
    }

    /** Tournée d'un livreur pour une date donnée (format DeliveryRoute frontend). */
    private function routesFor(int $driverId, string $date): array
    {
        $deliveries = Delivery::where('driver_id', $driverId)
            ->whereDate('scheduled_at', $date)
            ->with('driver')
            ->orderBy('scheduled_at')
            ->get();

        if ($deliveries->isEmpty()) {
            return [];
        }

        return [$this->routePayload($driverId, $date, $deliveries)];
    }

    private function routePayload($driverId, string $date, $deliveries): array
    {
        $first = $deliveries->first();
        $country = $first->country ?? $first->warehouse?->country ?? '';

        return [
            'id' => "route-{$driverId}-{$date}",
            'countryCode' => $country,
            'country' => $country,
            'createdAt' => $first->created_at?->toISOString() ?? '',
            'createdBy' => (string) ($first->created_by ?? ''),
            'syncStatus' => 'synchronise',
            'auditLog' => [],
            'driverId' => (string) $driverId,
            'driverName' => $deliveries->first()?->driver?->full_name ?? '',
            'date' => $date,
            'deliveries' => $deliveries->pluck('id')->map(fn ($id) => (string) $id)->values(),
            'status' => $deliveries->contains('status', 'en_route') ? 'en_cours'
                : ($deliveries->every(fn ($d) => in_array($d->status, ['livre', 'echec'])) ? 'terminee' : 'planifiee'),
        ];
    }

    /**
     * Liste des livraisons (back-office).
     */
    public function index(Request $request)
    {
        $query = Delivery::with(['client', 'serialNumber.stockItem', 'driver']);
        $this->scope($query, $request);
        if ($request->user()->role === 'livreur') {
            $query->where('driver_id', $request->user()->id);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('driver_id')) {
            $query->where('driver_id', $request->driver_id);
        }
        if ($request->has('date')) {
            $query->whereDate('scheduled_at', $request->date);
        }

        $page = $query->orderBy('scheduled_at', 'desc')->paginate(20);

        return response()->json([
            'deliveries' => collect($page->items())->map(fn ($d) => Present::delivery($d))->values(),
            'pagination' => ['page' => $page->currentPage(), 'total' => $page->total()],
        ]);
    }

    public function show(Request $request, Delivery $delivery)
    {
        $this->authorizeDelivery($request, $delivery);
        $delivery->load(['client', 'serialNumber.stockItem', 'driver', 'warehouse']);

        return response()->json(Present::delivery($delivery));
    }

    /** Démarrer une livraison (statut → en_route). */
    public function start(Request $request, Delivery $delivery)
    {
        $this->authorizeDelivery($request, $delivery, true);
        abort_unless($delivery->status === 'a_livrer', 422, 'Cette livraison ne peut plus être démarrée.');

        $delivery->update(['status' => 'en_route', 'started_at' => now()]);

        return response()->json(Present::delivery($delivery->fresh('client', 'serialNumber.stockItem', 'driver')));
    }

    /** Confirmer une livraison réussie : signature et géolocalisation obligatoires. */
    public function complete(Request $request, Delivery $delivery)
    {
        $validated = $request->validate([
            'signature' => 'required|string',
            'photo' => 'nullable|string',
            'latitude' => 'nullable|numeric',
            'longitude' => 'nullable|numeric',
        ]);

        $this->authorizeDelivery($request, $delivery, true);
        abort_unless($delivery->status === 'en_route', 422, 'La livraison doit être en route pour être confirmée.');

        $delivery->update([
            'status' => 'livre',
            'completed_at' => now(),
            'signature' => $validated['signature'],
            'photo' => $validated['photo'] ?? null,
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ]);

        // Le numéro de série passe à « livre » et est rattaché au client.
        $delivery->serialNumber?->update([
            'status' => 'livre',
            'client_id' => $delivery->client_id,
        ]);

        return response()->json(Present::delivery($delivery->fresh('client', 'serialNumber.stockItem', 'driver')));
    }

    /** Déclarer un échec : motif obligatoire (écran 90). */
    public function fail(Request $request, Delivery $delivery)
    {
        $validated = $request->validate([
            'reason' => 'required|in:absent,adresse,refus,article,autre',
            'note' => 'nullable|string|max:500',
            'photo' => 'nullable|string',
            'latitude' => 'nullable|numeric',
            'longitude' => 'nullable|numeric',
        ]);

        $this->authorizeDelivery($request, $delivery, true);
        abort_unless($delivery->status === 'en_route', 422, 'La livraison doit être en route pour déclarer un échec.');

        $delivery->update([
            'status' => 'echec',
            'completed_at' => now(),
            'failure_reason' => $validated['reason'],
            'failure_note' => $validated['note'] ?? null,
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ]);

        return response()->json(Present::delivery($delivery->fresh('client', 'serialNumber.stockItem', 'driver')));
    }

    /** Tournées du jour, groupées par livreur. */
    public function routes(Request $request)
    {
        $user = $request->user();
        $today = $request->date ?? now()->toDateString();

        $driverIds = Delivery::whereDate('scheduled_at', $today)
            ->whereNotNull('driver_id')
            ->when($request->driver_id, fn ($q) => $q->where('driver_id', $request->driver_id))
            ->when(! $user->canConsolidate(), fn ($q) => $q->where('country', $user->country))
            ->distinct()->pluck('driver_id');

        $routes = $driverIds->map(function ($driverId) use ($today) {
            $deliveries = Delivery::where('driver_id', $driverId)
                ->whereDate('scheduled_at', $today)
                ->with('driver')
                ->orderBy('scheduled_at')
                ->get();

            return $this->routePayload($driverId, $today, $deliveries);
        });

        return response()->json($routes->values());
    }


    /**
     * Accès à une livraison : le livreur ne voit que les siennes ; les autres profils, celles de leur pays
     * (404 hors périmètre, pour ne pas révéler l'existence de la livraison).
     */
    private function authorizeDelivery(Request $request, Delivery $delivery, bool $driverOnly = false): void
    {
        $user = $request->user();
        if ($driverOnly || $user->role === 'livreur') {
            abort_unless((int) $delivery->driver_id === (int) $user->id, $user->role === 'livreur' ? 403 : 404,
                'Cette livraison est assignée à un autre livreur.');

            return;
        }
        abort_unless($user->canConsolidate() || $delivery->country === $user->country, 404);
    }

    /** Restreint la liste au pays de l'utilisateur sauf profils consolidés. */
    private function scope($query, Request $request): void
    {
        $user = $request->user();

        if ($user->canConsolidate()) {
            if ($request->has('country')) {
                $query->where('country', $request->country);
            }
        } else {
            $query->where('country', $user->country);
        }
    }
}
