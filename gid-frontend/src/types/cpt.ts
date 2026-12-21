/* Module CPT - Comptabilité complète - Types TypeScript */

export interface Account {
  id: string;
  code: string;
  libelle: string;
  account_type: string;
  parent_id: string | null;
  lettrable: boolean;
  devise: string;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

export interface Journal {
  id: string;
  code: string;
  nom: string;
  journal_type: string;
  compte_defaut_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tax {
  id: string;
  code: string;
  nom: string;
  taux: number;
  tax_type: string;
  compte_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface FiscalYear {
  id: string;
  code: string;
  debut: string;
  fin: string;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface Period {
  id: string;
  fiscal_year_id: string;
  debut: string;
  fin: string;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  code: string;
  nom: string;
  partner_type: string;
  client_id: string | null;
  compte_client_id: string | null;
  compte_fournisseur_id: string | null;
  nif: string | null;
  created_at: string;
  updated_at: string;
}

export interface Move {
  id: string;
  numero: string;
  journal_id: string;
  period_id: string;
  date_comptable: string;
  libelle: string;
  etat: string;
  source_type: string | null;
  evenement: string | null;
  source_id: string | null;
  extourne_de_id: string | null;
  devise: string;
  created_at: string;
  updated_at: string;
}

export interface MoveLine {
  id: string;
  move_id: string;
  account_id: string;
  partner_id: string | null;
  debit: number;
  credit: number;
  devise: string;
  montant_devise: number;
  taux: number;
  analytic_id: string | null;
  tax_id: string | null;
  echeance: string | null;
  lettrage_id: string | null;
}

export interface PostingRule {
  id: string;
  evenement: string;
  journal_id: string;
  compte_debit_id: string;
  compte_credit_id: string;
  family_id: string | null;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  numero: string;
  invoice_type: string;
  partner_id: string;
  sale_id: string | null;
  purchase_order_id: string | null;
  goods_receipt_id: string | null;
  date_facture: string;
  echeance: string | null;
  statut: string;
  total_ht: number;
  total_taxe: number;
  total_ttc: number;
  move_id: string | null;
  origine_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceLine {
  id: string;
  invoice_id: string;
  article_id: string | null;
  libelle: string;
  quantite: number;
  prix_unitaire: number;
  tax_id: string | null;
  total: number;
}

export interface PaymentBatch {
  id: string;
  numero: string;
  journal_id: string;
  batch_type: string;
  payment_date: string;
  statut: string;
  total: number;
  created_at: string;
  updated_at: string;
}

export interface PaymentBatchLine {
  id: string;
  batch_id: string;
  partner_id: string | null;
  invoice_id: string | null;
  payslip_id: string | null;
  montant: number;
  arrondi: number;
  mode: string;
  reference: string | null;
}

export interface Reconciliation {
  id: string;
  code: string;
  partner_id: string | null;
  account_id: string;
  date: string;
  type: string;
  created_at: string;
}

export interface BankAccount {
  id: string;
  nom: string;
  iban: string;
  journal_id: string;
  devise: string;
  created_at: string;
  updated_at: string;
}

export interface BankStatement {
  id: string;
  bank_account_id: string;
  debut: string;
  fin: string;
  solde_debut: number;
  solde_fin: number;
  fichier: string | null;
  created_at: string;
}

export interface BankLine {
  id: string;
  statement_id: string;
  date: string;
  libelle: string;
  montant: number;
  reference: string | null;
  move_line_id: string | null;
  statut: string;
}

export interface Asset {
  id: string;
  code: string;
  libelle: string;
  compte_immo_id: string;
  compte_amort_id: string;
  date_acquisition: string;
  valeur: number;
  duree_mois: number;
  methode: string;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface Depreciation {
  id: string;
  asset_id: string;
  periode: string;
  montant: number;
  move_id: string | null;
}

export interface AnalyticAccount {
  id: string;
  code: string;
  nom: string;
  parent_id: string | null;
  agency_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  nom: string;
  fiscal_year_id: string;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface BudgetLine {
  id: string;
  budget_id: string;
  account_id: string;
  analytic_id: string | null;
  periode: string;
  montant: number;
}

export interface ExchangeRate {
  id: string;
  devise: string;
  rate_date: string;
  taux: number;
  source: string;
}

export interface OcrDocument {
  id: string;
  fichier: string;
  type: string;
  statut: string;
  texte: string | null;
  resultat: Record<string, any> | null;
  invoice_id: string | null;
  created_at: string;
  updated_at: string;
}

// Schémas de création/mise à jour
export interface AccountCreate {
  code: string;
  libelle: string;
  account_type: string;
  parent_id?: string;
  lettrable?: boolean;
  devise?: string;
  actif?: boolean;
}

export interface AccountUpdate {
  libelle?: string;
  parent_id?: string;
  lettrable?: boolean;
  actif?: boolean;
}

export interface JournalCreate {
  code: string;
  nom: string;
  journal_type: string;
  compte_defaut_id?: string;
}

export interface TaxCreate {
  code: string;
  nom: string;
  taux: number;
  tax_type: string;
  compte_id?: string;
}

export interface FiscalYearCreate {
  code: string;
  debut: string;
  fin: string;
}

export interface PeriodCreate {
  fiscal_year_id: string;
  debut: string;
  fin: string;
}

export interface PartnerCreate {
  code: string;
  nom: string;
  partner_type: string;
  client_id?: string;
  compte_client_id?: string;
  compte_fournisseur_id?: string;
  nif?: string;
}

export interface MoveCreate {
  journal_id: string;
  period_id: string;
  date_comptable: string;
  libelle: string;
  source_type?: string;
  evenement?: string;
  source_id?: string;
  devise?: string;
}

export interface InvoiceCreate {
  numero: string;
  invoice_type: string;
  partner_id: string;
  sale_id?: string;
  date_facture: string;
  echeance?: string;
  total_ht: number;
  total_taxe: number;
  total_ttc: number;
}

export interface PaymentBatchCreate {
  journal_id: string;
  batch_type: string;
  payment_date: string;
  total: number;
}

export interface AssetCreate {
  code: string;
  libelle: string;
  compte_immo_id: string;
  compte_amort_id: string;
  date_acquisition: string;
  valeur: number;
  duree_mois: number;
  methode: string;
}

export interface BudgetCreate {
  nom: string;
  fiscal_year_id: string;
}

export interface ExchangeRateCreate {
  devise: string;
  rate_date: string;
  taux: number;
  source: string;
}
