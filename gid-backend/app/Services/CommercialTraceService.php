<?php

namespace App\Services;

use App\Models\AgentPosition;
use App\Models\Prospect;
use App\Models\ProspectEvent;
use App\Models\Tournee;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Traçabilité des commerciaux (module K3) : tout ce qu'un commercial a fait sur le terrain, depuis le début ou sur une
 * période — zones et quartiers travaillés, journées (prospects, échanges, kilomètres, tournée et clôture), sources,
 * et des indicateurs (rang, conversion, couverture GPS, saisies hors tournée, régularité).
 */
class CommercialTraceService
{
    /** Au-delà, un point GPS est trop imprécis pour mesurer une distance (mètres). */
    public const MAX_ACCURACY = 150;

    /** Au-delà, un déplacement entre deux points est un saut GPS, pas un trajet réel (km/h). */
    public const MAX_SPEED_KMH = 130;

    private const EXCHANGES = ['visite', 'appel', 'whatsapp'];

    /** Distance à vol d'oiseau entre deux points GPS, en kilomètres. */
    public static function km(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $rad = M_PI / 180;
        $dLat = ($lat2 - $lat1) * $rad;
        $dLng = ($lng2 - $lng1) * $rad;
        $h = sin($dLat / 2) ** 2 + cos($lat1 * $rad) * cos($lat2 * $rad) * sin($dLng / 2) ** 2;

        return 2 * 6371 * asin(min(1, sqrt($h)));
    }

    /**
     * Kilomètres parcourus, durée et sauts GPS d'une suite de positions (triée par heure de relevé).
     *
     * @param  Collection<int, AgentPosition>  $positions
     */
    public function measure(Collection $positions): array
    {
        $points = $positions->filter(fn ($p) => $p->accuracy === null || $p->accuracy <= self::MAX_ACCURACY)
            ->sortBy('recorded_at')->values();
        $distance = 0.0;
        $jumps = 0;
        for ($i = 1; $i < $points->count(); $i++) {
            [$a, $b] = [$points[$i - 1], $points[$i]];
            $d = self::km($a->lat, $a->lng, $b->lat, $b->lng);
            $hours = max(1, $a->recorded_at->diffInSeconds($b->recorded_at, true)) / 3600;
            if ($d / $hours > self::MAX_SPEED_KMH) {
                $jumps++;

                continue;
            }
            $distance += $d;
        }
        $first = $positions->min('recorded_at');
        $last = $positions->max('recorded_at');

        return [
            'distance_km' => round($distance, 2),
            'duree_min' => $first && $last ? (int) round($first->diffInMinutes($last, true)) : 0,
            'points' => $positions->count(),
            'imprecis' => $positions->count() - $points->count(),
            'sauts' => $jumps,
        ];
    }

    /** Bilan d'une tournée, figé à la clôture (prospects créés, échanges, kilomètres). */
    public function tourneeSummary(Tournee $tournee): array
    {
        $end = $tournee->ended_at ?? now();
        $prospects = Prospect::where('commercial_id', $tournee->user_id)->whereBetween('created_at', [$tournee->started_at, $end])->get();
        $exchanges = ProspectEvent::whereIn('kind', self::EXCHANGES)->whereBetween('at', [$tournee->started_at, $end])
            ->whereHas('prospect', fn ($q) => $q->where('commercial_id', $tournee->user_id))->count();
        $m = $this->measure(AgentPosition::where('user_id', $tournee->user_id)->whereBetween('recorded_at', [$tournee->started_at, $end])->get());

        return [
            'prospects' => $prospects->count(),
            'chauds' => $prospects->where('score', 'chaud')->count(),
            'echanges' => $exchanges,
            'km' => $m['distance_km'],
            'duree_min' => (int) round($tournee->started_at->diffInMinutes($end, true)),
            'points_gps' => $m['points'],
        ];
    }

