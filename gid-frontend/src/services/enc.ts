/** Services API pour le module ENC (Encaissement et preuve de paiement) */
import { api } from '@/lib/api';
import type {
  Payment,
  PaymentCreate,
  PaymentProof,
  PaymentProofCreate,
  MobileMoneyTxn,
  MobileMoneyInitiate,
  Receipt,
  ReceiptCreate,
  CommercialQR,
  CommercialQRCreate,
} from '@/types/enc';

export class PaymentService {
  static async create(data: PaymentCreate): Promise<Payment> {
    return api('/enc/payments', { method: 'POST', body: data });
  }

  static async get(id: string): Promise<Payment> {
    return api(`/enc/payments/${id}`);
  }

  static async listByClient(clientId: string): Promise<Payment[]> {
    return api(`/enc/payments?client_id=${clientId}`);
  }

  static async validate(id: string, reason?: string): Promise<Payment> {
    return api(`/enc/payments/${id}/validate`, { method: 'POST', body: reason ? { reason } : {} });
  }

  static async reject(id: string, reason: string): Promise<Payment> {
    return api(`/enc/payments/${id}/reject`, { method: 'POST', body: { reason } });
  }
}

export class PaymentProofService {
  static async create(data: PaymentProofCreate): Promise<PaymentProof> {
    return api('/enc/payment-proofs', { method: 'POST', body: data });
  }
}

export class MobileMoneyService {
  static async initiate(data: MobileMoneyInitiate): Promise<MobileMoneyTxn> {
    return api('/enc/mobile-money/initiate', { method: 'POST', body: data });
  }
}

export class ReceiptService {
  static async create(data: ReceiptCreate): Promise<Receipt> {
    return api('/enc/receipts', { method: 'POST', body: data });
  }

  static async get(id: string): Promise<Receipt> {
    return api(`/enc/receipts/${id}`);
  }
}

export class CommercialQRService {
  static async generate(data: CommercialQRCreate): Promise<CommercialQR> {
    return api('/enc/commercial-qr', { method: 'POST', body: data });
  }

  static async deactivate(id: string): Promise<CommercialQR> {
    return api(`/enc/commercial-qr/${id}/deactivate`, { method: 'POST' });
  }
}
