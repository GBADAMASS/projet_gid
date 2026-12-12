<?php

namespace App\Services;

use App\Models\AuditEntry;
use App\Models\Client;
use App\Models\ClientNotification;
use App\Models\InstallmentContract;
use App\Models\Operation;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cycle de vie d'un paiement :
 *   déclaré par l'agent (pending += montant)
 *   → validé par la comptabilité (pending -= montant, paid_validated += montant, client notifié)
 *   → ou rejeté avec motif (pending -= montant, portefeuille inchangé).
 */
class PaymentService
{
    public function __construct(
        private readonly Request $request,
        private readonly InstallmentPaymentService $installmentPayments,
    ) {}

    /**
     * Enregistre un paiement saisi par un agent (en ligne, ou rejoué depuis la file hors ligne).
     * Idempotent sur `uuid` : un paiement déjà reçu est renvoyé tel quel.
     *
     * @param  array{uuid?:string, clientId:string|int, purchaseId:string|int, amount:int, method:string, receiptNumber:string, capturedAt?:string}  $data
     */
    public function declare(User $agent, array $data): Operation
    {
        if (! empty($data['uuid']) && ($existing = Operation::where('uuid', $data['uuid'])->first())) {
            return $existing;
        }

        return DB::transaction(function () use ($agent, $data) {
            $client = Client::where('id', $data['clientId'])->where('agent_id', $agent->id)->first();
            if (! $client) {
                throw ValidationException::withMessages(['clientId' => 'Ce client ne vous est pas affecté.']);
            }
            $purchase = $client->purchases()->lockForUpdate()->find($data['purchaseId']);
            if (! $purchase) {
                throw ValidationException::withMessages(['purchaseId' => 'Achat introuvable pour ce client.']);
            }

            $amount = (int) $data['amount'];
            if ($amount > $purchase->remainingAfterPending()) {
                throw ValidationException::withMessages([
                    'amount' => 'Le montant dépasse le solde restant ('.number_format($purchase->remainingAfterPending(), 0, ',', ' ').' FCFA, déclarations en attente comprises).',
                ]);
            }
            $receipt = trim($data['receiptNumber']);
            if (Operation::receiptUsed($client->country, $receipt)) {
                throw ValidationException::withMessages(['receiptNumber' => 'Ce numéro de reçu a déjà été utilisé.']);
            }

            $capturedAt = isset($data['capturedAt']) ? Carbon::parse($data['capturedAt']) : now();
            if ($capturedAt->isFuture()) {
                $capturedAt = now();
            }

            $op = Operation::create([
                'uuid' => $data['uuid'] ?? null,
                'receipt_number' => $receipt,
                'client_id' => $client->id,
                'purchase_id' => $purchase->id,
                'agent_id' => $agent->id,
                'agency_id' => $client->agency_id,
                'country' => $client->country,
                'amount' => $amount,
                'method' => $data['method'],
                'captured_at' => $capturedAt,
                'synced_at' => now(),
                'sync' => 'synchronise',
                'validation' => 'en_attente',
            ]);
            $purchase->increment('pending', $amount);
            $agent->forceFill(['last_seen_at' => now(), 'online' => true])->save();

            AuditEntry::record($agent, 'Saisie paiement', "Reçu {$receipt} — ".self::money($amount)." ({$client->dossier})", $client->country, $this->request);

            return $op;
        });
    }

    public function validate(User $accountant, Operation $op): Operation
    {
        return DB::transaction(function () use ($accountant, $op) {
            $op = Operation::lockForUpdate()->findOrFail($op->id);
            $this->assertPending($op);

            $op->update(['validation' => 'valide', 'validated_by' => $accountant->id, 'validated_at' => now()]);
            $purchase = $op->purchase()->lockForUpdate()->first();
            $purchase->update([
                'pending' => max(0, $purchase->pending - $op->amount),
                'paid_validated' => min($purchase->price, $purchase->paid_validated + $op->amount),
            ]);
            $contract = InstallmentContract::query()
                ->where('purchase_id', $purchase->id)
                ->where('country_code', $op->country)
                ->where('status', InstallmentContract::ACTIVE)
                ->lockForUpdate()
                ->first();
            if ($contract) {
                $this->installmentPayments->allocate($contract, $op->amount, $accountant, $this->request, false);
            }

            if ($userId = $op->client->user_id) {
                ClientNotification::create([
                    'user_id' => $userId, 'kind' => 'validation', 'at' => now(),
                    'title' => 'Paiement validé',
                    'body' => 'Votre versement de '.self::money($op->amount)." (reçu {$op->receipt_number}) a été validé.",
                ]);
            }
            AuditEntry::record($accountant, 'Validation opération', "Reçu {$op->receipt_number} — ".self::money($op->amount), $op->country, $this->request);

            return $op->fresh('validator');
        });
    }

    public function reject(User $accountant, Operation $op, string $reason, ?string $comment): Operation
    {
        return DB::transaction(function () use ($accountant, $op, $reason, $comment) {
            $op = Operation::lockForUpdate()->findOrFail($op->id);
            $this->assertPending($op);

            $op->update([
                'validation' => 'rejete', 'validated_by' => $accountant->id, 'validated_at' => now(),
                'reject_reason' => $reason, 'comment' => $comment,
            ]);
            $purchase = $op->purchase()->lockForUpdate()->first();
            $purchase->update(['pending' => max(0, $purchase->pending - $op->amount)]);

            AuditEntry::record($accountant, 'Rejet opération', "Reçu {$op->receipt_number} — motif : {$reason}", $op->country, $this->request);

            return $op->fresh('validator');
        });
    }

    private function assertPending(Operation $op): void
    {
        if ($op->validation !== 'en_attente') {
            throw ValidationException::withMessages(['operation' => 'Cette opération a déjà été traitée.']);
        }
        if ($op->sync !== 'synchronise') {
            throw ValidationException::withMessages(['operation' => 'Opération pas encore synchronisée : validation impossible.']);
        }
    }

    public static function money(int $n): string
    {
        return number_format($n, 0, ',', ' ').' FCFA';
    }
}
