/**
 * Simulation de démonstration, hors des composants React.
 * Les montants définitifs (frais, arrondis, statuts, plafond) seront calculés par le serveur :
 * seul `service.ts` appelle ce fichier.
 */
import { PLANS } from './mockData';
import type {
  Contract, ContractView, InstallmentStatus, InstallmentView, PaymentPlan, Quote, ScheduleLine, ScoreProfile,
} from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso: string, days: number) => {
  const d = parse(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
};

/** Même quantième les mois suivants ; ramené au dernier jour si le mois est plus court. */
export const addMonths = (iso: string, months: number) => {
  const d = parse(iso);
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate();
  return toIso(new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last)));
};

const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
const ceil1000 = (n: number) => Math.ceil(n / 1000) * 1000;

export const plansFor = (profile: ScoreProfile) => PLANS.filter((p) => p.count <= profile.maxInstallments);

export function buildQuote(price: number, plan: PaymentPlan, profile: ScoreProfile, start: string, wanted?: number): Quote {
  const planMin = ceil1000(price * plan.minDownRate);
  const minDownPayment = Math.max(planMin, ceil1000(price - profile.ceiling));
  const maxDownPayment = Math.max(minDownPayment, Math.floor((price * 0.8) / 1000) * 1000);
  const asked = wanted !== undefined && Number.isFinite(wanted) ? Math.round(wanted) : minDownPayment;
  const downPayment = Math.min(maxDownPayment, Math.max(minDownPayment, asked));

  const financed = price - downPayment;
  const fees = Math.round(financed * plan.feeRate);
  const toRepay = financed + fees;
  // Échéances arrondies à 5 FCFA ; la dernière absorbe le reste pour que la somme soit exacte.
  const base = Math.floor(toRepay / plan.count / 5) * 5;
  const lines: ScheduleLine[] = Array.from({ length: plan.count }, (_, i) => ({
    n: i + 1,
    dueDate: plan.frequency === 'mensuelle' ? addMonths(start, i + 1) : addDays(start, 7 * (i + 1)),
    amount: i === plan.count - 1 ? toRepay - base * (plan.count - 1) : base,
  }));

  return {
    plan, price, downPayment, minDownPayment, maxDownPayment,
    raisedByCeiling: minDownPayment > planMin,
    financed, fees, totalCost: price + fees, lines,
  };
}

export function statusOf(amount: number, paid: number, dueDate: string, today: string): InstallmentStatus {
  if (paid >= amount) return 'payee';
  if (paid > 0) return 'partielle';
  if (dueDate < today) return 'en_retard';
  return dueDate === today ? 'due' : 'a_venir';
}

export function toView(c: Contract, today: string): ContractView {
  const installments: InstallmentView[] = c.installments.map((i) => ({
    ...i,
    status: statusOf(i.amount, i.paid, i.dueDate, today),
    remaining: Math.max(0, i.amount - i.paid),
    daysLate: i.paid < i.amount ? Math.max(0, daysBetween(i.dueDate, today)) : 0,
  }));
  const paidTotal = c.downPayment.paid + installments.reduce((s, i) => s + i.paid, 0);
  return {
    ...c,
    installments,
    paidTotal,
    remainingTotal: c.totalCost - paidTotal,
    progress: Math.round((paidTotal / c.totalCost) * 100),
    dueNow: installments.filter((i) => i.dueDate <= today).reduce((s, i) => s + i.remaining, 0),
    awaitingDownPayment: c.downPayment.paid < c.downPayment.amount,
    // Un versement s'impute sur l'échéance non soldée la plus ancienne.
    next: installments.find((i) => i.remaining > 0),
  };
}
