<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavAction;
use App\Models\SavTicket;
use App\Support\Present;
use Illuminate\Http\Request;

class SavController extends Controller
{
    private const CATEGORIES = ['ecran', 'batterie', 'audio', 'charge', 'reseau', 'autre'];
    private const PRIORITIES = ['basse', 'normale', 'haute', 'urgente'];
    private const SLA_DAYS = ['basse' => 15, 'normale' => 7, 'haute' => 3, 'urgente' => 1];

    /**
     * Écran 93 — Tableau de bord SAV back-office.
     */
    public function dashboard(Request $request)
    {
        $query = SavTicket::with(['client', 'serialNumber.stockItem', 'assignedTo', 'purchase']);
        $this->scope($query, $request);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $tickets = $query->get();

        $open = $tickets->whereIn('status', ['ouvert', 'diagnostic', 'en_reparation']);

        return response()->json([
            'kpi' => [
                'total' => $tickets->count(),
                'ouvert' => $tickets->where('status', 'ouvert')->count(),
                'diagnostic' => $tickets->where('status', 'diagnostic')->count(),
                'en_reparation' => $tickets->where('status', 'en_reparation')->count(),
                'echange' => $tickets->where('status', 'echange')->count(),
                'clos' => $tickets->where('status', 'clos')->count(),
                'urgent' => $open->where('priority', 'urgente')->count(),
            ],
            'tickets' => $tickets->map(fn ($t) => Present::savTicket($t))->values(),
            'overdue' => $tickets
                ->filter(fn ($t) => in_array($t->status, ['ouvert', 'diagnostic', 'en_reparation'], true)
                    && ($t->sla_deadline ?? $t->opened_at->copy()->addDays(self::SLA_DAYS[$t->priority] ?? 7))->isPast())
                ->map(fn ($t) => Present::savTicket($t))->values(),
        ]);
    }

    /** Liste des tickets SAV (back-office). */
    public function index(Request $request)
    {
        $query = SavTicket::with(['client', 'serialNumber.stockItem', 'assignedTo', 'purchase']);
        $this->scope($query, $request);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('category')) {
            $query->where('category', $request->category);
        }
        if ($request->has('priority')) {
            $query->where('priority', $request->priority);
        }
        if ($request->has('client_id')) {
            $query->where('client_id', $request->client_id);
        }

        $page = $query->orderBy('opened_at', 'desc')->paginate(20);

