<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AgentPosition;
use App\Models\AuditEntry;
use App\Models\Prospect;
use App\Models\ProspectEvent;
use App\Models\SalesTarget;
use App\Models\Tournee;
use App\Models\User;
use App\Models\Zone;
use App\Support\PresentSupervision;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Supervision terrain & pipeline des prospects (assistant 2, écrans 57 à 63).
 * Lit les tables du module prospection (prospects, événements, tournées, positions GPS)
 * et y ajoute zones de prospection et objectifs mensuels.
 */
class SupervisionController extends Controller
{
    private const COLORS = ['action', 'primary', 'success', 'warning', 'danger'];

    /**
     * GET /supervision/dataset — tout ce qu'il faut aux écrans 57 à 63 en un appel :
     * commerciaux, prospects, activités, pointages, check-ins, zones, objectifs, encaissements.
     */
    public function dataset(Request $request): JsonResponse
    {
        $user = $request->user();
        $vis = Visibility::for($user);
        $countries = $vis->countries();

        $agents = $vis->commercials()->with('agency')->orderBy('full_name')->get();
        $agentIds = $agents->pluck('id');

        $zoneQuery = Zone::query()->with('commercial')->orderBy('name');
        if ($countries !== null) {
            $zoneQuery->whereIn('country', $countries);
        }
        $zones = $zoneQuery->get();
        // Une zone par commercial (la première affectée) pour rattacher prospects et agents.
        $zoneByCommercial = $zones->whereNotNull('commercial_id')->unique('commercial_id')->keyBy('commercial_id');

        $prospectQuery = $vis->prospects()->with(['commercial.agency', 'events.user'])->orderByDesc('created_at');
        $prospects = $prospectQuery->get();

        $tournees = Tournee::whereIn('user_id', $agentIds)
            ->when($countries !== null, fn ($q) => $q->whereIn('country', $countries))
            ->orderBy('started_at')->get();

        // Position de fin de tournée : dernier point GPS de la tournée.
        $lastPositions = AgentPosition::whereIn('tournee_id', $tournees->pluck('id'))
            ->selectRaw('tournee_id, lat, lng, accuracy, recorded_at')
            ->orderByDesc('recorded_at')->get()->unique('tournee_id')->keyBy('tournee_id');

        $checkins = [];
        foreach ($tournees as $t) {
            $pos = is_array($t->position) ? $t->position : [];
            $start = PresentSupervision::checkIn("td{$t->id}", (string) $t->user_id, 'pointage_debut', $t->started_at,
                isset($pos['lat']) ? (float) $pos['lat'] : null, isset($pos['lng']) ? (float) $pos['lng'] : null,
                isset($pos['accuracy']) ? (float) $pos['accuracy'] : null, null, 'Pointage de début de tournée');
            if ($start) {
                $checkins[] = $start;
            }
            if ($t->ended_at) {
                $last = $lastPositions->get($t->id);
                $lat = $last?->lat ?? ($pos['lat'] ?? null);
                $lng = $last?->lng ?? ($pos['lng'] ?? null);
                $acc = $last?->accuracy ?? ($pos['accuracy'] ?? null);
                $end = PresentSupervision::checkIn("tf{$t->id}", (string) $t->user_id, 'pointage_fin', $t->ended_at,
                    $lat !== null ? (float) $lat : null, $lng !== null ? (float) $lng : null,
                    $acc !== null ? (float) $acc : null, null, 'Pointage de fin de tournée');
                if ($end) {
                    $checkins[] = $end;
                }
            }
        }
        // Visites prospects : coordonnées de la fiche prospect.
        foreach ($prospects as $p) {
            $pos = is_array($p->position) ? $p->position : [];
            foreach ($p->events->where('kind', 'visite') as $e) {
                $ci = PresentSupervision::checkIn("pe{$e->id}", (string) ($e->user_id ?? $p->commercial_id), 'visite_prospect', $e->at,
                    isset($pos['lat']) ? (float) $pos['lat'] : null, isset($pos['lng']) ? (float) $pos['lng'] : null,
                    isset($pos['accuracy']) ? (float) $pos['accuracy'] : null, (string) $p->id, $e->label);
                if ($ci) {
                    $checkins[] = $ci;
                }
            }
        }

        $targets = SalesTarget::whereIn('commercial_id', $agentIds)->orderBy('period')->get();

        $operations = $vis->operations()
            ->whereNotNull('agent_id')->whereNotNull('captured_at')
            ->orderBy('captured_at')->get(['id', 'agent_id', 'amount', 'receipt_number', 'captured_at']);

        // Couverture d'une zone : % de ses quartiers ayant au moins un prospect.
        // Correspondance souple : « Bè » couvre « Bè, Lomé » et inversement.
        $districtHit = fn (string $a, string $b) => $a === $b || str_contains($a, $b) || str_contains($b, $a);
        $coverageOf = function (Zone $z) use ($prospects, $districtHit): ?int {
            $districts = array_values(array_filter($z->districts ?? []));
            if ($districts === []) {
                return null;
            }
            $covered = $prospects->filter(fn ($p) => collect($districts)->contains(fn ($d) => $districtHit($p->district, $d)))
                ->pluck('district')->unique()->count();

            return (int) round(100 * $covered / count($districts));
        };

        return response()->json(['data' => [
            'agents' => $agents->map(fn (User $u) => PresentSupervision::agent($u))->values(),
            'prospects' => $prospects->map(fn (Prospect $p) => PresentSupervision::prospect(
                $p, $zoneByCommercial->get($p->commercial_id)))->values(),
            'activities' => $prospects->flatMap(fn (Prospect $p) =>
                $p->events->map(fn (ProspectEvent $e) => PresentSupervision::activity($e, $p)))->values(),
            'workDays' => $tournees->map(fn (Tournee $t) => PresentSupervision::workDay($t))->values(),
            'checkins' => collect($checkins)->sortBy('at')->values(),
            'zones' => $zones->map(fn (Zone $z) => PresentSupervision::zone($z, $coverageOf($z)))->values(),
            'targets' => $targets->map(fn (SalesTarget $t) => PresentSupervision::target($t))->values(),
            'operations' => $operations->map(fn ($o) => PresentSupervision::operation($o))->values(),
        ]]);
    }

