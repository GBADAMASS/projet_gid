<?php

namespace Tests\Feature;

use App\Models\AgentPosition;
use App\Models\Prospect;
use App\Models\Tournee;
use App\Models\User;
use App\Services\CommercialTraceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Traçabilité des commerciaux (K3) : trace GPS pendant la tournée, clôture commentée, historique, supervision. */
class TracabiliteTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function commercial(string $country = 'TG', string $phone = '+22890006677'): User
    {
        return User::create([
            'full_name' => "Commercial {$country}", 'phone' => $phone, 'password' => 'password',
            'role' => 'commercial', 'country' => $country, 'active' => true,
            'agency_id' => \App\Models\Agency::where('country', $country)->value('id'),
        ]);
    }

    private function as(User|string $user): User
    {
        $user = is_string($user) ? User::where('phone', $user)->firstOrFail() : $user;
        Sanctum::actingAs($user);

        return $user;
    }

    private function prospect(User $co, string $phone, string $at, array $over = []): Prospect
    {
        return Prospect::forceCreate([
            'commercial_id' => $co->id, 'country' => $co->country, 'full_name' => 'Prospect '.$phone, 'phone' => $phone,
            'district' => 'Bè, Lomé', 'source' => 'porte_a_porte', 'position' => ['lat' => 6.12, 'lng' => 1.22, 'accuracy' => 15],
            'created_at' => Carbon::parse($at), 'updated_at' => Carbon::parse($at), ...$over,
        ]);
    }

    public function test_positions_are_only_collected_during_an_open_tournee(): void
    {
        Carbon::setTestNow('2026-12-12 10:00:00');
        $this->as($this->commercial());
        $point = ['lat' => 6.13, 'lng' => 1.22, 'accuracy' => 12, 'at' => '2026-12-12T09:58:00'];

        $this->postJson('/api/prospection/positions', ['points' => [$point]])->assertStatus(409);

        $this->postJson('/api/prospection/tournee/start', ['position' => ['lat' => 6.14, 'lng' => 1.21]])->assertCreated();
        $this->postJson('/api/prospection/positions', ['points' => [
            $point,
            ['lat' => 6.135, 'lng' => 1.225, 'at' => '2026-12-12T10:00:00'],
            ['lat' => 6.10, 'lng' => 1.20, 'at' => '2026-12-11T18:00:00'], // la veille, hors tournée
        ]])->assertCreated()->assertJson(['recorded' => 2, 'ignored' => 1]);
        $this->assertSame(2, AgentPosition::count());
        $this->assertNotNull(AgentPosition::first()->tournee_id);

        $this->postJson('/api/prospection/positions', ['points' => [['lat' => 95, 'lng' => 1.2]]])->assertStatus(422);
    }

    public function test_closing_a_tournee_stores_comment_and_frozen_summary(): void
    {
        Carbon::setTestNow('2026-12-12 08:00:00');
        $co = $this->as($this->commercial());
        $this->postJson('/api/prospection/tournee/start', ['position' => ['lat' => 6.14, 'lng' => 1.21]])->assertCreated();

        Carbon::setTestNow('2026-12-12 09:00:00');
        $this->postJson('/api/prospection/positions', ['points' => [
            ['lat' => 6.1400, 'lng' => 1.2100, 'at' => '2026-12-12T08:10:00'],
            ['lat' => 6.1500, 'lng' => 1.2100, 'at' => '2026-12-12T08:40:00'], // ≈ 1,11 km
        ]])->assertCreated();
        $this->prospect($co, '+22890000001', '2026-12-12 08:30:00', ['score' => 'chaud']);

        $res = $this->postJson('/api/prospection/tournee/end', ['comment' => 'Marché de Bè, bonne affluence.'])->assertOk()->json('data');
        $this->assertSame('Marché de Bè, bonne affluence.', $res['comment']);
        $this->assertSame(1, $res['summary']['prospects']);
        $this->assertSame(1, $res['summary']['chauds']);
        $this->assertEqualsWithDelta(1.11, $res['summary']['km'], 0.02);
        $this->assertSame(60, $res['summary']['duree_min']);

        // Sans commentaire, la clôture reste possible (l'application actuelle n'en envoie pas)
        $this->postJson('/api/prospection/tournee/start', ['position' => ['lat' => 6.14, 'lng' => 1.21]])->assertCreated();
        $this->postJson('/api/prospection/tournee/end')->assertOk();
    }

    public function test_measure_ignores_gps_jumps_and_inaccurate_points(): void
    {
        $at = Carbon::parse('2026-12-12 08:00:00');
        $p = fn (float $lat, float $lng, int $min, ?float $acc = 10) => new AgentPosition(['lat' => $lat, 'lng' => $lng, 'accuracy' => $acc, 'recorded_at' => $at->copy()->addMinutes($min)]);
        $m = app(CommercialTraceService::class)->measure(collect([
            $p(6.1400, 1.2100, 0),
            $p(6.1500, 1.2100, 10),       // 1,11 km en 10 min : trajet réel
            $p(6.1500, 1.2100, 15, 900),  // précision 900 m : écarté
            $p(7.5000, 1.2100, 20),       // 150 km en 10 min : saut GPS
            $p(6.1600, 1.2100, 30),       // retour : 150 km en 10 min, saut aussi
        ]));
        $this->assertSame(5, $m['points']);
        $this->assertSame(1, $m['imprecis']);
        $this->assertSame(2, $m['sauts']);
        $this->assertEqualsWithDelta(1.11, $m['distance_km'], 0.02);
        $this->assertSame(30, $m['duree_min']);
    }

    public function test_history_indicators_days_zones_and_outside_tournee(): void
    {
        Carbon::setTestNow('2026-12-12 18:00:00');
        $co = $this->commercial();
        $other = $this->commercial('TG', '+22890006678');
        $t = Tournee::create(['user_id' => $co->id, 'country' => 'TG', 'started_at' => '2026-12-10 08:00', 'ended_at' => '2026-12-10 12:00', 'comment' => 'RAS']);
        AgentPosition::insert([
            ['user_id' => $co->id, 'tournee_id' => $t->id, 'country' => 'TG', 'lat' => 6.14, 'lng' => 1.21, 'accuracy' => 10, 'recorded_at' => '2026-12-10 08:05', 'created_at' => now(), 'updated_at' => now()],
            ['user_id' => $co->id, 'tournee_id' => $t->id, 'country' => 'TG', 'lat' => 6.15, 'lng' => 1.21, 'accuracy' => 10, 'recorded_at' => '2026-12-10 08:35', 'created_at' => now(), 'updated_at' => now()],
        ]);
        $this->prospect($co, '+22890000001', '2026-12-10 09:00', ['etape' => 'converti']);
        $this->prospect($co, '+22890000002', '2026-12-10 10:00', ['district' => 'Tokoin, Lomé', 'etape' => 'perdu', 'lost_reason' => 'Prix']);
        $this->prospect($co, '+22890000003', '2026-12-11 15:00', ['position' => null, 'next_action_at' => '2026-12-11']); // hors tournée, sans GPS, relance en retard
        $this->prospect($other, '+22890000009', '2026-12-10 09:00');
        $this->prospect($other, '+22890000010', '2026-12-10 09:30');
        $this->prospect($other, '+22890000011', '2026-12-10 09:45');
        $this->prospect($other, '+22890000012', '2026-12-10 09:50');

        $this->as('+22890003344'); // superviseur Togo
        $h = $this->getJson("/api/supervision/commerciaux/{$co->id}/historique")->assertOk()->json('data');
        $i = $h['indicateurs'];
        $this->assertSame([3, 1, 1, 1], [$i['prospects'], $i['convertis'], $i['perdus'], $i['en_cours']]);
        $this->assertEquals(33.3, $i['taux_conversion']);
        $this->assertEquals(66.7, $i['taux_gps']);
        $this->assertSame(1, $i['hors_tournee']);
        $this->assertSame(1, $i['relances_en_retard']);
        $this->assertSame(2, $i['jours']);
        $this->assertEqualsWithDelta(1.11, $i['km'], 0.02);
        $this->assertSame([2, 2], [$i['rang'], $i['classes']]); // l'autre commercial a fait 4 prospects
        $this->assertSame(['jour' => '2026-12-10', 'prospects' => 2], $i['meilleur_jour']);

        $this->assertSame(['2026-12-11', '2026-12-10'], array_column($h['jours'], 'jour'));
        $day = $h['jours'][1];
        $this->assertSame(['09:00', '10:00'], [$day['debut'], $day['fin']]);
        $this->assertSame(['debut' => '08:00', 'fin' => '12:00', 'cloturee' => true, 'commentaire' => 'RAS'], $day['tournee']);
        $this->assertEqualsCanonicalizing(['Bè, Lomé', 'Tokoin, Lomé'], array_column($h['zones'], 'quartier'));
        $this->assertTrue(collect($h['prospects'])->firstWhere('hors_tournee', true)['gps'] === false);

        // Période : seul le 11/12
        $this->assertSame(1, $this->getJson("/api/supervision/commerciaux/{$co->id}/historique?du=2026-12-11&au=2026-12-11")->json('data.indicateurs.prospects'));
        $this->getJson("/api/supervision/commerciaux/{$co->id}/historique?du=2026-12-11&au=2026-12-10")->assertStatus(422);

        // Trace de la journée
        $trace = $this->getJson("/api/supervision/commerciaux/{$co->id}/trace?jour=2026-12-10")->assertOk()->json('data');
        $this->assertCount(2, $trace['positions']);
        $this->assertCount(2, $trace['prospects']);
        $this->assertSame('RAS', $trace['tournees'][0]['commentaire']);
    }

    public function test_supervision_is_limited_to_the_users_country_and_roles(): void
    {
        $tg = $this->commercial();
        $ne = $this->commercial('NE', '+22790006677');
        Tournee::create(['user_id' => $tg->id, 'country' => 'TG', 'started_at' => now()->subHour()]);

        $this->as('+22890003344'); // superviseur Togo
        $list = $this->getJson('/api/supervision/commerciaux')->assertOk()->json('data');
        $this->assertSame([(string) $tg->id], array_column($list, 'id'));
        $this->assertNotNull($list[0]['tournee_en_cours']);
        $this->getJson("/api/supervision/commerciaux/{$ne->id}/historique")->assertNotFound();
        $this->getJson('/api/supervision/commerciaux/abc/historique')->assertNotFound();

        $this->as('+22890005566'); // direction : tous les pays
        $this->assertCount(2, $this->getJson('/api/supervision/commerciaux')->json('data'));
        $this->getJson("/api/supervision/commerciaux/{$ne->id}/historique")->assertOk();

        foreach (['+22890112233', '+22890001122', '+22890123456'] as $phone) { // agent, comptable, client
            $this->as($phone);
            $this->getJson('/api/supervision/commerciaux')->assertForbidden();
        }

        // Le commercial ne voit que son propre historique, pas la supervision
        $this->as($tg);
        $this->getJson('/api/supervision/commerciaux')->assertForbidden();
        $this->getJson('/api/prospection/historique')->assertOk()->assertJsonPath('data.agent.id', (string) $tg->id);
    }
}
