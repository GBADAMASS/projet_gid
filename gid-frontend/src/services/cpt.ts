/* Module CPT - Comptabilité complète - Service API */

import { api } from '@/lib/api';
import type {
  Account, Journal, Tax, FiscalYear, Period, Partner, Move, Invoice, PaymentBatch,
  Reconciliation, BankAccount, BankStatement, Asset, AnalyticAccount, Budget, ExchangeRate, OcrDocument,
  AccountCreate, AccountUpdate, JournalCreate, TaxCreate, FiscalYearCreate, PeriodCreate,
  PartnerCreate, MoveCreate, InvoiceCreate, PaymentBatchCreate, AssetCreate, BudgetCreate, ExchangeRateCreate
} from '@/types/cpt';

export const accountService = {
  list: () => api<Account[]>('/api/v1/cpt/accounts'),
  get: (id: string) => api<Account>(`/api/v1/cpt/accounts/${id}`),
  create: (data: AccountCreate) =>
    api<Account>('/api/v1/cpt/accounts', { method: 'POST', body: data }),
  update: (id: string, data: AccountUpdate) =>
    api<Account>(`/api/v1/cpt/accounts/${id}`, { method: 'PATCH', body: data }),
  delete: (id: string) =>
    api<void>(`/api/v1/cpt/accounts/${id}`, { method: 'DELETE' }),
};

export const journalService = {
  list: () => api<Journal[]>('/api/v1/cpt/journals'),
  get: (id: string) => api<Journal>(`/api/v1/cpt/journals/${id}`),
  create: (data: JournalCreate) =>
    api<Journal>('/api/v1/cpt/journals', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; compte_defaut_id?: string }) =>
    api<Journal>(`/api/v1/cpt/journals/${id}`, { method: 'PATCH', body: data }),
  delete: (id: string) =>
    api<void>(`/api/v1/cpt/journals/${id}`, { method: 'DELETE' }),
};

export const taxService = {
  list: () => api<Tax[]>('/api/v1/cpt/taxes'),
  get: (id: string) => api<Tax>(`/api/v1/cpt/taxes/${id}`),
  create: (data: TaxCreate) =>
    api<Tax>('/api/v1/cpt/taxes', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; taux?: number }) =>
    api<Tax>(`/api/v1/cpt/taxes/${id}`, { method: 'PATCH', body: data }),
  delete: (id: string) =>
    api<void>(`/api/v1/cpt/taxes/${id}`, { method: 'DELETE' }),
};

export const fiscalYearService = {
  list: () => api<FiscalYear[]>('/api/v1/cpt/fiscal-years'),
  get: (id: string) => api<FiscalYear>(`/api/v1/cpt/fiscal-years/${id}`),
  create: (data: FiscalYearCreate) =>
    api<FiscalYear>('/api/v1/cpt/fiscal-years', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string }) =>
    api<FiscalYear>(`/api/v1/cpt/fiscal-years/${id}`, { method: 'PATCH', body: data }),
};

export const periodService = {
  list: (fiscalYearId?: string) =>
    api<Period[]>(fiscalYearId ? `/api/v1/cpt/periods?fiscal_year_id=${fiscalYearId}` : '/api/v1/cpt/periods'),
  get: (id: string) => api<Period>(`/api/v1/cpt/periods/${id}`),
  create: (data: PeriodCreate) =>
    api<Period>('/api/v1/cpt/periods', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string }) =>
    api<Period>(`/api/v1/cpt/periods/${id}`, { method: 'PATCH', body: data }),
};

export const partnerService = {
  list: () => api<Partner[]>('/api/v1/cpt/partners'),
  get: (id: string) => api<Partner>(`/api/v1/cpt/partners/${id}`),
  create: (data: PartnerCreate) =>
    api<Partner>('/api/v1/cpt/partners', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; nif?: string }) =>
    api<Partner>(`/api/v1/cpt/partners/${id}`, { method: 'PATCH', body: data }),
};

export const moveService = {
  list: (periodId?: string) =>
    api<Move[]>(periodId ? `/api/v1/cpt/moves?period_id=${periodId}` : '/api/v1/cpt/moves'),
  get: (id: string) => api<Move>(`/api/v1/cpt/moves/${id}`),
  create: (data: MoveCreate) =>
    api<Move>('/api/v1/cpt/moves', { method: 'POST', body: data }),
  validate: (id: string) =>
    api<Move>(`/api/v1/cpt/moves/${id}/validate`, { method: 'POST' }),
};

export const postingRuleService = {
  list: () => api<any[]>('/api/v1/cpt/posting-rules'),
  get: (id: string) => api<any>(`/api/v1/cpt/posting-rules/${id}`),
  create: (data: { evenement: string; journal_id: string; compte_debit_id: string; compte_credit_id: string; family_id?: string }) =>
    api<any>('/api/v1/cpt/posting-rules', { method: 'POST', body: data }),
  update: (id: string, data: { actif?: boolean }) =>
    api<any>(`/api/v1/cpt/posting-rules/${id}`, { method: 'PATCH', body: data }),
};

