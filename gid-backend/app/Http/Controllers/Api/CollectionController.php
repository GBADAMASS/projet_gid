<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEntry;
use App\Models\CollectionCase;
use App\Models\InstallmentContract;
use App\Support\Visibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CollectionController extends Controller
{
    public function show(Request $request, string $id): JsonResponse
    {
        $case = Visibility::for($request->user())->collectionCases()
            ->with(['client.agent', 'client.agency', 'contract.installments'])
            ->findOrFail($id);

        return response()->json(['data' => $this->present($case)]);
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'countryCode' => ['sometimes', 'in:TG,NE,ML'],
            'status' => ['sometimes', Rule::in(CollectionCase::STATUSES)],
            'search' => ['sometimes', 'string', 'max:120'],
            'overdue' => ['sometimes', 'boolean'],
            'perPage' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $visibility = Visibility::for($request->user());
        $query = $visibility->collectionCases()->with([
            'client.agent', 'client.agency', 'contract.installments',
        ]);
        if ($request->filled('countryCode')) {
            $visibility->assertCountry((string) $request->input('countryCode'));
            $query->where('country_code', $request->input('countryCode'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('search')) {
            $search = '%'.$request->input('search').'%';
            $query->whereHas('client', fn ($clients) => $clients
                ->where('full_name', 'like', $search)
                ->orWhere('dossier', 'like', $search));
        }
        if ($request->boolean('overdue')) {
            $query->whereHas('contract.installments', fn ($installments) => $installments
                ->whereColumn('paid_amount', '<', 'amount')
                ->whereDate('due_date', '<', today()));
        }
        $cases = $query->orderByDesc('updated_at')
            ->paginate(max(1, min((int) $request->input('perPage', 50), 100)));

        return response()->json([
            'data' => $cases->getCollection()->map(fn (CollectionCase $case) => $this->present($case)),
            'meta' => ['currentPage' => $cases->currentPage(), 'lastPage' => $cases->lastPage(), 'total' => $cases->total()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'installmentContractId' => ['required', 'integer'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
        $visibility = Visibility::for($request->user());
        $case = DB::transaction(function () use ($visibility, $data, $request) {
            $contract = $visibility->installmentContracts()
                ->with('client')
                ->lockForUpdate()
                ->findOrFail($data['installmentContractId']);
            if ($contract->status !== InstallmentContract::ACTIVE || $contract->balanceDue() === 0) {
                throw ValidationException::withMessages(['installmentContractId' => 'Seul un échéancier actif et impayé peut ouvrir un dossier.']);
            }
            if ($visibility->collectionCases()->where('installment_contract_id', $contract->id)->lockForUpdate()->first()) {
                throw ValidationException::withMessages(['installmentContractId' => 'Un dossier de recouvrement existe déjà pour cet échéancier.']);
            }
            $case = CollectionCase::create([
                'installment_contract_id' => $contract->id,
                'client_id' => $contract->client_id,
                'country_code' => $contract->country_code,
                'created_by' => $request->user()->id,
                'status' => 'a_traiter',
                'notes' => $data['notes'] ?? null,
            ]);
            AuditEntry::record(
                $request->user(),
                'Ouverture dossier recouvrement',
                "Dossier {$case->id} — {$contract->client->dossier}",
                $contract->country_code,
                $request,
            );

            return $case;
        });

        return response()->json(['data' => $this->present($case->load(['client.agent', 'client.agency', 'contract.installments']))], 201);
    }

    public function transition(Request $request, string $id): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(CollectionCase::STATUSES)],
            'promiseDate' => ['required_if:status,promesse', 'nullable', 'date', 'after_or_equal:today'],
            'promiseAmount' => ['required_if:status,promesse', 'nullable', 'integer', 'min:1'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ], [
            'promiseDate.required_if' => 'La date de promesse est obligatoire.',
            'promiseAmount.required_if' => 'Le montant promis est obligatoire.',
        ]);
        $case = Visibility::for($request->user())->collectionCases()
            ->with('contract')
            ->findOrFail($id);

        $case = DB::transaction(function () use ($case, $data, $request) {
            $contract = InstallmentContract::query()
                ->lockForUpdate()
                ->findOrFail($case->installment_contract_id);
            $case = CollectionCase::query()->lockForUpdate()->findOrFail($case->id);
            $case->setRelation('contract', $contract);
            if (! $case->canTransitionTo($data['status'])) {
                throw ValidationException::withMessages(['status' => 'Cette transition de recouvrement n’est pas autorisée.']);
            }
            if ($data['status'] === 'solde' && $case->contract->status !== InstallmentContract::SETTLED) {
                throw ValidationException::withMessages(['status' => 'Le dossier ne peut être soldé qu’après règlement complet de l’échéancier.']);
            }
            if ($data['status'] === 'promesse' && $data['promiseAmount'] > $case->contract->balanceDue()) {
                throw ValidationException::withMessages(['promiseAmount' => 'Le montant promis dépasse le solde de l’échéancier.']);
            }
            $oldStatus = $case->status;
            $case->status = $data['status'];
            if ($data['status'] === 'promesse') {
                $case->promise_date = $data['promiseDate'];
                $case->promise_amount = $data['promiseAmount'];
            }
            if (array_key_exists('notes', $data)) {
                $case->notes = $data['notes'];
            }
            $case->last_contact_at = now();
            $case->closed_at = $data['status'] === 'solde' ? now() : null;
            $case->save();
            AuditEntry::record(
                $request->user(),
                'Transition recouvrement',
                "Dossier {$case->id} : {$oldStatus} → {$case->status}",
                $case->country_code,
                $request,
            );

            return $case;
        });

        return response()->json(['data' => $this->present($case->load(['client.agent', 'client.agency', 'contract.installments']))]);
    }

    private function present(CollectionCase $case): array
    {
        $contract = $case->contract;

        return [
            'id' => $case->id,
            'installmentContractId' => $case->installment_contract_id,
            'clientId' => $case->client_id,
            'clientName' => $case->client?->full_name,
            'dossier' => $case->client?->dossier,
            'countryCode' => $case->country_code,
            'agentName' => $case->client?->agent?->full_name,
            'agencyName' => $case->client?->agency?->name,
            'status' => $case->status,
            'balance' => $contract?->balanceDue(),
            'totalAmount' => $contract?->total_amount,
            'promiseDate' => $case->promise_date?->toDateString(),
            'promiseAmount' => $case->promise_amount,
            'lastContactAt' => $case->last_contact_at?->toISOString(),
            'notes' => $case->notes,
            'closedAt' => $case->closed_at?->toISOString(),
        ];
    }
}
