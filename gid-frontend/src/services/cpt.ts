/** Services API pour le module CPT (Comptabilité complète) */
import { api } from '@/lib/api';
import type {
  Account,
  AccountCreate,
  Journal,
  Move,
  MoveLine,
  Invoice,
  InvoiceCreate,
  FiscalYear,
  Tax,
  BankAccount,
  Reconciliation,
  Asset,
  ExchangeRate,
} from '@/types/cpt';

export class AccountService {
  static async create(data: AccountCreate): Promise<Account> {
    return api('/cpt/accounts', { method: 'POST', body: data });
  }

  static async list(): Promise<Account[]> {
    return api('/cpt/accounts');
  }

  static async get(id: string): Promise<Account> {
    return api(`/cpt/accounts/${id}`);
  }

  static async update(id: string, data: Partial<AccountCreate>): Promise<Account> {
    return api(`/cpt/accounts/${id}`, { method: 'PATCH', body: data });
  }
}

export class JournalService {
  static async list(): Promise<Journal[]> {
    return api('/cpt/journals');
  }

  static async get(id: string): Promise<Journal> {
    return api(`/cpt/journals/${id}`);
  }
}

export class MoveService {
  static async list(): Promise<Move[]> {
    return api('/cpt/moves');
  }

  static async get(id: string): Promise<Move> {
    return api(`/cpt/moves/${id}`);
  }

  static async getLines(moveId: string): Promise<MoveLine[]> {
    return api(`/cpt/moves/${moveId}/lines`);
  }

  static async post(id: string): Promise<Move> {
    return api(`/cpt/moves/${id}/post`, { method: 'POST' });
  }
}

export class InvoiceService {
  static async create(data: InvoiceCreate): Promise<Invoice> {
    return api('/cpt/invoices', { method: 'POST', body: data });
  }

  static async list(): Promise<Invoice[]> {
    return api('/cpt/invoices');
  }

  static async get(id: string): Promise<Invoice> {
    return api(`/cpt/invoices/${id}`);
  }

  static async updateStatus(id: string, status: string): Promise<Invoice> {
    return api(`/cpt/invoices/${id}`, { method: 'PATCH', body: { state: status } });
  }
}

export class FiscalYearService {
  static async list(): Promise<FiscalYear[]> {
    return api('/cpt/fiscal-years');
  }

  static async get(id: string): Promise<FiscalYear> {
    return api(`/cpt/fiscal-years/${id}`);
  }

  static async close(id: string): Promise<FiscalYear> {
    return api(`/cpt/fiscal-years/${id}/close`, { method: 'POST' });
  }
}

export class TaxService {
  static async list(): Promise<Tax[]> {
    return api('/cpt/taxes');
  }

  static async get(id: string): Promise<Tax> {
    return api(`/cpt/taxes/${id}`);
  }
}

export class BankAccountService {
  static async list(): Promise<BankAccount[]> {
    return api('/cpt/bank-accounts');
  }

  static async get(id: string): Promise<BankAccount> {
    return api(`/cpt/bank-accounts/${id}`);
  }
}

export class ReconciliationService {
  static async list(): Promise<Reconciliation[]> {
    return api('/cpt/reconciliations');
  }

  static async get(id: string): Promise<Reconciliation> {
    return api(`/cpt/reconciliations/${id}`);
  }

  static async validate(id: string): Promise<Reconciliation> {
    return api(`/cpt/reconciliations/${id}/validate`, { method: 'POST' });
  }
}

export class AssetService {
  static async list(): Promise<Asset[]> {
    return api('/cpt/assets');
  }

  static async get(id: string): Promise<Asset> {
    return api(`/cpt/assets/${id}`);
  }
}

export class ExchangeRateService {
  static async list(): Promise<ExchangeRate[]> {
    return api('/cpt/exchange-rates');
  }

  static async get(id: string): Promise<ExchangeRate> {
    return api(`/cpt/exchange-rates/${id}`);
  }
}