    /** POST /supervision/prospects/{id}/reassign — réaffectation à motif obligatoire (écran 60). */
    public function reassign(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'commercialId' => ['required', 'integer'],
            'reason' => ['required', 'string', 'max:500'],
        ], [
            'reason.required' => 'Le motif de réaffectation est obligatoire.',
        ]);

        $prospect = Visibility::for($user)->prospects()->findOrFail($id);
        $target = $this->visibleCommercial($user, (int) $data['commercialId']);
        abort_if($target->id === $prospect->commercial_id, 422, 'Ce commercial est déjà affecté au prospect.');
        abort_if($target->country !== $prospect->country, 422, 'La réaffectation ne peut pas changer le pays du prospect.');

        $previous = $prospect->commercial;
        DB::transaction(function () use ($prospect, $target, $user, $data, $previous) {
            $prospect->update(['commercial_id' => $target->id, 'sync' => 'synchronise']);
            $prospect->events()->create([
                'user_id' => $user->id,
                'kind' => 'reaffectation', 'label' => 'Prospect réaffecté',
                'detail' => 'De '.($previous?->full_name ?? '—').' vers '.$target->full_name.' — motif : '.$data['reason'],
                'at' => now(),
            ]);
        });
        AuditEntry::record($user, 'Réaffectation prospect', "{$prospect->full_name} → {$target->full_name} : {$data['reason']}", $prospect->country, $request);

        return response()->json(['data' => ['id' => (string) $prospect->id, 'agentId' => (string) $target->id]], 200);
    }

    /** POST /supervision/targets — crée ou met à jour l'objectif mensuel d'un commercial (écran 61). */
    public function saveTarget(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'commercialId' => ['required', 'integer'],
            'period' => ['required', 'date_format:Y-m'],
            'prospectsTarget' => ['required', 'integer', 'min:0'],
            'conversionsTarget' => ['required', 'integer', 'min:0'],
            'amountTarget' => ['required', 'integer', 'min:0'],
        ]);

        $commercial = $this->visibleCommercial($user, (int) $data['commercialId']);
        $target = SalesTarget::updateOrCreate(
            ['commercial_id' => $commercial->id, 'period' => $data['period']],
            [
                'country' => $commercial->country,
                'prospects_target' => $data['prospectsTarget'],
                'conversions_target' => $data['conversionsTarget'],
                'amount_target' => $data['amountTarget'],
            ],
        );
        AuditEntry::record($user, 'Objectifs commerciaux', "{$commercial->full_name} — {$data['period']}", $commercial->country, $request);

        return response()->json(['data' => PresentSupervision::target($target)], 201);
    }

    /** POST /supervision/zones — création d'une zone de prospection (écran 63). */
    public function storeZone(Request $request): JsonResponse
    {
        $zone = $this->saveZone($request);

        return response()->json(['data' => $this->zonePayload($zone->load('commercial'))], 201);
    }

    /** PATCH /supervision/zones/{id} — renommage, réaffectation, quartiers. */
    public function updateZone(Request $request, string $id): JsonResponse
    {
        $zone = $this->zoneFor($request, $id);
        $zone = $this->saveZone($request, $zone);

        return response()->json(['data' => $this->zonePayload($zone->load('commercial'))]);
    }

    private function saveZone(Request $request, ?Zone $zone = null): Zone
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'size:2'],
            'commercialId' => ['nullable', 'integer'],
            'color' => [Rule::in(self::COLORS)],
            'districts' => ['nullable', 'array', 'max:60'],
            'districts.*' => ['string', 'max:120'],
        ]);

        $country = $data['country'] ?? $user->country;
        Visibility::for($user)->assertCountry($country);

        $zone ??= new Zone();
        $zone->country = $country;
        $zone->name = $data['name'];
        if (array_key_exists('color', $data)) {
            $zone->color = $data['color'];
        }
        if (array_key_exists('districts', $data)) {
            $zone->districts = array_values(array_filter(array_map('trim', $data['districts'] ?? [])));
        }
        $zone->commercial_id = ! empty($data['commercialId'])
            ? $this->visibleCommercial($user, (int) $data['commercialId'])->id
            : null;
        $zone->save();
        AuditEntry::record($user, $zone->wasRecentlyCreated ? 'Création zone' : 'Modification zone', $zone->name, $zone->country, $request);

        return $zone;
    }

    /** Un commercial hors du périmètre est introuvable (404). */
    private function visibleCommercial(User $user, int $id): User
    {
        return Visibility::for($user)->commercials()->findOrFail($id);
    }

    private function zoneFor(Request $request, string $id): Zone
    {
        abort_unless(ctype_digit($id), 404);
        $countries = Visibility::for($request->user())->countries();

        return Zone::whereKey((int) $id)
            ->when($countries !== null, fn ($q) => $q->whereIn('country', $countries))
            ->firstOrFail();
    }

    /** Payload d'une zone avec sa couverture recalculée sur les prospects du périmètre. */
    private function zonePayload(Zone $z): array
    {
        $districts = array_values(array_filter($z->districts ?? []));
        $coverage = null;
        if ($districts !== []) {
            $vis = Visibility::for(request()->user());
            $prospectDistricts = $vis->prospects()->distinct()->pluck('district');
            $covered = collect($districts)->filter(fn ($d) => $prospectDistricts->contains(
                fn ($pd) => $pd === $d || str_contains($pd, $d) || str_contains($d, $pd)
            ))->count();
            $coverage = (int) round(100 * $covered / count($districts));
        }

        return PresentSupervision::zone($z, $coverage);
    }
}
