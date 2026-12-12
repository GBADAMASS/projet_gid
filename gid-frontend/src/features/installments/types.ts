/** Module L — paiement échelonné (parcours client, écrans 64 à 67). */
import type { CountryCode } from '@/types/domain';

export type PlanId = '3m' | '6m' | '12s';
export type Score = 'A' | 'B' | 'C';
export type InstallmentStatus = 'a_venir' | 'due' | 'payee' | 'partielle' | 'en_retard';
export type SignatureMethod = 'otp' | 'signature';

export interface PaymentPlan {
  id: PlanId;
  name: string;
  count: number;
  frequency: 'mensuelle' | 'hebdomadaire';
  feeRate: number;
  minDownRate: number;
}

export interface ScoreProfile { score: Score; ceiling: number; maxInstallments: number }
export interface PenaltyRule { amount: number; graceDays: number }
export interface Availability { status: 'en_stock' | 'limite' | 'rupture'; quantity: number }

export interface ScheduleLine { n: number; dueDate: string; amount: number }

export interface Quote {
  plan: PaymentPlan;
  price: number;
  downPayment: number;
  minDownPayment: number;
  maxDownPayment: number;
  /** true si le plafond du score impose un apport supérieur au minimum du plan. */
  raisedByCeiling: boolean;
  financed: number;
  fees: number;
  totalCost: number;
  lines: ScheduleLine[];
}

export interface Installment extends ScheduleLine {
  /** Montant réglé ET validé par la comptabilité. */
  paid: number;
}

export interface Contract {
  id: string;
  country: CountryCode;
  productId: string;
  productName: string;
  planId: PlanId;
  planName: string;
  price: number;
  fees: number;
  totalCost: number;
  downPayment: { amount: number; paid: number };
  installments: Installment[];
  penalty: PenaltyRule;
  signedAt: string;
  signatureMethod: SignatureMethod;
}

export interface InstallmentView extends Installment {
  status: InstallmentStatus;
  remaining: number;
  daysLate: number;
}

export interface ContractView extends Omit<Contract, 'installments'> {
  installments: InstallmentView[];
  paidTotal: number;
  remainingTotal: number;
  progress: number;
  /** Restes des échéances arrivées à terme (aujourd'hui inclus). */
  dueNow: number;
  awaitingDownPayment: boolean;
  next?: InstallmentView;
}