    /** Historique complet d'un commercial sur une période (bornes incluses ; null = depuis le début / jusqu'à aujourd'hui). */
    public function history(User $agent, ?Carbon $from = null, ?Carbon $to = null): array
    {
        $start = $from?->copy()->startOfDay();
        $end = $to?->copy()->endOfDay();
        $between = function ($q, string $col) use ($start, $end) {
            if ($start) {
                $q->where($col, '>=', $start);
            }
            if ($end) {
                $q->where($col, '<=', $end);
            }

            return $q;
        };

        $prospects = $between(Prospect::where('commercial_id', $agent->id), 'created_at')->orderByDesc('created_at')->get();
        $events = $between(ProspectEvent::query()->whereIn('kind', self::EXCHANGES)
            ->whereHas('prospect', fn ($q) => $q->where('commercial_id', $agent->id)), 'at')->get();
        $tournees = $between(Tournee::where('user_id', $agent->id), 'started_at')->orderBy('started_at')->get();
        $positions = $between(AgentPosition::where('user_id', $agent->id), 'recorded_at')->orderBy('recorded_at')->get();
        // Toutes les tournées de l'agent servent à dire si un prospect a été saisi hors tournée.
        $allTournees = Tournee::where('user_id', $agent->id)->get(['started_at', 'ended_at']);

        $hasGps = fn (Prospect $p) => is_array($p->position) && isset($p->position['lat'], $p->position['lng'])
            && ! ((float) $p->position['lat'] == 0.0 && (float) $p->position['lng'] == 0.0);
        $outside = fn (Prospect $p) => ! $allTournees->contains(fn ($t) => $p->created_at >= $t->started_at
            && ($t->ended_at === null || $p->created_at <= $t->ended_at));

        // Journées
        $days = [];
        $day = function (string $iso) use (&$days): string {
            $days[$iso] ??= ['jour' => $iso, 'prospects' => 0, 'convertis' => 0, 'perdus' => 0, 'echanges' => 0,
                'quartiers' => [], 'debut' => null, 'fin' => null, 'km' => null, 'tournee' => null];

            return $iso;
        };
        $touch = function (array &$d, Carbon $at) {
            $h = $at->format('H:i');
            $d['debut'] = $d['debut'] === null ? $h : min($d['debut'], $h);
            $d['fin'] = $d['fin'] === null ? $h : max($d['fin'], $h);
        };
        foreach ($prospects as $p) {
            $d = &$days[$day($p->created_at->toDateString())];
            $d['prospects']++;
            $d['convertis'] += $p->etape === 'converti';
            $d['perdus'] += $p->etape === 'perdu';
            $d['quartiers'][$p->district] = true;
            $touch($d, $p->created_at);
            unset($d);
        }
        foreach ($events as $e) {
            $d = &$days[$day($e->at->toDateString())];
            $d['echanges']++;
            $touch($d, $e->at);
            unset($d);
        }
        foreach ($tournees as $t) {
            $d = &$days[$day($t->started_at->toDateString())];
            $d['tournee'] = [
                'debut' => $t->started_at->format('H:i'),
                'fin' => $t->ended_at?->format('H:i'),
                'cloturee' => $t->ended_at !== null,
                'commentaire' => $t->comment,
            ];
            unset($d);
        }
        $kmTotal = 0.0;
        $positionDays = $positions->groupBy(fn ($p) => $p->recorded_at->toDateString());
        foreach ($positionDays as $iso => $list) {
            $km = $this->measure($list)['distance_km'];
            $kmTotal += $km;
            $d = &$days[$day($iso)];
            $d['km'] = $km;
            unset($d);
        }

        // Zones (quartiers) travaillées, du premier au dernier jour
        $zones = $prospects->groupBy('district')->map(fn (Collection $list, string $district) => [
            'quartier' => $district,
            'prospects' => $list->count(),
            'convertis' => $list->where('etape', 'converti')->count(),
            'perdus' => $list->where('etape', 'perdu')->count(),
            'jours' => $list->map(fn ($p) => $p->created_at->toDateString())->unique()->count(),
            'premier' => $list->min('created_at')?->toDateString(),
            'dernier' => $list->max('created_at')?->toDateString(),
        ])->sortBy('premier')->values();

        // Rang parmi les commerciaux du même pays (prospects créés sur la même période)
        $ranking = $between(Prospect::query()->where('country', $agent->country), 'created_at')
            ->selectRaw('commercial_id, count(*) as n')->groupBy('commercial_id')->orderByDesc('n')->pluck('n', 'commercial_id');
        $rank = $ranking->keys()->search($agent->id);

        $converted = $prospects->where('etape', 'converti');
        $lost = $prospects->where('etape', 'perdu');
        $active = $prospects->whereNotIn('etape', ['converti', 'perdu']);
        $activeDays = collect($days)->filter(fn ($d) => $d['prospects'] || $d['echanges'])->count();
        $best = collect($days)->filter(fn ($d) => $d['prospects'])->sortByDesc('prospects')->first();
        $activity = $prospects->pluck('created_at')->merge($events->pluck('at'));
        $today = today();

        return [
            'agent' => [
                'id' => (string) $agent->id, 'nom' => $agent->full_name, 'telephone' => $agent->phone, 'pays' => $agent->country,
                'agence' => $agent->agency?->name, 'actif' => (bool) $agent->active,
                'derniere_connexion' => $agent->last_seen_at?->toIso8601String(),
                'compte_cree_le' => $agent->created_at?->toIso8601String(),
            ],
            'periode' => ['du' => $from?->toDateString(), 'au' => $to?->toDateString()],
            'indicateurs' => [
                'prospects' => $prospects->count(),
                'convertis' => $converted->count(),
                'perdus' => $lost->count(),
                'en_cours' => $active->count(),
                'taux_conversion' => $prospects->count() ? round(100 * $converted->count() / $prospects->count(), 1) : 0.0,
                'taux_perte' => $prospects->count() ? round(100 * $lost->count() / $prospects->count(), 1) : 0.0,
                'echanges' => $events->count(),
                'visites' => $events->where('kind', 'visite')->count(),
                'taux_gps' => $prospects->count() ? round(100 * $prospects->filter($hasGps)->count() / $prospects->count(), 1) : 0.0,
                'hors_tournee' => $prospects->filter($outside)->count(),
                'relances_en_retard' => $active->filter(fn ($p) => $p->next_action_at && $p->next_action_at->lt($today))->count(),
                'dormants' => $active->filter(fn ($p) => ! $p->last_contact_at || $p->last_contact_at->lt($today->copy()->subDays(7)))->count(),
                'budget_estime' => (int) $active->sum('budget'),
                'jours' => $activeDays,
                'prospects_par_jour' => $activeDays ? round($prospects->count() / $activeDays, 1) : 0.0,
                'km' => round($kmTotal, 2),
                'km_par_jour' => $positionDays->count() ? round($kmTotal / $positionDays->count(), 2) : 0.0,
                'tournees' => $tournees->count(),
                'tournees_cloturees' => $tournees->whereNotNull('ended_at')->count(),
                'rang' => $rank === false ? null : $rank + 1,
                'classes' => $ranking->count(),
                'meilleur_jour' => $best ? ['jour' => $best['jour'], 'prospects' => $best['prospects']] : null,
                'premiere_activite' => $activity->min()?->toIso8601String(),
                'derniere_activite' => $activity->max()?->toIso8601String(),
            ],
            'zones' => $zones,
            'sources' => $prospects->countBy('source'),
            'jours' => collect($days)->sortKeysDesc()->map(fn ($d) => [...$d, 'quartiers' => array_keys($d['quartiers'])])->values(),
            'prospects' => $prospects->map(fn (Prospect $p) => [
                'id' => (string) $p->id, 'nom' => $p->full_name, 'quartier' => $p->district, 'etape' => $p->etape,
                'score' => $p->score, 'source' => $p->source, 'le' => $p->created_at->toIso8601String(),
                'gps' => $hasGps($p), 'hors_tournee' => $outside($p), 'motif_perte' => $p->lost_reason,
            ])->values(),
        ];
    }