export const invoiceService = {
  list: (partnerId?: string) =>
    api<Invoice[]>(partnerId ? `/api/v1/cpt/invoices?partner_id=${partnerId}` : '/api/v1/cpt/invoices'),
  get: (id: string) => api<Invoice>(`/api/v1/cpt/invoices/${id}`),
  create: (data: InvoiceCreate) =>
    api<Invoice>('/api/v1/cpt/invoices', { method: 'POST', body: data }),
  validate: (id: string) =>
    api<Invoice>(`/api/v1/cpt/invoices/${id}/validate`, { method: 'POST' }),
};

export const paymentBatchService = {
  list: () => api<PaymentBatch[]>('/api/v1/cpt/payment-batches'),
  get: (id: string) => api<PaymentBatch>(`/api/v1/cpt/payment-batches/${id}`),
  create: (data: PaymentBatchCreate) =>
    api<PaymentBatch>('/api/v1/cpt/payment-batches', { method: 'POST', body: data }),
  validate: (id: string) =>
    api<PaymentBatch>(`/api/v1/cpt/payment-batches/${id}/validate`, { method: 'POST' }),
};

export const reconciliationService = {
  list: () => api<Reconciliation[]>('/api/v1/cpt/reconciliations'),
  get: (id: string) => api<Reconciliation>(`/api/v1/cpt/reconciliations/${id}`),
  create: (data: { partner_id?: string; account_id: string; date: string; type: string }) =>
    api<Reconciliation>('/api/v1/cpt/reconciliations', { method: 'POST', body: data }),
};

export const bankAccountService = {
  list: () => api<BankAccount[]>('/api/v1/cpt/bank-accounts'),
  get: (id: string) => api<BankAccount>(`/api/v1/cpt/bank-accounts/${id}`),
  create: (data: { nom: string; iban: string; journal_id: string; devise?: string }) =>
    api<BankAccount>('/api/v1/cpt/bank-accounts', { method: 'POST', body: data }),
};

export const bankStatementService = {
  list: (bankAccountId?: string) =>
    api<BankStatement[]>(bankAccountId ? `/api/v1/cpt/bank-statements?bank_account_id=${bankAccountId}` : '/api/v1/cpt/bank-statements'),
  get: (id: string) => api<BankStatement>(`/api/v1/cpt/bank-statements/${id}`),
  create: (data: { bank_account_id: string; debut: string; fin: string; solde_debut: number; solde_fin: number }) =>
    api<BankStatement>('/api/v1/cpt/bank-statements', { method: 'POST', body: data }),
};

export const assetService = {
  list: () => api<Asset[]>('/api/v1/cpt/assets'),
  get: (id: string) => api<Asset>(`/api/v1/cpt/assets/${id}`),
  create: (data: AssetCreate) =>
    api<Asset>('/api/v1/cpt/assets', { method: 'POST', body: data }),
};

export const analyticAccountService = {
  list: () => api<AnalyticAccount[]>('/api/v1/cpt/analytic-accounts'),
  get: (id: string) => api<AnalyticAccount>(`/api/v1/cpt/analytic-accounts/${id}`),
  create: (data: { code: string; nom: string; parent_id?: string; agency_id?: string }) =>
    api<AnalyticAccount>('/api/v1/cpt/analytic-accounts', { method: 'POST', body: data }),
};

export const budgetService = {
  list: (fiscalYearId?: string) =>
    api<Budget[]>(fiscalYearId ? `/api/v1/cpt/budgets?fiscal_year_id=${fiscalYearId}` : '/api/v1/cpt/budgets'),
  get: (id: string) => api<Budget>(`/api/v1/cpt/budgets/${id}`),
  create: (data: BudgetCreate) =>
    api<Budget>('/api/v1/cpt/budgets', { method: 'POST', body: data }),
};

export const exchangeRateService = {
  list: () => api<ExchangeRate[]>('/api/v1/cpt/exchange-rates'),
  get: (id: string) => api<ExchangeRate>(`/api/v1/cpt/exchange-rates/${id}`),
  create: (data: ExchangeRateCreate) =>
    api<ExchangeRate>('/api/v1/cpt/exchange-rates', { method: 'POST', body: data }),
};

export const ocrDocumentService = {
  get: (id: string) => api<OcrDocument>(`/api/v1/cpt/ocr-documents/${id}`),
  create: (data: { fichier: string; type: string }) =>
    api<OcrDocument>('/api/v1/cpt/ocr-documents', { method: 'POST', body: data }),
};
