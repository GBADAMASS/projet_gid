<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\PaymentPlan;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PaymentPlanController extends Controller
{
    private const FREQUENCIES = ['hebdomadaire', 'bimensuelle', 'mensuelle'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'countryCode' => ['sometimes', 'in:TG,NE,ML'],
            'isActive' => ['sometimes', 'boolean'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->paymentPlans()->withCount('contracts');
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }
        if ($request->has('isActive')) {
            $query->where('is_active', $request->boolean('isActive'));
        }

        $plans = $query->orderBy('name')->paginate(max(1, min((int) $request->input('perPage', 50), 100)));

        return response()->json([
            'data' => $plans->getCollection()->map(fn (PaymentPlan $plan) => $this->present($plan)),
            'meta' => ['currentPage' => $plans->currentPage(), 'lastPage' => $plans->lastPage(), 'total' => $plans->total()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'installmentCount' => ['required', 'integer', 'min:2', 'max:24'],
            'feePercent' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:10'],
            'frequency' => ['required', Rule::in(self::FREQUENCIES)],
            'countryCode' => ['nullable', Rule::in(['TG', 'NE', 'ML'])],
            'isActive' => ['sometimes', 'boolean'],
        ]);
        $user = $request->user();
        $country = $data['countryCode'] ?? $user->country;
        Visibility::for($user)->assertCountry($country);
        $request->validate([
            'name' => [Rule::unique('payment_plans', 'name')->where('country_code', $country)],
        ]);

        $plan = DB::transaction(function () use ($data, $user, $country, $request) {
            $plan = PaymentPlan::create([
                'name' => $data['name'],
                'installment_count' => $data['installmentCount'],
                'fee_percent' => $data['feePercent'],
                'frequency' => $data['frequency'],
                'is_active' => $data['isActive'] ?? true,
                'country_code' => $country,
                'created_by' => $user->id,
            ]);
            AuditEntry::record($user, 'Création plan de paiement', "{$plan->name} ({$country})", $country, $request);

            return $plan;
        });

        return response()->json(['data' => $this->present($plan)], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $visibility = Visibility::for($request->user());
        $plan = $visibility->paymentPlans()->findOrFail($id);
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'installmentCount' => ['sometimes', 'required', 'integer', 'min:2', 'max:24'],
            'feePercent' => ['sometimes', 'required', 'numeric', 'decimal:0,2', 'min:0', 'max:10'],
            'frequency' => ['sometimes', 'required', Rule::in(self::FREQUENCIES)],
            'isActive' => ['sometimes', 'boolean'],
        ]);
        if (isset($data['name'])) {
            $request->validate([
                'name' => [Rule::unique('payment_plans', 'name')
                    ->where('country_code', $plan->country_code)
                    ->ignore($plan->id)],
            ]);
        }
        $plan = DB::transaction(function () use ($visibility, $id, $data, $request) {
            $plan = $visibility->paymentPlans()->lockForUpdate()->findOrFail($id);
            $old = $plan->only(['name', 'installment_count', 'fee_percent', 'frequency', 'is_active']);
            $plan->fill([
                'name' => $data['name'] ?? $plan->name,
                'installment_count' => $data['installmentCount'] ?? $plan->installment_count,
                'fee_percent' => $data['feePercent'] ?? $plan->fee_percent,
                'frequency' => $data['frequency'] ?? $plan->frequency,
                'is_active' => $data['isActive'] ?? $plan->is_active,
            ])->save();
            AuditEntry::record(
                $request->user(),
                'Modification plan de paiement',
                "{$plan->name} — champs modifiés : ".implode(', ', array_keys(array_filter(
                    $plan->only(array_keys($old)),
                    fn ($value, $key) => $value !== $old[$key],
                    ARRAY_FILTER_USE_BOTH,
                ))),
                $plan->country_code,
                $request,
            );

            return $plan;
        });

        return response()->json(['data' => $this->present($plan)]);
    }

    private function present(PaymentPlan $plan): array
    {
        return [
            'id' => $plan->id,
            'name' => $plan->name,
            'installmentCount' => $plan->installment_count,
            'feePercent' => (float) $plan->fee_percent,
            'frequency' => $plan->frequency,
            'isActive' => $plan->is_active,
            'countryCode' => $plan->country_code,
            'contractsCount' => $plan->contracts_count ?? $plan->contracts()->count(),
            'createdAt' => $plan->created_at?->toISOString(),
        ];
    }
}
