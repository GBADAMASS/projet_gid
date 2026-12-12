import type {
  AgingBalance,
  CollectionStatus,
  CommissionInput,
  Installment,
  ScoreInput,
} from '@/types/moduleL';

const DAY_IN_MS = 86_400_000;

function dayNumber(value: string | Date): number {
  const date = value instanceof Date ? value : new Date(`${value.slice(0, 10)}T00:00:00`);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_IN_MS);
}

export function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(amount)} FCFA`;
}

export function allocatePayment(installments: Installment[], amount: number): {
  installments: Installment[];
  allocatedAmount: number;
  remainingAmount: number;
} {
  if (!Number.isInteger(amount) || amount < 1) throw new RangeError('Le montant du paiement doit être un entier positif.');
  const totalOutstanding = installments.reduce((sum, installment) => sum + Math.max(0, installment.amount - installment.paidAmount), 0);
  if (amount > totalOutstanding) throw new RangeError('Le montant du paiement dépasse le solde de l’échéancier.');
  let remainingAmount = amount;
  const updated = installments.map((installment) => ({ ...installment }));
  const oldestFirst = updated
    .map((installment, index) => ({ installment, index }))
    .sort((a, b) => a.installment.dueDate.localeCompare(b.installment.dueDate));
  oldestFirst.forEach(({ installment, index }) => {
    if (remainingAmount === 0) return;
    const outstanding = Math.max(0, installment.amount - installment.paidAmount);
    const allocated = Math.min(outstanding, remainingAmount);
    remainingAmount -= allocated;
    const paidAmount = installment.paidAmount + allocated;
    updated[index] = {
      ...installment,
      paidAmount,
      ...(allocated > 0 && paidAmount >= installment.amount ? { paidAt: new Date().toISOString().slice(0, 10) } : {}),
    };
  });
  return {
    installments: updated,
    allocatedAmount: amount - remainingAmount,
    remainingAmount,
  };
}

export function agingBalance(installments: Installment[], asOf: string | Date = new Date()): AgingBalance {
  const today = dayNumber(asOf);
  const balance: AgingBalance = {
    totalDue: 0,
    days1To30: 0,
    days31To60: 0,
    days61To90: 0,
    daysOver90: 0,
    oldestDaysOverdue: 0,
  };

  installments.forEach((installment) => {
    const outstanding = Math.max(0, installment.amount - installment.paidAmount);
    const daysOverdue = today - dayNumber(installment.dueDate);
    if (outstanding === 0 || daysOverdue <= 0) return;
    balance.totalDue += outstanding;
    balance.oldestDaysOverdue = Math.max(balance.oldestDaysOverdue, daysOverdue);
    if (daysOverdue <= 30) balance.days1To30 += outstanding;
    else if (daysOverdue <= 60) balance.days31To60 += outstanding;
    else if (daysOverdue <= 90) balance.days61To90 += outstanding;
    else balance.daysOver90 += outstanding;
  });

  return balance;
}

export function computeScore(input: ScoreInput): number {
  const total = input.onTimePayments + input.latePayments + input.missedPayments;
  if (total === 0) return 0;
  return Math.round((input.onTimePayments / total) * 100);
}

const transitions: Record<CollectionStatus, CollectionStatus[]> = {
  a_traiter: ['promesse', 'en_cours', 'contentieux', 'solde'],
  promesse: ['a_traiter', 'en_cours', 'contentieux', 'solde'],
  en_cours: ['a_traiter', 'promesse', 'contentieux', 'solde'],
  contentieux: ['en_cours', 'solde'],
  solde: [],
};

export function canTransition(from: CollectionStatus, to: CollectionStatus): boolean {
  return transitions[from].includes(to);
}

export function computeCommission({ eligibleSales, commissionRate }: CommissionInput): number {
  return Math.round(Math.max(0, eligibleSales) * Math.max(0, commissionRate) / 100);
}
