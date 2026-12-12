<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\CommissionRate;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CommissionRateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['countryCode' => ['sometimes', Rule::in(['TG', 'NE', 'ML'])]]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->commissionRates();
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }

        return response()->json([
            'data' => $query->orderBy('country_code')->get()->map(fn (CommissionRate $rate) => $this->present($rate)),
        ]);
    }

    public function update(Request $request, string $countryCode): JsonResponse
    {
        $data = $request->validate([
            'perConversion' => ['required', 'integer', 'min:0'],
            'rateOnCollected' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'actif' => ['required', 'boolean'],
        ]);
        abort_unless(in_array($countryCode, ['TG', 'NE', 'ML'], true), 404);
        $user = $request->user();
        $visibility = Visibility::for($user);
        $visibility->assertCountry($countryCode);

        $rate = DB::transaction(function () use ($countryCode, $data, $user, $request) {
            $rate = CommissionRate::query()->where('country_code', $countryCode)->lockForUpdate()->first();
            $before = $rate?->only(['per_conversion', 'rate_on_collected', 'actif']);
            if (! $rate) {
                $rate = new CommissionRate([
                    'country_code' => $countryCode,
                    'created_by' => $user->id,
                ]);
            }
            $rate->fill([
                'per_conversion' => $data['perConversion'],
                'rate_on_collected' => $data['rateOnCollected'],
                'actif' => $data['actif'],
            ])->save();
            AuditEntry::record(
                $user,
                $before ? 'Modification barème de commission' : 'Création barème de commission',
                "{$countryCode} — conversion : {$rate->per_conversion} FCFA, encaissement : {$rate->rate_on_collected} %",
                $countryCode,
                $request,
            );

            return $rate;
        });

        return response()->json(['data' => $this->present($rate)]);
    }

    private function present(CommissionRate $rate): array
    {
        return [
            'countryCode' => $rate->country_code,
            'perConversion' => $rate->per_conversion,
            'rateOnCollected' => (float) $rate->rate_on_collected,
            'actif' => $rate->actif,
            'createdAt' => $rate->created_at?->toISOString(),
            'updatedAt' => $rate->updated_at?->toISOString(),
        ];
    }
}
