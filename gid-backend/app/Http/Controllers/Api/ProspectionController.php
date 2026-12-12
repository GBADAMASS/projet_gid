<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\Prospect;
use App\Models\ProspectActivity;
use App\Models\SalesTarget;
use App\Models\User;
use App\Models\Zone;
use App\Models\WorkDay;
use App\Models\FieldCheckIn;
use App\Support\Present;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Module K — Prospection et suivi terrain (écrans superviseur 57 à 63,
 * saisies terrain de l'agent pour les assistants 1 et 6).
 */
class ProspectionController extends Controller
{
    /** Données du module pour le bootstrap frontend. */
    public function show(Request $request): JsonResponse
    {
        $v = Visibility::for($request->user());

        return response()->json([
            'prospects' => $v->prospects()->with('zone:id,name')->orderByDesc('created_at')->get()
                ->map(fn ($p) => [...Present::prospect($p), 'zoneName' => $p->zone?->name]),
            'prospectActivities' => $v->prospectActivities()->orderByDesc('at')->get()
                ->map(fn ($a) => Present::prospectActivity($a)),
            'checkIns' => $v->fieldCheckIns()->orderByDesc('at')->get()
                ->map(fn ($c) => Present::checkIn($c)),
            'workDays' => $v->workDays()->orderByDesc('date')->get()
                ->map(fn ($w) => Present::workDay($w)),
            'zones' => $v->zones()->with('agent:id,full_name')->orderBy('name')->get()
                ->map(fn ($z) => [...Present::zone($z), 'agentName' => $z->agent?->full_name]),
            'salesTargets' => $v->salesTargets()->get()
                ->map(fn ($t) => Present::salesTarget($t)),
        ]);
    }

    /** Création d'un prospect (agent terrain). Le doublon téléphone est refusé. */
    public function storeProspect(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:25'],
            'district' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:80'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'gpsAccuracy' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'source' => ['required', 'in:porte_a_porte,recommandation,marche,evenement,appel'],
            'productInterest' => ['nullable', 'string', 'max:160'],
            'estimatedAmount' => ['nullable', 'integer', 'min:0'],
            'paymentMode' => ['nullable', 'in:comptant,echelonne'],
            'heat' => ['required', 'in:froid,tiede,chaud'],
            'zoneId' => ['nullable', 'integer'],
            'nextAction' => ['nullable', 'string', 'max:200'],
            'nextActionAt' => ['nullable', 'date'],
            'consent' => ['accepted'],
        ]);

        $phone = User::normalizePhone($data['phone']);

        // Doublon : un client existant avec ce numéro dans le même pays.
        $existingClient = \App\Models\Client::where('country', $user->country)->where('phone', $phone)->first();
        abort_if($existingClient, 422, 'Ce numéro correspond déjà à un client : ouvrez son dossier.');
        abort_if(
            Prospect::where('country', $user->country)->where('phone', $phone)->exists(),
            422, 'Ce numéro est déjà enregistré comme prospect.'
        );

        $prospect = DB::transaction(function () use ($data, $user, $phone) {
            $p = Prospect::create([
                'country' => $user->country,
                'agent_id' => $user->id,
                'agency_id' => $user->agency_id,
                'zone_id' => $data['zoneId'] ?? null,
                'full_name' => $data['fullName'],
                'phone' => $phone,
                'district' => $data['district'],
                'city' => $data['city'],
                'latitude' => $data['latitude'] ?? null,
                'longitude' => $data['longitude'] ?? null,
                'gps_accuracy' => $data['gpsAccuracy'] ?? null,
                'source' => $data['source'],
                'product_interest' => $data['productInterest'] ?? null,
                'estimated_amount' => $data['estimatedAmount'] ?? 0,
                'payment_mode' => $data['paymentMode'] ?? null,
                'heat' => $data['heat'],
                'stage' => 'nouveau',
                'next_action' => $data['nextAction'] ?? null,
                'next_action_at' => $data['nextActionAt'] ?? null,
                'consent_at' => now(),
                'created_by' => $user->id,
            ]);

            $this->activity($p, $user, 'creation', 'Fiche créée sur le terrain', 'nouveau');

            return $p;
        });

        return response()->json(['data' => Present::prospect($prospect)], 201);
    }

    /** Réaffectation d'un prospect par le superviseur (motif obligatoire). */
    public function reassign(Request $request, Prospect $prospect): JsonResponse
    {
        $data = $request->validate([
            'agentId' => ['required', 'integer', 'exists:users,id'],
            'reason' => ['required', 'string', 'min:3', 'max:300'],
        ]);

        $agent = User::where('role', 'agent')->findOrFail($data['agentId']);
        Visibility::for($request->user())->assertCountry($agent->country);

        DB::transaction(function () use ($prospect, $agent, $data, $request) {
            $old = $prospect->agent?->full_name;
            $prospect->update(['agent_id' => $agent->id, 'agency_id' => $agent->agency_id]);
            $this->audit($request, "Réaffectation prospect {$prospect->full_name}", "De {$old} vers {$agent->full_name}", $prospect->country, $data['reason']);
            $this->activity($prospect, $request->user(), 'reaffectation',
                "Réaffecté de {$old} à {$agent->full_name} — {$data['reason']}");
        });

        return response()->json(['data' => Present::prospect($prospect->fresh())]);
    }

    /** Changement d'étape / marquage perdu (motif obligatoire si perdu). */
    public function updateStage(Request $request, Prospect $prospect): JsonResponse
    {
        $data = $request->validate([
            'stage' => ['required', 'in:'.implode(',', Prospect::STAGES)],
            'reason' => ['nullable', 'string', 'max:200', 'required_if:stage,perdu'],
            'heat' => ['nullable', 'in:'.implode(',', Prospect::HEATS)],
            'nextAction' => ['nullable', 'string', 'max:200'],
            'nextActionAt' => ['nullable', 'date'],
        ]);

        $prospect->update([
            'stage' => $data['stage'],
            'lost_reason' => $data['stage'] === 'perdu' ? $data['reason'] : null,
            'heat' => $data['heat'] ?? $prospect->heat,
            'next_action' => $data['nextAction'] ?? $prospect->next_action,
            'next_action_at' => $data['nextActionAt'] ?? $prospect->next_action_at,
        ]);
        $this->activity($prospect, $request->user(), $data['stage'] === 'perdu' ? 'perdu' : 'etape',
            $data['reason'] ?? 'Étape → '.$data['stage'], $data['stage']);

        return response()->json(['data' => Present::prospect($prospect->fresh())]);
    }

    /** Pointage de début / fin de tournée (agent). */
    public function workDay(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'action' => ['required', 'in:start,end'],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'selfiePath' => ['nullable', 'string', 'max:255'],
        ]);

        $today = now()->toDateString();
        $day = WorkDay::firstOrNew(['agent_id' => $user->id, 'date' => $today]);
        $day->country = $user->country;

        if ($data['action'] === 'start') {
            $day->started_at = now();
            $day->start_lat = $data['lat'];
            $day->start_lng = $data['lng'];
            $day->start_accuracy = $data['accuracy'] ?? null;
            $day->selfie_path = $data['selfiePath'] ?? null;
        } else {
            abort_unless($day->exists && $day->started_at, 422, 'Aucune tournée démarrée aujourd\'hui.');
            $day->ended_at = now();
        }
        $day->save();

        FieldCheckIn::create([
            'country' => $user->country, 'agent_id' => $user->id,
            'kind' => $data['action'] === 'start' ? 'pointage_debut' : 'pointage_fin',
            'lat' => $data['lat'], 'lng' => $data['lng'], 'accuracy' => $data['accuracy'] ?? null,
            'at' => now(),
        ]);

        return response()->json(['data' => Present::workDay($day)], 201);
    }

    /** Check-in de visite (agent), avec écart GPS calculé si > 200 m. */
    public function checkIn(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'kind' => ['required', 'in:visite_prospect,visite_client'],
            'prospectId' => ['nullable', 'integer', 'required_if:kind,visite_prospect'],
            'clientId' => ['nullable', 'integer', 'required_if:kind,visite_client'],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'note' => ['nullable', 'string', 'max:300'],
        ]);

        $targetLat = $targetLng = null;
        if ($data['kind'] === 'visite_prospect' && ! empty($data['prospectId'])) {
            $p = Prospect::where('agent_id', $user->id)->findOrFail($data['prospectId']);
            [$targetLat, $targetLng] = [$p->latitude, $p->longitude];
        }

        $gap = null;
        if ($targetLat !== null && $targetLng !== null) {
            $gap = (int) round($this->distanceM((float) $data['lat'], (float) $data['lng'], (float) $targetLat, (float) $targetLng));
        }

        $checkIn = FieldCheckIn::create([
            'country' => $user->country, 'agent_id' => $user->id,
            'prospect_id' => $data['prospectId'] ?? null,
            'client_id' => $data['clientId'] ?? null,
            'kind' => $data['kind'],
            'lat' => $data['lat'], 'lng' => $data['lng'],
            'accuracy' => $data['accuracy'] ?? null, 'gap_m' => $gap,
            'note' => $data['note'] ?? null, 'at' => now(),
        ]);

        return response()->json(['data' => Present::checkIn($checkIn)], 201);
    }

    /** Création / modification d'une zone (superviseur). */
    public function storeZone(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'agentId' => ['nullable', 'integer', 'exists:users,id'],
            'color' => ['nullable', 'in:action,primary,success,warning,danger'],
        ]);

        if (! empty($data['agentId'])) {
            $agent = User::where('role', 'agent')->findOrFail($data['agentId']);
            Visibility::for($user)->assertCountry($agent->country);
        }

        $zone = Zone::create([
            'country' => $user->country,
            'name' => $data['name'],
            'agent_id' => $data['agentId'] ?? null,
            'color' => $data['color'] ?? 'action',
        ]);

        return response()->json(['data' => Present::zone($zone)], 201);
    }

    public function updateZone(Request $request, Zone $zone): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'agentId' => ['nullable', 'integer', 'exists:users,id'],
            'coverage' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        if (array_key_exists('agentId', $data) && $data['agentId']) {
            Visibility::for($request->user())->assertCountry(User::findOrFail($data['agentId'])->country);
        }

        $zone->update([
            'name' => $data['name'] ?? $zone->name,
            'agent_id' => $data['agentId'] ?? $zone->agent_id,
            'coverage' => $data['coverage'] ?? $zone->coverage,
        ]);

        return response()->json(['data' => Present::zone($zone->fresh())]);
    }

    /** Définition des objectifs mensuels d'un commercial (superviseur). */
    public function storeTarget(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'agentId' => ['required', 'integer', 'exists:users,id'],
            'period' => ['required', 'regex:/^\d{4}-\d{2}$/'],
            'prospectsTarget' => ['required', 'integer', 'min:0'],
            'conversionsTarget' => ['required', 'integer', 'min:0'],
            'amountTarget' => ['required', 'integer', 'min:0'],
        ]);

        $agent = User::where('role', 'agent')->findOrFail($data['agentId']);
        Visibility::for($user)->assertCountry($agent->country);

        $target = SalesTarget::updateOrCreate(
            ['agent_id' => $agent->id, 'period' => $data['period']],
            [
                'country' => $agent->country,
                'prospects_target' => $data['prospectsTarget'],
                'conversions_target' => $data['conversionsTarget'],
                'amount_target' => $data['amountTarget'],
            ]
        );

        return response()->json(['data' => Present::salesTarget($target)], 201);
    }

    /** Distance haversine en mètres. */
    private function distanceM(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371000;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return $r * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    private function activity(Prospect $p, User $u, string $kind, string $note, ?string $stageTo = null): void
    {
        ProspectActivity::create([
            'country' => $p->country, 'prospect_id' => $p->id, 'user_id' => $u->id,
            'kind' => $kind, 'note' => $note, 'stage_to' => $stageTo, 'at' => now(),
        ]);
    }

    private function audit(Request $request, string $action, string $target, string $country, string $reason): void
    {
        AuditEntry::create([
            'at' => now(), 'user_id' => $request->user()->id,
            'actor' => $request->user()->full_name, 'role' => $request->user()->role,
            'action' => $action, 'target' => $target, 'country' => $country,
            'ip' => $request->ip(),
        ]);
        // Le motif est conservé dans l'activité du prospect (note) et le journal d'audit.
        AuditEntry::create([
            'at' => now(), 'user_id' => $request->user()->id,
            'actor' => $request->user()->full_name, 'role' => $request->user()->role,
            'action' => 'Motif : '.$reason, 'target' => $target, 'country' => $country,
            'ip' => $request->ip(),
        ]);
    }
}
