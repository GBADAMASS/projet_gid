<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Commission;
use App\Models\InstallmentContract;
use App\Models\Operation;
use App\Models\Purchase;
use App\Models\User;
use App\Support\Visibility;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ModuleLApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function asPhone(string $phone): User
    {
        $user = User::where('phone', $phone)->firstOrFail();
        Sanctum::actingAs($user);

        return $user;
    }

    private function plan(string $name = 'Échéancier test', string $country = 'TG', int $count = 2, string $fee = '0'): int
    {
        $this->asPhone('+22890007788');
        $id = $this->postJson('/api/payment-plans', [
            'name' => $name,
            'installmentCount' => $count,
            'feePercent' => $fee,
            'frequency' => 'mensuelle',
            'countryCode' => $country,
        ])->assertCreated()->json('data.id');

        return (int) $id;
    }

    private function contract(string $dossier = 'GID-TG-0151', int $count = 2): InstallmentContract
    {
        $client = Client::where('dossier', $dossier)->firstOrFail();
        $planId = $this->plan('Plan '.$dossier, $client->country, $count);
        $purchase = $client->purchases()->orderBy('id')->firstOrFail();
        $this->asPhone('+22890007788');
        $id = $this->postJson('/api/installment-contracts', [
            'clientId' => $client->id,
            'purchaseId' => $purchase->id,
            'paymentPlanId' => $planId,
        ])->assertCreated()->json('data.id');

        return InstallmentContract::with('installments')->findOrFail($id);
    }

    public function test_payment_plan_endpoints_validate_and_isolate_by_country(): void
    {
        $this->asPhone('+22890007788');
        $this->postJson('/api/payment-plans', [
            'name' => 'Plan invalide', 'installmentCount' => 1, 'feePercent' => 11,
            'frequency' => 'mensuelle', 'countryCode' => 'TG',
        ])->assertUnprocessable()->assertJsonValidationErrors(['installmentCount', 'feePercent']);

        $planId = $this->plan('Plan Togo');
        $this->patchJson("/api/payment-plans/{$planId}", [
            'installmentCount' => 4, 'feePercent' => 2.5, 'isActive' => false,
        ])->assertOk()
            ->assertJsonPath('data.installmentCount', 4)
            ->assertJsonPath('data.feePercent', 2.5)
            ->assertJsonPath('data.isActive', false);

        $nigerPlanId = $this->plan('Plan Niger', 'NE');
        $nigerClient = Client::where('dossier', 'GID-NE-0088')->firstOrFail();
        $nigerPurchase = $nigerClient->purchases()->orderBy('id')->firstOrFail();
        $this->asPhone('+22890007788');
        $this->postJson('/api/installment-contracts', [
            'clientId' => $nigerClient->id,
            'purchaseId' => $nigerPurchase->id,
            'paymentPlanId' => $nigerPlanId,
        ])->assertCreated();

        $this->asPhone('+22890001122');
        $response = $this->getJson('/api/payment-plans')->assertOk();
        $this->assertSame(['TG'], collect($response->json('data'))->pluck('countryCode')->unique()->all());
        $this->getJson('/api/installment-contracts')->assertOk()->assertJsonPath('meta.total', 0);
        $this->asPhone('+22890005566');
        $this->getJson('/api/installment-contracts')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_module_l_routes_return_not_found_for_non_numeric_ids(): void
    {
        $this->asPhone('+22890007788');
        $this->patchJson('/api/payment-plans/REC-0241', ['isActive' => false])->assertNotFound();

        $this->asPhone('+22890001122');
        $this->getJson('/api/installment-contracts/REC-0241')->assertNotFound();
        $this->postJson('/api/installment-contracts/REC-0241/payments', ['amount' => 1])->assertNotFound();
        $this->postJson('/api/installment-contracts/REC-0241/reschedule', [
            'reason' => 'Test de route',
            'installmentCount' => 2,
            'frequency' => 'mensuelle',
        ])->assertNotFound();
        $this->getJson('/api/collection-cases/REC-0241')->assertNotFound();
        $this->postJson('/api/collection-cases/REC-0241/transition', ['status' => 'a_traiter'])->assertNotFound();
        $this->postJson('/api/commissions/REC-0241/validate')->assertNotFound();
        $this->postJson('/api/commissions/REC-0241/pay')->assertNotFound();
        $this->getJson('/api/clients/REC-0241/score')->assertNotFound();
        $this->postJson('/api/clients/REC-0241/score/recalculate')->assertNotFound();
    }

    public function test_module_l_entities_are_country_isolated_and_consolidated_for_direction_and_central_admin(): void
    {
        $tgContract = $this->contract('GID-TG-0151');
        $neContract = $this->contract('GID-NE-0088');
        $tgClient = Client::findOrFail($tgContract->client_id);
        $neClient = Client::findOrFail($neContract->client_id);
        $caseIds = [];

        foreach ([
            ['+22890001122', $tgContract, $tgClient],
            ['+22790001122', $neContract, $neClient],
        ] as [$phone, $contract, $client]) {
            $this->asPhone($phone);
            $this->postJson("/api/clients/{$client->id}/score/recalculate")->assertOk();
            $caseIds[$contract->country_code] = $this->postJson('/api/collection-cases', [
                'installmentContractId' => $contract->id,
            ])->assertCreated()->json('data.id');
        }

        $this->asPhone('+22890005566');
        foreach ([
            ['TG', 1000, 2.5],
            ['NE', 2000, 3.5],
        ] as [$country, $perConversion, $rateOnCollected]) {
            $this->putJson("/api/commission-rates/{$country}", [
                'perConversion' => $perConversion,
                'rateOnCollected' => $rateOnCollected,
                'actif' => true,
            ])->assertOk();
            $client = $country === 'TG' ? $tgClient : $neClient;
            $this->postJson('/api/commissions/calculate', [
                'periodStart' => today()->subYear()->toDateString(),
                'periodEnd' => today()->toDateString(),
                'countryCode' => $country,
                'agentId' => $client->agent_id,
            ])->assertCreated();
        }

        foreach ([
            ['+22890001122', 'TG', $tgContract, $tgClient, $neContract, $neClient],
            ['+22790001122', 'NE', $neContract, $neClient, $tgContract, $tgClient],
        ] as [$phone, $country, $ownContract, $ownClient, $foreignContract, $foreignClient]) {
            $accountant = $this->asPhone($phone);
            $this->getJson('/api/payment-plans')
                ->assertOk()
                ->assertJsonPath('data.0.countryCode', $country);
            $this->getJson('/api/installment-contracts')
                ->assertOk()
                ->assertJsonPath('meta.total', 1)
                ->assertJsonPath('data.0.countryCode', $country)
                ->assertJsonCount($ownContract->installment_count, 'data.0.installments');
            $this->getJson("/api/installment-contracts/{$foreignContract->id}")->assertNotFound();
            $this->assertSame(
                0,
                Visibility::for($accountant)->installments()
                    ->where('installment_contract_id', $foreignContract->id)
                    ->count(),
            );
            $this->getJson("/api/clients/{$ownClient->id}/score")
                ->assertOk()
                ->assertJsonPath('data.countryCode', $country);
            $this->getJson("/api/clients/{$foreignClient->id}/score")->assertNotFound();
            $this->getJson('/api/collection-cases')->assertOk()->assertJsonPath('meta.total', 1);
            $foreignCaseId = $caseIds[$country === 'TG' ? 'NE' : 'TG'];
            $this->getJson("/api/collection-cases/{$foreignCaseId}")->assertNotFound();
            $this->getJson('/api/commissions')
                ->assertOk()
                ->assertJsonPath('meta.total', 1)
                ->assertJsonPath('data.0.countryCode', $country);
            $this->getJson('/api/commission-rates')->assertForbidden();
        }

        foreach (['+22890005566', '+22890007788'] as $centralPhone) {
            $this->asPhone($centralPhone);
            $this->getJson('/api/payment-plans')->assertOk()->assertJsonPath('meta.total', 2);
            $contracts = $this->getJson('/api/installment-contracts')->assertOk()->assertJsonPath('meta.total', 2);
            $this->assertCount(2, $contracts->json('data'));
            $this->getJson("/api/installment-contracts/{$tgContract->id}")->assertOk();
            $this->getJson("/api/installment-contracts/{$neContract->id}")->assertOk();
            $this->getJson("/api/clients/{$tgClient->id}/score")->assertOk();
            $this->getJson("/api/clients/{$neClient->id}/score")->assertOk();
            $this->getJson('/api/collection-cases')->assertOk()->assertJsonPath('meta.total', 2);
            $this->getJson('/api/collection-cases/'.$caseIds['TG'])->assertOk();
            $this->getJson('/api/collection-cases/'.$caseIds['NE'])->assertOk();
            $this->getJson('/api/commissions')->assertOk()->assertJsonPath('meta.total', 2);
            $this->getJson('/api/commission-rates')->assertOk()->assertJsonCount(2, 'data');
        }
    }

    public function test_installment_contract_detail_and_earliest_first_allocation(): void
    {
        $contract = $this->contract();
        $firstAmount = $contract->installments->first()->amount;
        $paidBefore = Purchase::findOrFail($contract->purchase_id)->paid_validated;
        $this->asPhone('+22890001122');

        $this->getJson("/api/installment-contracts/{$contract->id}")
            ->assertOk()
            ->assertJsonPath('data.balance', $contract->total_amount)
            ->assertJsonCount(0, 'data.payments');
        $this->getJson('/api/installment-contracts')->assertOk()->assertJsonPath('meta.total', 1);

        $accountant = User::where('phone', '+22890001122')->firstOrFail();
        $payment = $this->postJson("/api/installment-contracts/{$contract->id}/payments", [
            'amount' => $firstAmount + 7000,
        ])->assertOk()
            ->assertJsonPath('data.installments.0.paidAmount', $firstAmount)
            ->assertJsonPath('data.installments.1.paidAmount', 7000)
            ->assertJsonCount(1, 'data.payments')
            ->assertJsonPath('data.payments.0.amount', $firstAmount + 7000)
            ->assertJsonPath('data.payments.0.createdById', $accountant->id)
            ->assertJsonPath('data.payments.0.createdByName', $accountant->full_name);

        $this->assertNotEmpty($payment->json('data.payments.0.paidAt'));
        $this->assertDatabaseHas('installment_payments', [
            'installment_contract_id' => $contract->id,
            'country_code' => 'TG',
            'created_by' => $accountant->id,
            'amount' => $firstAmount + 7000,
        ]);

        $this->assertSame(
            $paidBefore + $firstAmount + 7000,
            Purchase::findOrFail($contract->purchase_id)->paid_validated,
        );
        $this->assertDatabaseHas('audit_entries', ['action' => 'Imputation versement échéancier']);

        $this->asPhone('+22790001122');
        $this->getJson("/api/installment-contracts/{$contract->id}")->assertNotFound();
    }

    public function test_aging_endpoint_calculates_four_buckets_and_isolates_countries(): void
    {
        $tgContract = $this->contract('GID-TG-0151', 4);
        $neContract = $this->contract('GID-NE-0088');
        $installments = $tgContract->installments()->orderBy('installment_number')->get();
        $daysOverdue = [12, 45, 75, 110];
        foreach ($installments as $index => $installment) {
            $installment->update([
                'due_date' => today()->subDays($daysOverdue[$index]),
                'paid_amount' => $index === 0 ? 2000 : 0,
            ]);
        }
        $neContract->installments()->orderBy('installment_number')->firstOrFail()
            ->update(['due_date' => today()->subDays(8)]);
        $expectedBuckets = [
            'days1To30' => $installments[0]->amount - 2000,
            'days31To60' => $installments[1]->amount,
            'days61To90' => $installments[2]->amount,
            'daysOver90' => $installments[3]->amount,
        ];
        $this->asPhone('+22890001122');

        $this->getJson('/api/installment-aging?countryCode=TG')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.contractId', (string) $tgContract->id)
            ->assertJsonPath('data.0.countryCode', 'TG')
            ->assertJsonPath('data.0.days1To30', $expectedBuckets['days1To30'])
            ->assertJsonPath('data.0.days31To60', $expectedBuckets['days31To60'])
            ->assertJsonPath('data.0.days61To90', $expectedBuckets['days61To90'])
            ->assertJsonPath('data.0.daysOver90', $expectedBuckets['daysOver90'])
            ->assertJsonPath('data.0.totalDue', array_sum($expectedBuckets))
            ->assertJsonPath('data.0.oldestDaysOverdue', 110);
        $this->getJson('/api/installment-aging?countryCode=NE')->assertForbidden();

        $this->asPhone('+22890003344');
        $this->getJson('/api/installment-aging?countryCode=TG')->assertOk()->assertJsonPath('meta.total', 1);
        $this->asPhone('+22890005566');
        $this->getJson('/api/installment-aging')->assertOk()->assertJsonPath('meta.total', 2);
        $this->getJson('/api/installment-aging?countryCode=NE')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.countryCode', 'NE');
    }

    public function test_regular_validated_operations_are_allocated_to_an_active_contract(): void
    {
        $contract = $this->contract();
        $client = Client::findOrFail($contract->client_id);
        $purchase = Purchase::findOrFail($contract->purchase_id);
        $this->asPhone('+22890112233');
        $operationId = $this->postJson('/api/operations', [
            'clientId' => $client->id,
            'purchaseId' => $purchase->id,
            'amount' => 5000,
            'method' => 'especes',
            'receiptNumber' => 'MODL-5001',
        ])->assertCreated()->json('data.id');

        $this->asPhone('+22890001122');
        $this->postJson("/api/operations/{$operationId}/validate")->assertOk();
        $this->assertSame(5000, $contract->fresh()->paid_amount);
        $this->assertSame(5000, $contract->installments()->orderBy('installment_number')->value('paid_amount'));
    }

    public function test_rescheduling_requires_a_reason_and_archives_the_old_contract(): void
    {
        $contract = $this->contract();
        $this->asPhone('+22890001122');
        $this->postJson("/api/installment-contracts/{$contract->id}/reschedule", [
            'installmentCount' => 4,
        ])->assertUnprocessable()->assertJsonValidationErrors('reason');

        $newId = $this->postJson("/api/installment-contracts/{$contract->id}/reschedule", [
            'reason' => 'Baisse temporaire de revenus',
            'installmentCount' => 4,
            'frequency' => 'bimensuelle',
        ])->assertCreated()
            ->assertJsonPath('data.installmentCount', 4)
            ->json('data.id');

        $this->assertSame('archive', $contract->fresh()->status);
        $this->assertSame((int) $newId, $contract->fresh()->superseded_by_id);
        $this->assertSame($contract->total_amount, InstallmentContract::findOrFail($newId)->total_amount);
        $this->assertDatabaseHas('installment_contracts', ['id' => $contract->id, 'status' => 'archive']);
        $this->assertDatabaseHas('audit_entries', [
            'action' => 'Rééchelonnement échéancier',
            'target' => "Contrat {$contract->id} archivé au profit de {$newId} — motif : Baisse temporaire de revenus",
            'country' => 'TG',
        ]);
    }

    public function test_collection_case_transitions_and_detail_endpoint(): void
    {
        $contract = $this->contract();
        $this->asPhone('+22890001122');
        $caseId = $this->postJson('/api/collection-cases', [
            'installmentContractId' => $contract->id,
            'notes' => 'Premier appel de suivi',
        ])->assertCreated()->assertJsonPath('data.status', 'a_traiter')->json('data.id');

        $this->getJson('/api/collection-cases')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson("/api/collection-cases/{$caseId}")->assertOk()->assertJsonPath('data.id', $caseId);
        $this->postJson("/api/collection-cases/{$caseId}/transition", ['status' => 'solde'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->postJson("/api/collection-cases/{$caseId}/transition", [
            'status' => 'promesse',
            'promiseDate' => today()->addDay()->toDateString(),
            'promiseAmount' => 10000,
        ])->assertOk()->assertJsonPath('data.status', 'promesse');
        $this->postJson("/api/collection-cases/{$caseId}/transition", [
            'status' => 'contentieux',
        ])->assertOk()->assertJsonPath('data.status', 'contentieux');

        $this->postJson("/api/installment-contracts/{$contract->id}/payments", [
            'amount' => $contract->balanceDue(),
        ])->assertOk();
        $this->assertSame('solde', $this->getJson("/api/collection-cases/{$caseId}")->json('data.status'));
    }

    public function test_client_score_can_be_read_and_recalculated(): void
    {
        $contract = $this->contract();
        $installment = $contract->installments->first();
        $installment->update(['due_date' => today()->subDay(), 'status' => 'a_venir']);
        $this->asPhone('+22890001122');
        $clientId = $contract->client_id;

        $this->getJson("/api/clients/{$clientId}/score")->assertOk()->assertExactJson(['data' => null]);
        $this->postJson("/api/clients/{$clientId}/score/recalculate")
            ->assertOk()
            ->assertJsonPath('data.score', 0)
            ->assertJsonPath('data.missedInstallments', 1);
        $this->getJson("/api/clients/{$clientId}/score")->assertOk()->assertJsonPath('data.score', 0);
    }

    public function test_commission_calculation_validation_and_payment_lifecycle(): void
    {
        $agent = User::where('phone', '+22890112233')->firstOrFail();
        $start = today()->subMonths(7)->toDateString();
        $end = today()->addDay()->toDateString();
        $conversionAmount = (int) Purchase::query()
            ->whereBetween('started_at', [$start, $end])
            ->whereHas('client', fn ($clients) => $clients
                ->where('agent_id', $agent->id)
                ->where('country', 'TG'))
            ->sum('price');
        $conversionCount = Purchase::query()
            ->whereBetween('started_at', [$start, $end])
            ->whereHas('client', fn ($clients) => $clients
                ->where('agent_id', $agent->id)
                ->where('country', 'TG'))
            ->count();
        $collections = (int) Operation::query()
            ->where('agent_id', $agent->id)
            ->where('country', 'TG')
            ->where('validation', 'valide')
            ->whereBetween('validated_at', ["{$start} 00:00:00", "{$end} 23:59:59"])
            ->sum('amount');
        $eligibleSales = $conversionAmount + $collections;
        $perConversion = 3000;
        $rateOnCollected = 2.5;
        $expectedCollectionCommission = (int) round($collections * $rateOnCollected / 100);
        $expectedCommission = $conversionCount * $perConversion + $expectedCollectionCommission;
        $this->asPhone('+22890005566');
        $this->postJson('/api/commissions/calculate', [
            'periodStart' => $start,
            'periodEnd' => $end,
            'agentId' => $agent->id,
            'countryCode' => 'TG',
        ])->assertUnprocessable()->assertJsonValidationErrors('countryCode');
        $this->putJson('/api/commission-rates/TG', [
            'perConversion' => $perConversion,
            'rateOnCollected' => 100.01,
            'actif' => false,
        ])->assertUnprocessable()->assertJsonValidationErrors('rateOnCollected');
        $this->putJson('/api/commission-rates/TG', [
            'perConversion' => $perConversion,
            'rateOnCollected' => $rateOnCollected,
            'actif' => false,
        ])->assertOk();
        $this->assertDatabaseHas('audit_entries', [
            'action' => 'Création barème de commission',
            'country' => 'TG',
        ]);
        $this->postJson('/api/commissions/calculate', [
            'periodStart' => $start,
            'periodEnd' => $end,
            'agentId' => $agent->id,
            'countryCode' => 'TG',
        ])->assertUnprocessable()->assertJsonValidationErrors('countryCode');
        $this->putJson('/api/commission-rates/TG', [
            'perConversion' => $perConversion,
            'rateOnCollected' => $rateOnCollected,
            'actif' => true,
        ])->assertOk();
        $this->assertDatabaseHas('audit_entries', [
            'action' => 'Modification barème de commission',
            'country' => 'TG',
        ]);
        $this->getJson('/api/commission-rates')->assertOk()->assertJsonPath('data.0.countryCode', 'TG');
        $commissionId = $this->postJson('/api/commissions/calculate', [
            'periodStart' => $start,
            'periodEnd' => $end,
            'agentId' => $agent->id,
            'countryCode' => 'TG',
        ])->assertCreated()
            ->assertJsonPath('data.0.status', Commission::DRAFT)
            ->assertJsonPath('data.0.conversionAmount', $conversionAmount)
            ->assertJsonPath('data.0.collectionAmount', $collections)
            ->assertJsonPath('data.0.conversionCount', $conversionCount)
            ->assertJsonPath('data.0.perConversion', $perConversion)
            ->assertJsonPath('data.0.eligibleSales', $eligibleSales)
            ->assertJsonPath('data.0.commissionRate', $rateOnCollected)
            ->assertJsonPath('data.0.rateOnCollected', $rateOnCollected)
            ->assertJsonPath('data.0.collectionCommission', $expectedCollectionCommission)
            ->assertJsonPath('data.0.commissionAmount', $expectedCommission)
            ->json('data.0.id');
        $this->getJson('/api/commissions')->assertOk()->assertJsonPath('meta.total', 1);

        $this->asPhone('+22890001122');
        $this->postJson("/api/commissions/{$commissionId}/validate")
            ->assertOk()->assertJsonPath('data.status', Commission::VALIDATED);
        $this->postJson("/api/commissions/{$commissionId}/pay")
            ->assertOk()->assertJsonPath('data.status', Commission::PAID);
    }

    public function test_module_l_routes_require_the_expected_roles(): void
    {
        $this->asPhone('+22890112233');
        $this->getJson('/api/payment-plans')->assertForbidden();
        $this->getJson('/api/installment-aging')->assertForbidden();
        $this->postJson('/api/commissions/calculate', [])->assertForbidden();
        $this->getJson('/api/commission-rates')->assertForbidden();
        $this->putJson('/api/commission-rates/TG', [])->assertForbidden();
    }
}
