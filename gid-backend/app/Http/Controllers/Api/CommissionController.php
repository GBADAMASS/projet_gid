<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\Commission;
use App\Models\CommissionRate;
use App\Models\Operation;
use App\Models\Purchase;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CommissionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'countryCode' => ['sometimes', 'in:TG,NE,ML'],
            'agentId' => ['sometimes', 'integer'],
            'status' => ['sometimes', 'in:brouillon,valide,paye'],
            'periodStart' => ['sometimes', 'date'],
            'periodEnd' => ['sometimes', 'date'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->commissions()->with('agent');
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }
        if ($request->filled('agentId')) {
            $query->where('agent_id', $request->input('agentId'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('periodStart')) {
            $query->whereDate('period_start', '>=', $request->input('periodStart'));
        }
        if ($request->filled('periodEnd')) {
            $query->whereDate('period_end', '<=', $request->input('periodEnd'));
        }
        $commissions = $query->orderByDesc('period_start')
            ->paginate(max(1, min((int) $request->input('perPage', 50), 100)));

        return response()->json([
            'data' => $commissions->getCollection()->map(fn (Commission $commission) => $this->present($commission)),
            'meta' => ['currentPage' => $commissions->currentPage(), 'lastPage' => $commissions->lastPage(), 'total' => $commissions->total()],
        ]);
    }

    public function calculate(Request $request): JsonResponse
    {
        $data = $request->validate([
            'periodStart' => ['required', 'date'],
            'periodEnd' => ['required', 'date', 'after_or_equal:periodStart'],
            'countryCode' => ['nullable', 'in:TG,NE,ML'],
            'agentId' => ['nullable', 'integer'],
        ]);
        $user = $request->user();
        $visibility = Visibility::for($user);
        $agents = $visibility->agents();
        if (isset($data['countryCode'])) {
            $visibility->assertCountry($data['countryCode']);
            $agents->where('country', $data['countryCode']);
        }
        if (isset($data['agentId'])) {
            $agents->whereKey($data['agentId']);
        }
        $start = Carbon::parse($data['periodStart'])->startOfDay();
        $end = Carbon::parse($data['periodEnd'])->endOfDay();

        $commissions = DB::transaction(function () use ($agents, $start, $end, $user, $request) {
            $agentRows = $agents->orderBy('country')->orderBy('full_name')->get();
            $rates = CommissionRate::query()
                ->whereIn('country_code', $agentRows->pluck('country')->unique())
                ->where('actif', true)
                ->lockForUpdate()
                ->get()
                ->keyBy('country_code');
            $missingCountries = $agentRows->pluck('country')->unique()->reject(fn (string $country) => $rates->has($country));
            if ($missingCountries->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'countryCode' => 'Aucun barème actif pour : '.$missingCountries->implode(', ').'.',
                ]);
            }

            return $agentRows->map(function ($agent) use ($start, $end, $user, $request, $rates) {
                $rate = $rates->get($agent->country);
                $conversionTotals = Purchase::query()
                    ->whereBetween('started_at', [$start, $end])
                    ->whereHas('client', fn ($clients) => $clients
                        ->where('agent_id', $agent->id)
                        ->where('country', $agent->country))
                    ->selectRaw('COUNT(*) as conversion_count, COALESCE(SUM(price), 0) as conversion_amount')
                    ->first();
                $conversionAmount = (int) $conversionTotals->conversion_amount;
                $conversionCount = (int) $conversionTotals->conversion_count;
                $collectionAmount = (int) Operation::query()
                    ->where('agent_id', $agent->id)
                    ->where('country', $agent->country)
                    ->where('validation', 'valide')
                    ->whereBetween('validated_at', [$start, $end])
                    ->sum('amount');
                $eligibleSales = $conversionAmount + $collectionAmount;
                $collectionCommission = (int) round(
                    $collectionAmount * (float) $rate->rate_on_collected / 100,
                    0,
                    PHP_ROUND_HALF_UP,
                );
                $commissionAmount = $conversionCount * $rate->per_conversion + $collectionCommission;

                $commission = Commission::query()
                    ->where('agent_id', $agent->id)
                    ->where('country_code', $agent->country)
                    ->whereDate('period_start', $start->toDateString())
                    ->whereDate('period_end', $end->toDateString())
                    ->lockForUpdate()
                    ->first();
                if ($commission && $commission->status !== Commission::DRAFT) {
                    throw ValidationException::withMessages([
                        'periodStart' => "La commission de {$agent->full_name} est déjà validée et ne peut pas être recalculée.",
                    ]);
                }

                $isNew = ! $commission;
                $commission ??= new Commission;
                if ($isNew) {
                    $commission->created_by = $user->id;
                }
                $commission->fill([
                    'agent_id' => $agent->id,
                    'country_code' => $agent->country,
                    'period_start' => $start->toDateString(),
                    'period_end' => $end->toDateString(),
                    'conversion_amount' => $conversionAmount,
                    'collection_amount' => $collectionAmount,
                    'eligible_sales' => $eligibleSales,
                    'conversion_count' => $conversionCount,
                    'per_conversion_amount' => $rate->per_conversion,
                    'commission_rate_percent' => $rate->rate_on_collected,
                    'commission_amount' => $commissionAmount,
                    'status' => Commission::DRAFT,
                ])->save();
                AuditEntry::record(
                    $user,
                    'Calcul commission',
                    "{$agent->full_name} — ".number_format($commissionAmount, 0, ',', ' ').' FCFA',
                    $agent->country,
                    $request,
                );

                return $commission->load('agent');
            });
        });

        return response()->json(['data' => $commissions->map(fn (Commission $commission) => $this->present($commission))], 201);
    }

    public function validateCommission(Request $request, string $id): JsonResponse
    {
        return $this->transition($request, $id, Commission::DRAFT, Commission::VALIDATED);
    }

    public function pay(Request $request, string $id): JsonResponse
    {
        return $this->transition($request, $id, Commission::VALIDATED, Commission::PAID);
    }

    private function transition(Request $request, string $id, string $from, string $to): JsonResponse
    {
        $commission = Visibility::for($request->user())->commissions()->findOrFail($id);
        $commission = DB::transaction(function () use ($commission, $request, $from, $to) {
            $commission = Commission::query()->lockForUpdate()->findOrFail($commission->id);
            if ($commission->status !== $from) {
                throw ValidationException::withMessages(['status' => "Seul le statut {$from} peut passer à {$to}."]);
            }
            $commission->status = $to;
            if ($to === Commission::VALIDATED) {
                $commission->validated_by = $request->user()->id;
                $commission->validated_at = now();
            } else {
                $commission->paid_by = $request->user()->id;
                $commission->paid_at = now();
            }
            $commission->save();
            AuditEntry::record(
                $request->user(),
                $to === Commission::VALIDATED ? 'Validation commission' : 'Paiement commission',
                "Commission {$commission->id} — ".number_format($commission->commission_amount, 0, ',', ' ').' FCFA',
                $commission->country_code,
                $request,
            );

            return $commission->load('agent');
        });

        return response()->json(['data' => $this->present($commission)]);
    }

    private function present(Commission $commission): array
    {
        return [
            'id' => $commission->id,
            'agentId' => $commission->agent_id,
            'agentName' => $commission->agent?->full_name,
            'countryCode' => $commission->country_code,
            'periodStart' => $commission->period_start->toDateString(),
            'periodEnd' => $commission->period_end->toDateString(),
            'conversionAmount' => $commission->conversion_amount,
            'collectionAmount' => $commission->collection_amount,
            'conversionCount' => $commission->conversion_count,
            'perConversion' => $commission->per_conversion_amount,
            'eligibleSales' => $commission->eligible_sales,
            'commissionRate' => (float) $commission->commission_rate_percent,
            'rateOnCollected' => (float) $commission->commission_rate_percent,
            'conversionCommission' => $commission->conversion_count * $commission->per_conversion_amount,
            'collectionCommission' => (int) round(
                $commission->collection_amount * (float) $commission->commission_rate_percent / 100,
                0,
                PHP_ROUND_HALF_UP,
            ),
            'commissionAmount' => $commission->commission_amount,
            'status' => $commission->status,
            'validatedAt' => $commission->validated_at?->toISOString(),
            'paidAt' => $commission->paid_at?->toISOString(),
        ];
    }
}
