<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AgentPosition;
use App\Models\Prospect;
use App\Models\Tournee;
use App\Models\User;
use App\Services\CommercialTraceService;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * Traçabilité des commerciaux (module K3) :
 * - le commercial envoie sa trace GPS pendant la tournée et consulte son propre historique ;
 * - le superviseur, la direction et l'administration suivent les commerciaux de leur périmètre (pays).
 */
class TracabiliteController extends Controller
{
    public function __construct(private readonly CommercialTraceService $trace) {}

    /** POST /prospection/positions — lot de positions relevées par l'application pendant la tournée. */
    public function storePositions(Request $request): JsonResponse
    {
        $data = $request->validate([
            'points' => ['required', 'array', 'min:1', 'max:200'],
            'points.*.lat' => ['required', 'numeric', 'between:-90,90'],
            'points.*.lng' => ['required', 'numeric', 'between:-180,180'],
            'points.*.accuracy' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'points.*.at' => ['nullable', 'date'],
        ]);
        $user = $request->user();
        $tournee = Tournee::where('user_id', $user->id)->whereNull('ended_at')->latest('started_at')->first();
        // Règle K4 : la position n'est collectée que pendant la tournée pointée, jamais en dehors.
        abort_unless($tournee, 409, 'Aucune tournée en cours : la position n\'est collectée que pendant la tournée.');

        $from = $tournee->started_at->copy()->subMinutes(5);
        $until = now()->addMinutes(5);
        $rows = [];
        foreach ($data['points'] as $pt) {
            $at = isset($pt['at']) ? Carbon::parse($pt['at'])->setTimezone(config('app.timezone')) : now();
            if ($at->lt($from) || $at->gt($until)) {
                continue; // relevé hors de la tournée : ignoré
            }
            $rows[] = [
                'user_id' => $user->id, 'tournee_id' => $tournee->id, 'country' => $user->country,
                'lat' => $pt['lat'], 'lng' => $pt['lng'], 'accuracy' => $pt['accuracy'] ?? null,
                'recorded_at' => $at, 'created_at' => now(), 'updated_at' => now(),
            ];
        }
        if ($rows) {
            AgentPosition::insert($rows);
        }

        return response()->json(['recorded' => count($rows), 'ignored' => count($data['points']) - count($rows)], 201);
    }

    /** GET /prospection/historique — historique du commercial connecté. */
    public function myHistory(Request $request): JsonResponse
    {
        [$from, $to] = $this->period($request);

        return response()->json(['data' => $this->trace->history($request->user()->load('agency'), $from, $to)]);
    }

    /** GET /supervision/commerciaux — commerciaux visibles, avec leur activité et leur état sur le terrain. */
    public function index(Request $request): JsonResponse
    {
        $agents = Visibility::for($request->user())->commercials()->with('agency')->orderBy('full_name')->get();
        $ids = $agents->pluck('id');
        $counts = Prospect::whereIn('commercial_id', $ids)
            ->selectRaw("commercial_id, count(*) as total, sum(case when etape = 'converti' then 1 else 0 end) as convertis, max(created_at) as dernier")
            ->groupBy('commercial_id')->get()->keyBy('commercial_id');
        $open = Tournee::whereIn('user_id', $ids)->whereNull('ended_at')->get()->keyBy('user_id');
        $last = AgentPosition::whereIn('user_id', $ids)->selectRaw('user_id, max(recorded_at) as at')->groupBy('user_id')->pluck('at', 'user_id');

        return response()->json(['data' => $agents->map(fn (User $u) => [
            'id' => (string) $u->id, 'nom' => $u->full_name, 'telephone' => $u->phone, 'pays' => $u->country,
            'agence' => $u->agency?->name, 'actif' => (bool) $u->active,
            'prospects' => (int) ($counts[$u->id]->total ?? 0),
            'convertis' => (int) ($counts[$u->id]->convertis ?? 0),
            'dernier_prospect' => isset($counts[$u->id]) && $counts[$u->id]->dernier ? Carbon::parse($counts[$u->id]->dernier)->toIso8601String() : null,
            'tournee_en_cours' => isset($open[$u->id]) ? ['depuis' => $open[$u->id]->started_at->toIso8601String()] : null,
            'derniere_position' => isset($last[$u->id]) ? Carbon::parse($last[$u->id])->toIso8601String() : null,
            'derniere_connexion' => $u->last_seen_at?->toIso8601String(),
        ])->values()]);
    }

    /** GET /supervision/commerciaux/{id}/historique?du=&au= */
    public function history(Request $request, string $id): JsonResponse
    {
        $agent = $this->visibleAgent($request, $id);
        [$from, $to] = $this->period($request);

        return response()->json(['data' => $this->trace->history($agent, $from, $to)]);
    }

    /** GET /supervision/commerciaux/{id}/trace?jour= — trace GPS et prospects d'une journée. */
    public function dayTrace(Request $request, string $id): JsonResponse
    {
        $agent = $this->visibleAgent($request, $id);
        $data = $request->validate(['jour' => ['nullable', 'date_format:Y-m-d']]);

        return response()->json(['data' => $this->trace->trace($agent, isset($data['jour']) ? Carbon::parse($data['jour']) : today())]);
    }

    /** Un commercial hors du périmètre est introuvable (404, pour ne pas révéler son existence). */
    private function visibleAgent(Request $request, string $id): User
    {
        abort_unless(ctype_digit($id), 404);

        return Visibility::for($request->user())->commercials()->with('agency')->findOrFail((int) $id);
    }

    /** @return array{0: ?Carbon, 1: ?Carbon} */
    private function period(Request $request): array
    {
        $data = $request->validate([
            'du' => ['nullable', 'date_format:Y-m-d'],
            'au' => ['nullable', 'date_format:Y-m-d'],
        ]);
        $from = isset($data['du']) ? Carbon::parse($data['du']) : null;
        $to = isset($data['au']) ? Carbon::parse($data['au']) : null;
        if ($from && $to && $to->lt($from)) {
            throw ValidationException::withMessages(['au' => 'La date de fin précède la date de début.']);
        }

        return [$from, $to];
    }
}
