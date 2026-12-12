<?php

namespace App\Support;

use App\Models\AgentPosition;
use App\Models\Operation;
use App\Models\Prospect;
use App\Models\ProspectEvent;
use App\Models\SalesTarget;
use App\Models\Tournee;
use App\Models\User;
use App\Models\Zone;
use Illuminate\Support\Carbon;

/**
 * Sérialisation des écrans de supervision terrain & pipeline (assistant 2, écrans 57 à 63)
 * au format attendu par gid-frontend/src/types/supervision.ts.
 */
class PresentSupervision
{
    /** Commercial visible par la supervision. */
    public static function agent(User $u): array
    {
        return [
            'id' => (string) $u->id,
            'fullName' => $u->full_name,
            'phone' => Present::phone($u->phone),
            'country' => $u->country,
            'agencyId' => $u->agency_id ? (string) $u->agency_id : '',
            'agencyName' => $u->agency?->name ?? '',
            'active' => (bool) $u->active,
            'lastSeen' => $u->last_seen_at?->toIso8601String() ?? '',
        ];
    }

    /** Prospect au format des écrans 59-60 (étape ↔ stage, score ↔ heat, budget ↔ estimatedAmount). */
    public static function prospect(Prospect $p, ?Zone $zone = null): array
    {
        $pos = is_array($p->position) ? $p->position : [];

        return array_filter([
            'id' => (string) $p->id,
            'fullName' => $p->full_name,
            'phone' => Present::localPhone($p->phone, $p->country),
            'district' => $p->district,
            'city' => '',
            'country' => $p->country,
            'agentId' => (string) $p->commercial_id,
            'agencyId' => $p->commercial?->agency_id ? (string) $p->commercial->agency_id : '',
            'zoneId' => $zone?->id ? (string) $zone->id : null,
            'zoneName' => $zone?->name,
            'latitude' => isset($pos['lat']) ? (float) $pos['lat'] : null,
            'longitude' => isset($pos['lng']) ? (float) $pos['lng'] : null,
            'gpsAccuracy' => isset($pos['accuracy']) ? (float) $pos['accuracy'] : null,
            'source' => $p->source,
            'productInterest' => $p->product_interest,
            'estimatedAmount' => (int) ($p->budget ?? 0),
            'paymentMode' => $p->payment,
            'heat' => $p->score,
            'stage' => $p->etape,
            'lostReason' => $p->lost_reason,
            'nextAction' => $p->next_action_label,
            'nextActionAt' => $p->next_action_at?->format('Y-m-d'),
            'consentAt' => $p->consent_at?->toIso8601String(),
            'createdAt' => $p->created_at->toIso8601String(),
            'lastContactAt' => $p->last_contact_at?->toIso8601String(),
        ], fn ($v) => $v !== null);
    }

    /** Événement de la chronologie prospect → ProspectActivity du front. */
    public static function activity(ProspectEvent $e, ?Prospect $prospect = null): array
    {
        $kind = match ($e->kind) {
            'note' => 'relation',
            default => $e->kind,
        };

        return [
            'id' => (string) $e->id,
            'prospectId' => (string) $e->prospect_id,
            'userId' => (string) ($e->user_id ?? $prospect?->commercial_id ?? ''),
            'kind' => $kind,
            'note' => $e->kind === 'etape'
                ? trim((string) $e->detail) !== '' ? "Étape : {$e->detail}" : $e->label
                : ($e->detail ?? $e->label),
            'stageTo' => $e->kind === 'etape' ? $e->detail : null,
            'at' => $e->at->toIso8601String(),
            'sync' => 'synchronise',
        ];
    }

    /** Tournée du commercial → WorkDay du front (pointage début/fin). */
    public static function workDay(Tournee $t): array
    {
        $pos = is_array($t->position) ? $t->position : [];

        return [
            'id' => (string) $t->id,
            'agentId' => (string) $t->user_id,
            'country' => $t->country,
            'date' => $t->started_at->toDateString(),
            'startedAt' => $t->started_at->toIso8601String(),
            'endedAt' => $t->ended_at?->toIso8601String() ?? null,
            'startLat' => isset($pos['lat']) ? (float) $pos['lat'] : null,
            'startLng' => isset($pos['lng']) ? (float) $pos['lng'] : null,
            'startAccuracy' => isset($pos['accuracy']) ? (float) $pos['accuracy'] : null,
        ];
    }

    /**
     * Check-in géolocalisé (écrans 57-58) :
     * - pointage_debut / pointage_fin : position de la tournée ;
     * - visite_prospect : visite enregistrée sur la fiche prospect, aux coordonnées du prospect.
     * gapM = précision GPS quand elle dépasse 200 m (fix trop imprécis pour la supervision).
     */
    public static function checkIn(string $id, string $agentId, string $kind, Carbon $at, ?float $lat, ?float $lng, ?float $accuracy, ?string $prospectId, ?string $note): ?array
    {
        if ($lat === null || $lng === null) {
            return null;
        }

        return [
            'id' => $id,
            'agentId' => $agentId,
            'prospectId' => $prospectId,
            'clientId' => null,
            'kind' => $kind,
            'lat' => $lat,
            'lng' => $lng,
            'accuracy' => $accuracy,
            'gapM' => $accuracy !== null && $accuracy > 200 ? (int) round($accuracy) : null,
            'note' => $note,
            'at' => $at->toIso8601String(),
            'sync' => 'synchronise',
        ];
    }

    /** Objectif mensuel d'un commercial → SalesTarget du front. */
    public static function target(SalesTarget $t): array
    {
        return [
            'id' => (string) $t->id,
            'agentId' => (string) $t->commercial_id,
            'country' => $t->country,
            'period' => $t->period,
            'prospectsTarget' => $t->prospects_target,
            'conversionsTarget' => $t->conversions_target,
            'amountTarget' => (int) $t->amount_target,
        ];
    }

    /** Zone de prospection → Zone du front ; coverage = % de quartiers couverts par ≥ 1 prospect. */
    public static function zone(Zone $z, ?int $coverage): array
    {
        return [
            'id' => (string) $z->id,
            'name' => $z->name,
            'country' => $z->country,
            'agentId' => $z->commercial_id ? (string) $z->commercial_id : null,
            'agentName' => $z->commercial?->full_name,
            'color' => $z->color,
            'coverage' => $coverage,
            'districts' => $z->districts ?? [],
        ];
    }

    /** Encaissement agent → calcul des KPI « collecté » des écrans 57-58. */
    public static function operation(Operation $o): array
    {
        return [
            'id' => (string) $o->id,
            'agentId' => (string) $o->agent_id,
            'amount' => (int) $o->amount,
            'receiptNumber' => $o->receipt_number,
            'capturedAt' => $o->captured_at?->toIso8601String(),
        ];
    }
}
