<?php

namespace App\Services;

use App\Models\Installment;
use App\Models\InstallmentContract;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class InstallmentScheduleService
{
    public function create(InstallmentContract $contract, int $amount, int $count, string $frequency, User $user): void
    {
        if ($amount < $count) {
            throw ValidationException::withMessages([
                'installmentCount' => 'Le montant restant ne permet pas de créer une échéance positive pour chaque période.',
            ]);
        }

        $baseAmount = intdiv($amount, $count);
        $remainder = $amount % $count;
        $dueDate = today();

        for ($number = 1; $number <= $count; $number++) {
            $dueDate = $this->nextDueDate($dueDate, $frequency);
            Installment::create([
                'installment_contract_id' => $contract->id,
                'country_code' => $contract->country_code,
                'created_by' => $user->id,
                'installment_number' => $number,
                'due_date' => $dueDate,
                'amount' => $baseAmount + ($number === $count ? $remainder : 0),
            ]);
        }
    }

    private function nextDueDate(Carbon $date, string $frequency): Carbon
    {
        $next = $date->copy();

        return match ($frequency) {
            'hebdomadaire' => $next->addWeek(),
            'bimensuelle' => $next->addWeeks(2),
            'mensuelle' => $next->addMonthNoOverflow(),
        };
    }
}
