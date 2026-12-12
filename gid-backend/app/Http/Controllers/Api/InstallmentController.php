<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\InstallmentContract;
use App\Models\Purchase;
use App\Services\InstallmentPaymentService;
use App\Services\InstallmentScheduleService;
use App\Support\Visibility;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InstallmentController extends Controller
{
    private const FREQUENCIES = ['hebdomadaire', 'bimensuelle', 'mensuelle'];

    public function __construct(
        private readonly InstallmentScheduleService $schedules,
        private readonly InstallmentPaymentService $payments,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'countryCode' => ['sometimes', 'in:TG,NE,ML'],
            'clientId' => ['sometimes', 'integer'],
            'status' => ['sometimes', Rule::in(['actif', 'solde', 'archive', 'all'])],
            'overdue' => ['sometimes', 'boolean'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->installmentContracts()->with([
            'client', 'plan', 'purchase.product', 'installments',
        ]);
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }

        if ($request->filled('clientId')) {
            $query->where('client_id', $request->input('clientId'));
        }
        if ($request->filled('status') && $request->input('status') !== 'all') {
            $query->where('status', $request->input('status'));
        } elseif (! $request->filled('status')) {
            $query->where('status', InstallmentContract::ACTIVE);
        }
        if ($request->boolean('overdue')) {
            $query->where('status', '!=', InstallmentContract::ARCHIVED);
            $query->whereHas('installments', fn ($installments) => $installments
                ->whereColumn('paid_amount', '<', 'amount')
                ->whereDate('due_date', '<', today()));
        }
        $contracts = $query->orderByDesc('created_at')
            ->paginate(max(1, min((int) $request->input('perPage', 50), 100)));

        return response()->json([
            'data' => $contracts->getCollection()->map(fn (InstallmentContract $contract) => $this->present($contract)),
            'meta' => ['currentPage' => $contracts->currentPage(), 'lastPage' => $contracts->lastPage(), 'total' => $contracts->total()],
        ]);
    }

    public function aging(Request $request): JsonResponse
    {
        $request->validate([
            'countryCode' => ['sometimes', 'in:TG,NE,ML'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->installmentContracts()
            ->where('status', '!=', InstallmentContract::ARCHIVED)
            ->whereHas('installments', fn (Builder $installments) => $installments
                ->whereColumn('paid_amount', '<', 'amount')
                ->whereDate('due_date', '<', today()))
            ->with([
                'client.agent',
                'client.agency',
                'installments' => fn ($installments) => $installments
                    ->whereColumn('paid_amount', '<', 'amount')
                    ->whereDate('due_date', '<', today())
                    ->orderBy('due_date'),
            ]);
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }

        $contracts = $query->orderBy('id')
            ->paginate(max(1, min((int) $request->input('perPage', 100), 100)));
        $rows = $contracts->getCollection()->map(function (InstallmentContract $contract) {
            $row = [
                'contractId' => (string) $contract->id,
                'clientId' => (string) $contract->client_id,
                'clientName' => $contract->client->full_name,
                'dossier' => $contract->client->dossier,
                'countryCode' => $contract->country_code,
                'agentName' => $contract->client->agent?->full_name,
                'agencyName' => $contract->client->agency?->name,
                'totalDue' => 0,
                'days1To30' => 0,
                'days31To60' => 0,
                'days61To90' => 0,
                'daysOver90' => 0,
                'oldestDaysOverdue' => 0,
            ];
            foreach ($contract->installments as $installment) {
                $outstanding = max(0, $installment->amount - $installment->paid_amount);
                $daysOverdue = $installment->due_date->diffInDays(today());
                if ($outstanding === 0 || $daysOverdue === 0) {
                    continue;
                }
                $row['totalDue'] += $outstanding;
                $row['oldestDaysOverdue'] = max($row['oldestDaysOverdue'], $daysOverdue);
                $bucket = match (true) {
                    $daysOverdue <= 30 => 'days1To30',
                    $daysOverdue <= 60 => 'days31To60',
                    $daysOverdue <= 90 => 'days61To90',
                    default => 'daysOver90',
                };
                $row[$bucket] += $outstanding;
            }

            return $row;
        });

        return response()->json([
            'data' => $rows,
            'meta' => [
                'currentPage' => $contracts->currentPage(),
                'lastPage' => $contracts->lastPage(),
                'total' => $contracts->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'clientId' => ['required', 'integer'],
            'purchaseId' => ['required', 'integer'],
            'paymentPlanId' => ['required', 'integer'],
        ]);
        $user = $request->user();
        $visibility = Visibility::for($user);

        $contract = DB::transaction(function () use ($data, $user, $visibility, $request) {
            $client = $visibility->clients()->lockForUpdate()->findOrFail($data['clientId']);
            $purchase = $client->purchases()->lockForUpdate()->findOrFail($data['purchaseId']);
            $plan = $visibility->paymentPlans()
                ->where('country_code', $client->country)
                ->where('is_active', true)
                ->findOrFail($data['paymentPlanId']);

            if (InstallmentContract::query()
                ->where('purchase_id', $purchase->id)
                ->where('country_code', $client->country)
                ->where('status', InstallmentContract::ACTIVE)
                ->lockForUpdate()
                ->exists()) {
                throw ValidationException::withMessages(['purchaseId' => 'Un échéancier actif existe déjà pour cet achat.']);
            }

            $principal = max(0, $purchase->price - $purchase->paid_validated);
            if ($principal === 0) {
                throw ValidationException::withMessages(['purchaseId' => 'Cet achat est déjà entièrement payé.']);
            }
            $fee = (int) round($principal * (float) $plan->fee_percent / 100, 0, PHP_ROUND_HALF_UP);
            $contract = InstallmentContract::create([
                'payment_plan_id' => $plan->id,
                'client_id' => $client->id,
                'purchase_id' => $purchase->id,
                'country_code' => $client->country,
                'created_by' => $user->id,
                'principal_amount' => $principal,
                'fee_amount' => $fee,
                'total_amount' => $principal + $fee,
                'fee_percent' => $plan->fee_percent,
                'installment_count' => $plan->installment_count,
                'frequency' => $plan->frequency,
                'status' => InstallmentContract::ACTIVE,
            ]);
            $this->schedules->create($contract, $contract->total_amount, $plan->installment_count, $plan->frequency, $user);
            AuditEntry::record($user, 'Création échéancier', "Contrat {$contract->id} — {$client->dossier}", $client->country, $request);

            return $contract;
        });

        return response()->json([
            'data' => $this->present($contract->load(['client', 'plan', 'purchase.product', 'installments'])),
        ], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $contract = Visibility::for($request->user())->installmentContracts()
            ->with(['client', 'plan', 'purchase.product', 'installments', 'payments.creator'])
            ->findOrFail($id);

        return response()->json(['data' => $this->present($contract)]);
    }

    public function recordPayment(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['amount' => ['required', 'integer', 'min:1']]);
        $contract = Visibility::for($request->user())->installmentContracts()->findOrFail($id);
        $contract = DB::transaction(function () use ($contract, $data, $request) {
            $purchase = Purchase::query()->lockForUpdate()->findOrFail($contract->purchase_id);
            if ($purchase->pending > 0) {
                throw ValidationException::withMessages([
                    'amount' => 'Les versements déclarés en attente doivent être traités avant un encaissement direct.',
                ]);
            }

            return $this->payments->allocate($contract, $data['amount'], $request->user(), $request);
        });

        return response()->json([
            'data' => $this->present($contract->load([
                'client',
                'plan',
                'purchase.product',
                'installments',
                'payments.creator',
            ])),
        ]);
    }

    public function reschedule(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
            'installmentCount' => ['sometimes', 'required', 'integer', 'min:2', 'max:24'],
            'frequency' => ['sometimes', 'required', Rule::in(self::FREQUENCIES)],
        ], ['reason.required' => 'Le motif du rééchelonnement est obligatoire.']);
        $visibility = Visibility::for($request->user());
        $old = $visibility->installmentContracts()->with('installments')->findOrFail($id);

        $new = DB::transaction(function () use ($old, $data, $request) {
            $old = InstallmentContract::query()->lockForUpdate()->findOrFail($old->id);
            if ($old->status !== InstallmentContract::ACTIVE) {
                throw ValidationException::withMessages(['contract' => 'Seul un échéancier actif peut être rééchelonné.']);
            }
            $balance = $old->balanceDue();
            if ($balance < 1) {
                throw ValidationException::withMessages(['contract' => 'Le solde de cet échéancier est nul.']);
            }

            $principal = $old->principalBalance();
            $fee = max(0, $balance - $principal);
            $count = $data['installmentCount'] ?? $old->installment_count;
            $frequency = $data['frequency'] ?? $old->frequency;
            $old->update([
                'status' => InstallmentContract::ARCHIVED,
                'reschedule_reason' => $data['reason'],
                'archived_at' => now(),
            ]);

            $new = InstallmentContract::create([
                'payment_plan_id' => $old->payment_plan_id,
                'client_id' => $old->client_id,
                'purchase_id' => $old->purchase_id,
                'country_code' => $old->country_code,
                'created_by' => $request->user()->id,
                'principal_amount' => $principal,
                'fee_amount' => $fee,
                'total_amount' => $balance,
                'fee_percent' => 0,
                'installment_count' => $count,
                'frequency' => $frequency,
                'status' => InstallmentContract::ACTIVE,
                'rescheduled_from_id' => $old->id,
            ]);
            $old->update(['superseded_by_id' => $new->id]);
            $this->schedules->create($new, $balance, $count, $frequency, $request->user());
            AuditEntry::record(
                $request->user(),
                'Rééchelonnement échéancier',
                "Contrat {$old->id} archivé au profit de {$new->id} — motif : ".substr($data['reason'], 0, 150),
                $old->country_code,
                $request,
            );

            return $new;
        });

        return response()->json([
            'data' => $this->present($new->load(['client', 'plan', 'purchase.product', 'installments'])),
        ], 201);
    }

    private function present(InstallmentContract $contract): array
    {
        $installments = $contract->installments->sortBy('installment_number')->values()->map(function ($installment) {
            $status = $installment->status;
            if ($installment->paid_amount < $installment->amount && $installment->due_date->lt(today())) {
                $status = 'en_retard';
            }

            return [
                'id' => $installment->id,
                'number' => $installment->installment_number,
                'dueDate' => $installment->due_date->toDateString(),
                'amount' => $installment->amount,
                'paidAmount' => $installment->paid_amount,
                'balance' => max(0, $installment->amount - $installment->paid_amount),
                'status' => $status,
                'paidAt' => $installment->paid_at?->toISOString(),
            ];
        });

        $data = [
            'id' => $contract->id,
            'paymentPlanId' => $contract->payment_plan_id,
            'planName' => $contract->plan?->name,
            'clientId' => $contract->client_id,
            'clientName' => $contract->client?->full_name,
            'dossier' => $contract->client?->dossier,
            'countryCode' => $contract->country_code,
            'purchaseId' => $contract->purchase_id,
            'productName' => $contract->purchase?->product?->name,
            'principalAmount' => $contract->principal_amount,
            'feeAmount' => $contract->fee_amount,
            'feePercent' => (float) $contract->fee_percent,
            'totalAmount' => $contract->total_amount,
            'paidAmount' => $contract->paid_amount,
            'balance' => $contract->balanceDue(),
            'installmentCount' => $contract->installment_count,
            'frequency' => $contract->frequency,
            'status' => $contract->status,
            'rescheduledFromId' => $contract->rescheduled_from_id,
            'supersededById' => $contract->superseded_by_id,
            'rescheduleReason' => $contract->reschedule_reason,
            'archivedAt' => $contract->archived_at?->toISOString(),
            'createdAt' => $contract->created_at?->toISOString(),
            'installments' => $installments,
        ];

        if ($contract->relationLoaded('payments')) {
            $data['payments'] = $contract->payments
                ->sortByDesc('paid_at')
                ->values()
                ->map(fn ($payment) => [
                    'id' => $payment->id,
                    'amount' => $payment->amount,
                    'paidAt' => $payment->paid_at?->toISOString(),
                    'createdById' => $payment->created_by,
                    'createdByName' => $payment->creator?->full_name,
                ])
                ->all();
        }

        return $data;
    }
}
