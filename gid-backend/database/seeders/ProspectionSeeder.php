<?php

namespace Database\Seeders;

use App\Models\Agency;
use App\Models\AgentPosition;
use App\Models\Prospect;
use App\Models\Tournee;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

/**
 * Données de démonstration du module prospection (écrans 50 à 56) :
 * comptes commerciaux et prospects avec leur chronologie.
 *
 * À lancer APRÈS DatabaseSeeder (les agences doivent exister) :
 *   php artisan db:seed --class=ProspectionSeeder
 * Tous les comptes ont le mot de passe « password ».
 * Comptes de démonstration : +228 90 00 66 77 (TG), +227 90 00 66 77 (NE),
 * +223 70 00 66 77 (ML) — à communiquer à l'équipe pour les tests du module.
 */
class ProspectionSeeder extends Seeder
{
    public function run(): void
    {
        // Même decalage que DatabaseSeeder : « la journee de la maquette » tombe aujourd'hui.
        $shift = (int) Carbon::parse('2026-12-09')->diffInDays(today(), false);
        $d = fn (string $s) => Carbon::parse($s)->addDays($shift);

        $commercials = [];
        foreach ([
            ['co-tg', 'Gildas Mensah', '+228 90 00 66 77', 'TG'],
            ['co-ne', 'Fatoumata Keita', '+227 90 00 66 77', 'NE'],
            ['co-ml', 'Mamadou Traoré', '+223 70 00 66 77', 'ML'],
        ] as [$key, $name, $phone, $country]) {
            $agency = Agency::where('country', $country)->orderBy('id')->first();
            $user = User::firstOrCreate(
                ['phone' => User::normalizePhone($phone)],
                [
                    'full_name' => $name, 'password' => Hash::make('password'),
                    'role' => 'commercial', 'country' => $country,
                    'agency_id' => $agency?->id, 'active' => true, 'online' => true,
                    'last_seen_at' => now(),
                ]
            );
            $commercials[$key] = $user->id;
        }

        $dial = ['TG' => '+228', 'NE' => '+227', 'ML' => '+223'];
        // [commercial, nom, tél national (8), quartier, étape, score, source, catégorie, produit,
        //  budget, paiement, prochaine action, date action, dernier contact, créé le, sync, position, motif perdu,
        //  consentement, événements : [kind, label, détail, date]]
        $rows = [
            ['co-tg', 'Kossi Amegbor', '90112233', 'TG', 'Bè, Lomé', 'interesse', 'chaud', 'porte_a_porte',
                'Électroménager', 'Réfrigérateur 300 L', 450000, 'echelonne',
                'Relancer pour fixer le rendez-vous de démonstration', '2026-12-11', '2026-12-10T10:15', '2026-12-02', 'synchronise',
                ['lat' => 6.1248, 'lng' => 1.2281, 'accuracy' => 16, 'label' => 'Bè-Akodessewa, Lomé'], null, '2026-12-02',
                [
                    ['creation', 'Prospect créé', 'Porte-à-porte · quartier Bè', '2026-12-02T09:30'],
                    ['visite', 'Visite du point de vente', 'Étal de décharge, derrière la pharmacie', '2026-12-07T15:00'],
                    ['appel', 'Appel de relance', 'Intéressé par le 300 L, budget 450 000 FCFA en 3 mensualités', '2026-12-09T11:20'],
                    ['whatsapp', 'Envoi du catalogue', 'Photo du réfrigérateur et simulation d\'échéancier', '2026-12-10T10:15'],
                ]],
            ['co-tg', 'Aïssata Traoré', '76123456', 'TG', 'Tokoin, Lomé', 'contacte', 'tiede', 'recommandation',
                'Mobilité', 'Moto à crédit', 650000, 'echelonne',
                'Passer au marché de Tokoin', '2026-12-11', '2026-12-11T08:00', '2026-11-29', 'local',
                ['lat' => 6.1534, 'lng' => 1.2298, 'accuracy' => 25, 'label' => 'Tokoin-Avenue, Lomé'], null, '2026-11-29',
                [
                    ['creation', 'Prospect créé', 'Recommandé par la cliente Kossi Amegbor', '2026-11-29T14:00'],
                    ['appel', 'Premier appel', 'Demande de repasser en fin de matinée', '2026-12-11T08:00'],
                ]],
            ['co-tg', 'Koffi Mensah', '98234567', 'TG', 'Agoè, Lomé', 'nouveau', 'froid', 'marche',
                'Énergie', 'Panneaux solaires 200 W', null, null,
                'Premier contact téléphonique', '2026-12-12', null, '2026-12-09', 'local',
                ['lat' => 6.1089, 'lng' => 1.1965, 'accuracy' => 30, 'label' => 'Marché d\'Agoè, Lomé'], null, null,
                [['creation', 'Prospect créé', 'Relevé au marché d\'Agoè', '2026-12-09T10:00']]],
            ['co-ne', 'Moussa Issoufou', '93111222', 'NE', 'Plateau, Niamey', 'negociation', 'chaud', 'evenement',
                'Électroménager', 'TV 55"', 380000, 'comptant',
                'Envoyer le bon de commande', '2026-12-11', '2026-12-08T16:40', '2026-11-26', 'echec',
                ['lat' => 13.5121, 'lng' => 2.1128, 'accuracy' => 19, 'label' => 'Plateau, Niamey'], null, '2026-11-26',
                [
                    ['creation', 'Prospect créé', 'Salon de l\'équipement ménager, Niamey', '2026-11-26T11:00'],
                    ['visite', 'Visite de la boutique', 'Compare les prix avec la concurrence', '2026-12-05T14:30'],
                    ['appel', 'Négociation du prix', 'Demande une remise de 5 %', '2026-12-08T16:40'],
                ]],
            ['co-ne', 'Fatoumata Diallo', '94777889', 'NE', 'Yantala, Niamey', 'interesse', 'tiede', 'appel',
                'Mobilité', 'Vélo cargo', 120000, null,
                'Confirmer la disponibilité', '2026-12-13', '2026-12-02T09:00', '2026-11-21', 'synchronise',
                ['lat' => 13.5488, 'lng' => 2.0533, 'accuracy' => 35, 'label' => 'Yantala, Niamey'], null, '2026-11-21',
                [
                    ['creation', 'Prospect créé', 'Appel entrant au point de contact', '2026-11-21T15:00'],
                    ['whatsapp', 'Échange WhatsApp', 'Envoi de la fiche produit', '2026-12-02T09:00'],
                ]],
            ['co-ne', 'Oumarou Amadou', '90123456', 'NE', 'Cité des Arts, Niamey', 'contacte', 'froid', 'porte_a_porte',
                'Énergie', 'Lampe solaire rechargeable', null, null,
                'Relancer — injoignable au premier passage', '2026-12-14', '2026-11-27T10:00', '2026-11-27', 'synchronise',
                ['lat' => 13.5002, 'lng' => 2.0899, 'accuracy' => 28, 'label' => 'Cité des Arts, Niamey'], null, '2026-11-27',
                [['creation', 'Prospect créé', 'Porte-à-porte', '2026-11-27T10:00']]],
            ['co-ml', 'Aminata Coulibaly', '76445566', 'ML', 'Hamdallaye, Bamako', 'interesse', 'chaud', 'recommandation',
                'Électroménager', 'Réfrigérateur 250 L', 320000, 'echelonne',
                'Passer commander avec le client parrain', '2026-12-12', '2026-12-09T13:00', '2026-11-30', 'synchronise',
                ['lat' => 12.6388, 'lng' => -7.9984, 'accuracy' => 12, 'label' => 'Hamdallaye ACI 2000, Bamako'], null, '2026-11-30',
                [
                    ['creation', 'Prospect créé', 'Recommandée par un client converti', '2026-11-30T09:00'],
                    ['visite', 'Visite du point de vente', 'Boutique de quartier, produit visible en vitrine', '2026-12-09T13:00'],
                ]],
            ['co-ml', 'Mariam Ba', '66123456', 'ML', 'Badalabougou, Bamako', 'perdu', 'froid', 'marche',
                null, null, null, null,
                null, null, '2026-11-23T11:00', '2026-10-22', 'synchronise',
                ['lat' => 12.6103, 'lng' => -7.9411, 'accuracy' => 40, 'label' => 'Marché de Badalabougou, Bamako'], 'Prix trop élevés', null,
                [
                    ['creation', 'Prospect créé', 'Relevé au marché', '2026-10-22T10:00'],
                    ['appel', 'Marqué perdu', 'Motif : prix trop élevés', '2026-11-23T11:00'],
                ]],
        ];

        foreach ($rows as [$co, $name, $local, $country, $district, $etape, $score, $source, $cat, $product, $budget, $payment,
            $nextLabel, $nextAt, $lastContact, $created, $sync, $position, $lostReason, $consent, $events]) {
            // Heure réelle de création = celle de l'événement « Prospect créé » (traçabilité : dans ou hors tournée)
            $created = collect($events)->firstWhere(0, 'creation')[3] ?? $created;
            $prospect = Prospect::firstOrCreate(
                ['country' => $country, 'phone' => User::normalizePhone($dial[$country].$local)],
                [
                    'commercial_id' => $commercials[$co], 'full_name' => $name, 'district' => $district,
                    'etape' => $etape, 'score' => $score, 'source' => $source,
                    'category' => $cat, 'product_interest' => $product, 'budget' => $budget, 'payment' => $payment,
                    'next_action_label' => $nextLabel, 'next_action_at' => $nextAt ? $d($nextAt) : null,
                    'last_contact_at' => $lastContact ? $d($lastContact) : null, 'lost_reason' => $lostReason,
                    'consent_at' => $consent ? $d($consent) : null, 'position' => $position, 'sync' => $sync,
                    'created_at' => $d($created), 'updated_at' => $d($created),
                ]
            );
            if ($prospect->wasRecentlyCreated) {
                foreach ($events as [$kind, $label, $detail, $at]) {
                    $prospect->events()->create(['kind' => $kind, 'label' => $label, 'detail' => $detail, 'at' => $d($at)]);
                }
            }
        }

        // Tournée du jour pour le commercial togolais (écran 50 : « Tournée en cours »).
        Tournee::firstOrCreate(
            ['user_id' => $commercials['co-tg'], 'ended_at' => null],
            [
                'country' => 'TG', 'started_at' => today()->setTime(8, 0),
                'position' => ['lat' => 6.14, 'lng' => 1.21, 'accuracy' => 18, 'label' => 'Départ : agence Lomé-Bè'],
            ]
        );

        $this->traces($commercials, $d);
    }

