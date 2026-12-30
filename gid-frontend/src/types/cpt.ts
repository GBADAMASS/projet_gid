/** Types pour le module CPT (Comptabilité complète) */

export interface Account {
  id: string;
  code: string;
  name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AccountCreate {
  code: string;
  name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_id?: string;
  is_active?: boolean;
}

export interface Journal {
  id: string;
  code: string;
  name: string;
  journal_type: 'sales' | 'purchases' | 'cash' | 'bank' | 'general';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Move {
  id: string;
  journal_id: string;
  date: string;
  reference: string;
  state: 'draft' | 'posted';
  created_at: string;
  updated_at: string;
}

export interface MoveLine {
  id: string;
  move_id: string;
  account_id: string;
  debit: number;
  credit: number;
  description: string;
}

export interface Invoice {
  id: string;
  partner_id: string;
  invoice_type: 'sale' | 'purchase';
  date_facture: string;
  total_amount: number;
  state: 'draft' | 'posted' | 'paid' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface InvoiceCreate {
  partner_id: string;
  invoice_type: 'sale' | 'purchase';
  date_facture: string;
  total_amount: number;
}

export interface FiscalYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_closed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Tax {
  id: string;
  code: string;
  name: string;
  tax_type: 'vat' | 'income' | 'other';
  rate: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BankAccount {
  id: string;
  code: string;
  name: string;
  bank_name: string;
  account_number: string;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Reconciliation {
  id: string;
  bank_account_id: string;
  date: string;
  amount: number;
  state: 'draft' | 'validated';
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: string;
  purchase_value: number;
  depreciation_value: number;
  net_value: number;
  purchase_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExchangeRate {
  id: string;
  from_currency: string;
  to_currency: string;
  rate: number;
  rate_date: string;
  created_at: string;
  updated_at: string;
}
