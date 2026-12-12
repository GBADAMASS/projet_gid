<?php

namespace Database\Seeders;

use App\Models\SalesTarget;
use App\Models\User;
use App\Models\Zone;
use Illuminate\Database\Seeder;

/**
 * Données de démonstration de la supervision terrain (écrans 57 à 63) :
 * zones de prospection et objectifs mensuels des commerciaux.
 * À lancer APRÈS ProspectionSeeder (les commerciaux doivent exister).
 */
class SupervisionSeeder extends Seeder
{
    public function run(): void
    {
        $byPhone = fn (string $phone) => User::where('phone', User::normalizePhone($phone))->first();
        $coTg = $byPhone('+228 90 00 66 77');
        $coNe = $byPhone('+227 90 00 66 77');
        $coMl = $byPhone('+223 70 00 66 77');

        $zones = [
            ['Bè & Akodésséwa', 'TG', $coTg, 'action', ['Bè', 'Akodésséwa', 'Bè-Hédzé']],
            ['Tokoin & Adakpamé', 'TG', $coTg, 'primary', ['Tokoin', 'Adakpamé']],
            ['Plateau & Cité des Arts', 'NE', $coNe, 'success', ['Plateau', 'Cité des Arts']],
            ['Yantala & Lazaret', 'NE', $coNe, 'warning', ['Yantala', 'Lazaret']],
            ['Hamdallaye & ACI 2000', 'ML', $coMl, 'danger', ['Hamdallaye', 'ACI 2000']],
            ['Badalabougou & Medina', 'ML', null, 'primary', ['Badalabougou', 'Medina']],
        ];
        foreach ($zones as [$name, $country, $commercial, $color, $districts]) {
            Zone::firstOrCreate(
                ['country' => $country, 'name' => $name],
                ['commercial_id' => $commercial?->id, 'color' => $color, 'districts' => $districts],
            );
        }

        // Objectifs du mois en cours + du mois précédent (pour l'évolution du classement).
        $periods = [now()->format('Y-m'), now()->subMonth()->format('Y-m')];
        foreach ([$coTg, $coNe, $coMl] as $i => $co) {
            if (! $co) {
                continue;
            }
            foreach ($periods as $j => $period) {
                SalesTarget::firstOrCreate(
                    ['commercial_id' => $co->id, 'period' => $period],
                    [
                        'country' => $co->country,
                        'prospects_target' => 50,
                        'conversions_target' => 15,
                        'amount_target' => 2000000 + ($i * 500000) - ($j * 200000),
                    ],
                );
            }
        }
    }
}