    /**
     * Traçabilité (K3) : tournées passées clôturées avec commentaire, et trace GPS relevée toutes les 10 minutes
     * le long d'un itinéraire. Le prospect du 29/11 (TG) reste volontairement saisi hors tournée.
     */
    private function traces(array $commercials, \Closure $d): void
    {
        if (AgentPosition::exists()) {
            return;
        }
        $service = app(\App\Services\CommercialTraceService::class);
        $tours = [
            // [commercial, pays, début, fin, commentaire, itinéraire [lat, lng]] — dates de la maquette (décalées sur aujourd'hui)
            ['co-tg', 'TG', '2026-12-02T08:30', '2026-12-02T13:10', 'Bonne matinée à Bè : 1 prospect chaud, marché très fréquenté.',
                [[6.1400, 1.2100], [6.1320, 1.2190], [6.1248, 1.2281], [6.1210, 1.2350], [6.1300, 1.2250]]],
            ['co-tg', 'TG', '2026-12-06T08:15', '2026-12-06T11:40', "Porte-à-porte à Tokoin : beaucoup d'absents, à refaire un samedi.",
                [[6.1400, 1.2100], [6.1480, 1.2200], [6.1534, 1.2298], [6.1500, 1.2350]]],
            ['co-tg', 'TG', '2026-12-07T14:00', '2026-12-07T17:30', 'Démonstration chez Kossi Amegbor à Bè, très intéressé.',
                [[6.1400, 1.2100], [6.1350, 1.2200], [6.1248, 1.2281]]],
            ['co-ne', 'NE', '2026-12-05T13:30', '2026-12-05T17:00', 'Visite au Plateau : le client compare avec la concurrence.',
                [[13.5116, 2.1254], [13.5121, 2.1128], [13.5050, 2.1000], [13.5002, 2.0899]]],
        ];
        foreach ($tours as [$co, $country, $start, $end, $comment, $route]) {
            $startAt = $d($start);
            $endAt = $d($end);
            if ($startAt->isFuture()) {
                continue;
            }
            $tournee = Tournee::create([
                'user_id' => $commercials[$co], 'country' => $country, 'started_at' => $startAt,
                'position' => ['lat' => $route[0][0], 'lng' => $route[0][1], 'accuracy' => 15, 'label' => 'Départ de tournée'],
            ]);
            $this->walk($tournee, $route, $startAt, $endAt);
            $tournee->ended_at = $endAt;
            $tournee->update(['ended_at' => $endAt, 'comment' => $comment, 'summary' => $service->tourneeSummary($tournee)]);
        }

        // Tournée en cours (TG) : trace depuis 8 h jusqu'à maintenant (au plus 12 h)
        $open = Tournee::where('user_id', $commercials['co-tg'])->whereNull('ended_at')->first();
        if ($open && $open->started_at->isPast()) {
            $until = now()->min(today()->setTime(12, 0));
            if ($until->gt($open->started_at)) {
                $this->walk($open, [[6.1400, 1.2100], [6.1450, 1.2180], [6.1534, 1.2298]], $open->started_at, $until);
            }
        }
    }

    /** Points GPS toutes les 10 minutes, interpolés le long de l'itinéraire. */
    private function walk(Tournee $tournee, array $route, Carbon $from, Carbon $to): void
    {
        $steps = max(1, intdiv((int) $from->diffInMinutes($to, true), 10));
        $segments = count($route) - 1;
        $rows = [];
        for ($i = 0; $i <= $steps; $i++) {
            $t = $segments > 0 ? $i / $steps * $segments : 0;
            $k = min((int) floor($t), max(0, $segments - 1));
            $f = $segments > 0 ? $t - $k : 0;
            [$a, $b] = [$route[$k], $route[min($k + 1, $segments)]];
            $rows[] = [
                'user_id' => $tournee->user_id, 'tournee_id' => $tournee->id, 'country' => $tournee->country,
                'lat' => round($a[0] + ($b[0] - $a[0]) * $f, 7), 'lng' => round($a[1] + ($b[1] - $a[1]) * $f, 7),
                'accuracy' => 10 + ($i * 7) % 25, 'recorded_at' => $from->copy()->addMinutes($i * 10),
                'created_at' => now(), 'updated_at' => now(),
            ];
        }
        AgentPosition::insert($rows);
    }
}
