<?php

namespace App\Services;

use App\Models\AuditEntry;
use App\Models\CollectionCase;
use App\Models\Installment;
use App\Models\InstallmentContract;
use App\Models\InstallmentPayment;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InstallmentPaymentService
{
    public function allocate(
        InstallmentContract $contract,
        int $amount,
        User $user,
        Request $request,
        bool $updatePurchase = true,
    ): InstallmentContract {
        return DB::transaction(function () use ($contract, $amount, $user, $request, $updatePurchase) {
            $contract = InstallmentContract::query()->lockForUpdate()->findOrFail($contract->id);
            if ($contract->status !== InstallmentContract::ACTIVE) {
                throw ValidationException::withMessages(['contract' => 'Cet échéancier n’accepte plus de versements.']);
            }
            if ($amount < 1 || $amount > $contract->balanceDue()) {
                throw ValidationException::withMessages([
                    'amount' => 'Le versement doit être compris entre 1 FCFA et le solde de l’échéancier.',
                ]);
            }

            $remaining = $amount;
            $installments = Installment::query()
                ->where('installment_contract_id', $contract->id)
                ->orderBy('due_date')
                ->orderBy('installment_number')
                ->lockForUpdate()
                ->get();

            foreach ($installments as $installment) {
                $due = $installment->amount - $installment->paid_amount;
                if ($due <= 0 || $remaining <= 0) {
                    continue;
                }

                $allocated = min($due, $remaining);
                $installment->paid_amount += $allocated;
                $installment->status = $installment->paid_amount >= $installment->amount
                    ? 'payee'
                    : 'partiellement_payee';
                $installment->paid_at = $installment->status === 'payee' ? now() : null;
                $installment->save();
                $remaining -= $allocated;
            }

            if ($remaining !== 0) {
                throw ValidationException::withMessages(['amount' => 'Le montant dépasse le solde répartissable.']);
            }

            $oldPrincipalPaid = min($contract->paid_amount, $contract->principal_amount);
            $contract->paid_amount += $amount;
            $contract->status = $contract->paid_amount >= $contract->total_amount
                ? InstallmentContract::SETTLED
                : InstallmentContract::ACTIVE;
            if ($contract->status === InstallmentContract::SETTLED) {
                $contract->paid_amount = $contract->total_amount;
            }
            $contract->save();
            InstallmentPayment::create([
                'installment_contract_id' => $contract->id,
                'country_code' => $contract->country_code,
                'created_by' => $user->id,
                'amount' => $amount,
                'paid_at' => now(),
            ]);

            $principalDelta = min($contract->paid_amount, $contract->principal_amount) - $oldPrincipalPaid;
            if ($updatePurchase && $principalDelta > 0) {
                $purchase = Purchase::query()->lockForUpdate()->findOrFail($contract->purchase_id);
                if ($purchase->pending > 0 || $principalDelta > $purchase->remainingAfterPending()) {
                    throw ValidationException::withMessages([
                        'amount' => 'Des versements déclarés sont encore en attente ou le montant dépasse le principal restant.',
                    ]);
                }
                $purchase->increment('paid_validated', $principalDelta);
            }

            if ($contract->status === InstallmentContract::SETTLED) {
                CollectionCase::query()
                    ->where('installment_contract_id', $contract->id)
                    ->where('status', '!=', 'solde')
                    ->update(['status' => 'solde', 'closed_at' => now(), 'updated_at' => now()]);
            }

            AuditEntry::record(
                $user,
                'Imputation versement échéancier',
                "Contrat {$contract->id} — ".PaymentService::money($amount),
                $contract->country_code,
                $request,
            );

            return $contract->fresh(['installments', 'client', 'plan']);
        });
    }
}
