<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\ClientScore;
use App\Models\Installment;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClientScoreController extends Controller
{
    public function show(Request $request, string $clientId): JsonResponse
    {
        $client = Visibility::for($request->user())->clients()->findOrFail($clientId);
        $score = Visibility::for($request->user())->clientScores()
            ->where('client_id', $client->id)
            ->first();

        return response()->json(['data' => $score ? $this->present($score) : null]);
    }

    public function recalculate(Request $request, string $clientId): JsonResponse
    {
        $visibility = Visibility::for($request->user());
        $client = $visibility->clients()->findOrFail($clientId);
        $score = DB::transaction(function () use ($client, $request) {
            $client->newQuery()->lockForUpdate()->findOrFail($client->id);
            $installments = Installment::query()
                ->where('country_code', $client->country)
                ->whereHas('contract', fn ($contracts) => $contracts
                    ->where('client_id', $client->id)
                    ->where('status', '!=', 'archive'))
                ->get();

            $onTime = 0;
            $late = 0;
            $missed = 0;
            foreach ($installments as $installment) {
                if ($installment->paid_amount >= $installment->amount) {
                    if ($installment->paid_at && $installment->paid_at->toDateString() <= $installment->due_date->toDateString()) {
                        $onTime++;
                    } else {
                        $late++;
                    }
                } elseif ($installment->due_date->lt(today())) {
                    $installment->paid_amount > 0 ? $late++ : $missed++;
                }
            }
            $assessed = $onTime + $late + $missed;
            $scoreValue = $assessed === 0 ? 0 : (int) round($onTime / $assessed * 100);
            $score = ClientScore::updateOrCreate(
                ['client_id' => $client->id, 'country_code' => $client->country],
                [
                    'created_by' => $request->user()->id,
                    'score' => $scoreValue,
                    'on_time_installments' => $onTime,
                    'late_installments' => $late,
                    'missed_installments' => $missed,
                    'computed_at' => now(),
                ],
            );
            AuditEntry::record(
                $request->user(),
                'Recalcul score client',
                "{$client->dossier} — {$scoreValue}/100",
                $client->country,
                $request,
            );

            return $score;
        });

        return response()->json(['data' => $this->present($score)]);
    }

    private function present(ClientScore $score): array
    {
        return [
            'clientId' => $score->client_id,
            'countryCode' => $score->country_code,
            'score' => $score->score,
            'onTimeInstallments' => $score->on_time_installments,
            'lateInstallments' => $score->late_installments,
            'missedInstallments' => $score->missed_installments,
            'computedAt' => $score->computed_at->toISOString(),
        ];
    }
}