        return response()->json([
            'tickets' => collect($page->items())->map(fn ($t) => Present::savTicket($t))->values(),
            'pagination' => ['page' => $page->currentPage(), 'total' => $page->total()],
        ]);
    }

    /** Détail d'un ticket avec son historique d'actions. */
    public function show(Request $request, SavTicket $ticket)
    {
        $this->authorizeTicket($request, $ticket);
        $ticket->load(['client', 'serialNumber.stockItem', 'assignedTo', 'purchase', 'actions.user']);

        return response()->json([
            'ticket' => Present::savTicket($ticket),
            'actions' => $ticket->actions->sortBy('created_at')->map(fn ($a) => Present::savAction($a))->values(),
        ]);
    }

    /** Création d'un ticket SAV par le client (écran 91). */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'serial_number_id' => 'required|exists:serial_numbers,id',
            'category' => 'required|in:'.implode(',', self::CATEGORIES),
            'description' => 'required|string|min:10|max:2000',
            'photos' => 'nullable|array',
            'photos.*' => 'string',
            'priority' => 'nullable|in:'.implode(',', self::PRIORITIES),
        ]);

        $user = $request->user();
        $client = $user->clientFile;
        abort_unless($client, 403, 'Aucun dossier client rattaché à ce compte.');

        $serial = \App\Models\SerialNumber::with('stockItem', 'warehouse')->findOrFail($validated['serial_number_id']);
        $serialCountry = $serial->stockItem?->country ?? $serial->warehouse?->country;
        abort_unless($serialCountry === $user->country, 403, 'Ce numéro de série ne fait pas partie de votre pays.');

        $priority = $validated['priority'] ?? 'normale';
        $openedAt = now();

        $ticket = SavTicket::create([
            'country' => $user->country,
            'ref' => 'SAV-'.now()->format('Y').'-'.str_pad((string) (SavTicket::where('country', $user->country)->count() + 1), 4, '0', STR_PAD_LEFT),
            'client_id' => $client->id,
            'serial_number_id' => $serial->id,
            'purchase_id' => $serial->purchase_id,
            'status' => 'ouvert',
            'category' => $validated['category'],
            'priority' => $priority,
            'sla_deadline' => $openedAt->copy()->addDays(self::SLA_DAYS[$priority]),
            'description' => $validated['description'],
            'photos' => $validated['photos'] ?? null,
            'opened_at' => $openedAt,
        ]);

        // Le numéro de série passe en SAV le temps du ticket.
        $serial->update(['status' => 'sav']);

        SavAction::create([
            'ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'action' => 'creation',
            'note' => 'Ticket créé par le client via l\'application',
        ]);

        return response()->json(Present::savTicket($ticket->load('client', 'serialNumber.stockItem')), 201);
    }

    /** Changement de statut avec transitions autorisées (machine à états). */
    public function updateStatus(Request $request, SavTicket $ticket)
    {
        $validated = $request->validate([
            'status' => 'required|in:ouvert,diagnostic,en_reparation,echange,clos',
            'note' => 'nullable|string|max:1000',
            'diagnosis' => 'nullable|string|max:2000',
            'resolution' => 'nullable|string|max:2000',
        ]);

        $this->authorizeTicket($request, $ticket);
        $user = $request->user();
        $newStatus = $validated['status'];

        $validTransitions = [
            'ouvert' => ['diagnostic', 'clos'],
            'diagnostic' => ['en_reparation', 'echange', 'clos'],
            'en_reparation' => ['echange', 'clos'],
            'echange' => ['clos'],
            'clos' => [],
        ];

        abort_unless(in_array($newStatus, $validTransitions[$ticket->status] ?? [], true),
            422, "Transition {$ticket->status} → {$newStatus} non autorisée.");

        $now = now();
        $update = ['status' => $newStatus];

        if ($newStatus === 'diagnostic') {
            $update['diagnosed_at'] = $update['diagnosed_at'] ?? $now;
            if (isset($validated['diagnosis'])) {
                $update['diagnosis'] = $validated['diagnosis'];
            }
        }
        if ($newStatus === 'clos' && isset($validated['resolution'])) {
            $update['resolution'] = $validated['resolution'];
        }
        if ($newStatus === 'clos') {
            $update['closed_at'] = $update['closed_at'] ?? $now;
            // Le numéro de série ressort du SAV une fois le ticket clos.
            $ticket->serialNumber?->update(['status' => 'vendu']);
        }

        $ticket->update($update);

        SavAction::create([
            'ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'action' => match ($newStatus) {
                'diagnostic' => 'diagnostic',
                'en_reparation', 'echange' => 'reparation',
                default => 'message',
            },
            'note' => $validated['note'] ?? "Statut changé vers {$newStatus}",
        ]);

        return response()->json(Present::savTicket(
            $ticket->fresh(['client', 'serialNumber.stockItem', 'assignedTo', 'actions.user'])
        ));
    }

    /** Ajout d'une action au ticket (appel, visite, diagnostic, note interne…). */
    public function addAction(Request $request, SavTicket $ticket)
    {
        $validated = $request->validate([
            'type' => 'required|in:appel,visite,diagnostic,reparation,echange,message,creation',
            'note' => 'required|string|max:2000',
            'attachments' => 'nullable|array',
            'is_internal' => 'nullable|boolean',
        ]);

        $this->authorizeTicket($request, $ticket);
        $action = SavAction::create([
            'ticket_id' => $ticket->id,
            'user_id' => $request->user()->id,
            'action' => $validated['type'],
            'note' => $validated['note'],
            'attachments' => $validated['attachments'] ?? null,
            'is_internal' => $validated['is_internal'] ?? false,
        ]);

        return response()->json(Present::savAction($action->load('user')), 201);
    }

    /** Assignation d'un ticket à un technicien. */
    public function assign(Request $request, SavTicket $ticket)
    {
        $validated = $request->validate([
            'technician_id' => 'required|exists:users,id',
        ]);

        $this->authorizeTicket($request, $ticket);
        abort_unless(in_array($ticket->status, ['ouvert', 'diagnostic'], true),
            422, 'Seuls les tickets ouverts ou en diagnostic peuvent être assignés.');

        $technician = \App\Models\User::findOrFail($validated['technician_id']);
        abort_unless($technician->role === 'admin' || $technician->role === 'superviseur',
            422, 'Le technicien doit être un superviseur ou un administrateur.');
        abort_unless($technician->canConsolidate() || $technician->country === $ticket->country,
            422, 'Le technicien doit appartenir au pays du ticket.');

        $ticket->update(['assigned_to' => $technician->id]);

        SavAction::create([
            'ticket_id' => $ticket->id,
            'user_id' => $request->user()->id,
            'action' => 'message',
            'note' => "Ticket assigné à {$technician->full_name}",
        ]);

        return response()->json(Present::savTicket(
            $ticket->fresh(['client', 'serialNumber.stockItem', 'assignedTo', 'actions.user'])
        ));
    }

    /** Numéros de série du client connecté (pour créer un ticket, écran 91). */
    public function serials(Request $request)
    {
        $client = $request->user()->clientFile;

        $serials = \App\Models\SerialNumber::with('stockItem')
            ->where('client_id', $client?->id ?? 0)
            ->orderBy('value')
            ->get();

        return response()->json($serials->map(fn ($s) => Present::serialNumber($s))->values());
    }

    /** Écran 91 — Suivi SAV côté client : ses propres tickets. */
    public function tracking(Request $request)
    {
        $user = $request->user();
        $client = $user->clientFile;

        $query = SavTicket::where('client_id', $client?->id ?? 0)
            ->with(['serialNumber.stockItem', 'actions.user']);

        if ($request->has('serial_number_id')) {
            $query->where('serial_number_id', $request->serial_number_id);
        }

        $tickets = $query->orderBy('opened_at', 'desc')->get();

        return response()->json([
            'tickets' => $tickets->map(fn ($t) => Present::savTicket($t))->values(),
            'pagination' => ['page' => 1, 'total' => $tickets->count()],
        ]);
    }


    /** Ticket hors périmètre (autre pays, ou ticket d'un autre client) : 404. */
    private function authorizeTicket(Request $request, SavTicket $ticket): void
    {
        $user = $request->user();
        if ($user->role === 'client') {
            abort_unless($user->clientFile && (int) $ticket->client_id === (int) $user->clientFile->id, 404);

            return;
        }
        abort_unless($user->canConsolidate() || $ticket->country === $user->country, 404);
    }

    /** Restreint au pays de l'utilisateur sauf profils consolidés. */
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
