import type { CountryCode } from './domain';

export type InstallmentFrequency = 'hebdomadaire' | 'bimensuelle' | 'mensuelle';
export type InstallmentStatus = 'a_venir' | 'en_retard' | 'partiellement_payee' | 'payee';
export type CollectionStatus = 'a_traiter' | 'promesse' | 'en_cours' | 'contentieux' | 'solde';

export interface Installment {
  id: string | number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  paidAt?: string | null;
  status?: InstallmentStatus;
}

export interface PaymentPlan {
  id: string;
  clientName: string;
  dossier: string;
  country: CountryCode;
  product: string;
  totalAmount: number;
  downPayment: number;
  installmentCount: number;
  installmentAmount: number;
  frequency: InstallmentFrequency;
  startedAt: string;
  status: 'actif' | 'solde' | 'archive';
  installments: Installment[];
  archivedAt?: string;
  archiveReason?: string;
  supersededBy?: string;
  rescheduledFrom?: string;
  rescheduleReason?: string;
}

export interface AgingBalance {
  totalDue: number;
  days1To30: number;
  days31To60: number;
  days61To90: number;
  daysOver90: number;
  oldestDaysOverdue: number;
}

export interface AgingDossier {
  id: string;
  dossier: string;
  clientName: string;
  country: CountryCode;
  agencyName: string;
  agentName: string;
  installments: Installment[];
}

export interface CollectionCase {
  id: string;
  dossier: string;
  clientName: string;
  phone: string;
  country: CountryCode;
  agencyName: string;
  agentName: string;
  product: string;
  amountDue: number;
  daysOverdue: number;
  status: CollectionStatus;
  lastContactAt: string;
  promiseDate?: string;
  promiseAmount?: number;
  notes: string;
}

export interface CommissionEntry {
  id: string;
  agentName: string;
  agencyName: string;
  country: CountryCode;
  period: string;
  eligibleSales: number;
  commissionRate: number;
  paidAt?: string;
}

export interface ScoreInput {
  onTimePayments: number;
  latePayments: number;
  missedPayments: number;
}

export interface CommissionInput {
  eligibleSales: number;
  commissionRate: number;
}

export type ModuleLContractStatus = 'actif' | 'solde' | 'archive';

export interface PaymentPlanConfig {
  id: number;
  name: string;
  installmentCount: number;
  feePercent: number;
  frequency: InstallmentFrequency;
  isActive: boolean;
  countryCode: CountryCode;
  contractsCount: number;
  createdAt: string | null;
}

export interface ModuleLInstallment extends Installment {
  id: number;
  number: number;
  balance: number;
}

export interface InstallmentPaymentRecord {
  id: number;
  amount: number;
  paidAt: string;
  createdById: number;
  createdByName: string | null;
}

export interface InstallmentContractRecord {
  id: number;
  paymentPlanId: number;
  planName: string | null;
  clientId: number;
  clientName: string | null;
  dossier: string | null;
  countryCode: CountryCode;
  purchaseId: number;
  productName: string | null;
  principalAmount: number;
  feeAmount: number;
  feePercent: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  installmentCount: number;
  frequency: InstallmentFrequency;
  status: ModuleLContractStatus;
  rescheduledFromId: number | null;
  supersededById: number | null;
  rescheduleReason: string | null;
  archivedAt: string | null;
  createdAt: string | null;
  installments: ModuleLInstallment[];
  payments?: InstallmentPaymentRecord[];
}

export interface AgingApiRecord {
  contractId: string;
  clientId: string;
  clientName: string;
  dossier: string;
  countryCode: CountryCode;
  agentName: string | null;
  agencyName: string | null;
  totalDue: number;
  days1To30: number;
  days31To60: number;
  days61To90: number;
  daysOver90: number;
  oldestDaysOverdue: number;
}

export interface CollectionCaseRecord {
  id: number;
  installmentContractId: number;
  clientId: number;
  clientName: string | null;
  dossier: string | null;
  countryCode: CountryCode;
  agentName: string | null;
  agencyName: string | null;
  status: CollectionStatus;
  balance: number;
  totalAmount: number;
  promiseDate: string | null;
  promiseAmount: number | null;
  lastContactAt: string | null;
  notes: string | null;
  closedAt: string | null;
}

export interface ClientScoreRecord {
  clientId: number;
  countryCode: CountryCode;
  score: number;
  onTimeInstallments: number;
  lateInstallments: number;
  missedInstallments: number;
  computedAt: string;
}

export interface CommissionRecord {
  id: number;
  agentId: number;
  agentName: string | null;
  countryCode: CountryCode;
  periodStart: string;
  periodEnd: string;
  conversionAmount: number;
  collectionAmount: number;
  conversionCount: number;
  perConversion: number;
  eligibleSales: number;
  commissionRate: number;
  rateOnCollected: number;
  conversionCommission: number;
  collectionCommission: number;
  commissionAmount: number;
  status: 'brouillon' | 'valide' | 'paye';
  validatedAt: string | null;
  paidAt: string | null;
}

export interface ModuleLClientRecord {
  id: string;
  dossier: string;
  fullName: string;
  phone: string;
  country: CountryCode;
}

export interface ApiPage<T> {
  data: T[];
  meta: {
    currentPage: number;
    lastPage: number;
    total: number;
  };
}