    /** Trace d'une journée : positions, tournées, prospects créés (pour la carte du superviseur). */
    public function trace(User $agent, Carbon $day): array
    {
        $range = [$day->copy()->startOfDay(), $day->copy()->endOfDay()];
        $positions = AgentPosition::where('user_id', $agent->id)->whereBetween('recorded_at', $range)->orderBy('recorded_at')->get();
        $prospects = Prospect::where('commercial_id', $agent->id)->whereBetween('created_at', $range)->orderBy('created_at')->get();
        $tournees = Tournee::where('user_id', $agent->id)->whereBetween('started_at', $range)->orderBy('started_at')->get();

        return [
            'jour' => $day->toDateString(),
            'mesure' => $this->measure($positions),
            'positions' => $positions->map(fn ($p) => ['lat' => $p->lat, 'lng' => $p->lng, 'precision' => $p->accuracy,
                'at' => $p->recorded_at->toIso8601String()])->values(),
            'tournees' => $tournees->map(fn ($t) => [
                'debut' => $t->started_at->toIso8601String(), 'fin' => $t->ended_at?->toIso8601String(),
                'depart' => $t->position, 'commentaire' => $t->comment, 'bilan' => $t->summary,
            ])->values(),
            'prospects' => $prospects->map(fn ($p) => ['id' => (string) $p->id, 'nom' => $p->full_name, 'etape' => $p->etape,
                'position' => $p->position, 'le' => $p->created_at->toIso8601String()])->values(),
        ];
    }
}
