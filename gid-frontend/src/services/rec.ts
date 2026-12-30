/** Services API pour le module REC (Relances et recouvrement) */
import { api } from '@/lib/api';
import type {
  ReminderRule,
  ReminderRuleCreate,
  OverdueCase,
  PaymentPromise,
  PaymentPromiseCreate,
  Penalty,
  Claim,
  ClaimCreate,
  ClaimEvent,
} from '@/types/rec';

export class ReminderRuleService {
  static async create(data: ReminderRuleCreate): Promise<ReminderRule> {
    return api('/rec/reminder-rules', { method: 'POST', body: data });
  }

  static async list(): Promise<ReminderRule[]> {
    return api('/rec/reminder-rules');
  }

  static async get(id: string): Promise<ReminderRule> {
    return api(`/rec/reminder-rules/${id}`);
  }

  static async update(id: string, data: Partial<ReminderRuleCreate>): Promise<ReminderRule> {
    return api(`/rec/reminder-rules/${id}`, { method: 'PATCH', body: data });
  }
}

export class OverdueCaseService {
  static async list(): Promise<OverdueCase[]> {
    return api('/rec/overdue-cases');
  }

  static async get(id: string): Promise<OverdueCase> {
    return api(`/rec/overdue-cases/${id}`);
  }

  static async updateStatus(id: string, status: string): Promise<OverdueCase> {
    return api(`/rec/overdue-cases/${id}`, { method: 'PATCH', body: { status } });
  }
}

export class PaymentPromiseService {
  static async create(data: PaymentPromiseCreate): Promise<PaymentPromise> {
    return api('/rec/payment-promises', { method: 'POST', body: data });
  }

  static async list(caseId?: string): Promise<PaymentPromise[]> {
    const url = caseId ? `/rec/payment-promises?overdue_case_id=${caseId}` : '/rec/payment-promises';
    return api(url);
  }

  static async markFulfilled(id: string): Promise<PaymentPromise> {
    return api(`/rec/payment-promises/${id}`, { method: 'PATCH', body: { is_fulfilled: true } });
  }
}

export class PenaltyService {
  static async list(): Promise<Penalty[]> {
    return api('/rec/penalties');
  }

  static async waive(id: string): Promise<Penalty> {
    return api(`/rec/penalties/${id}`, { method: 'PATCH', body: { is_waived: true } });
  }
}

export class ClaimService {
  static async create(data: ClaimCreate): Promise<Claim> {
    return api('/rec/claims', { method: 'POST', body: data });
  }

  static async list(): Promise<Claim[]> {
    return api('/rec/claims');
  }

  static async get(id: string): Promise<Claim> {
    return api(`/rec/claims/${id}`);
  }

  static async updateStatus(id: string, status: string): Promise<Claim> {
    return api(`/rec/claims/${id}`, { method: 'PATCH', body: { status } });
  }
}

export class ClaimEventService {
  static async list(claimId: string): Promise<ClaimEvent[]> {
    return api(`/rec/claim-events?claim_id=${claimId}`);
  }

  static async create(claimId: string, description: string): Promise<ClaimEvent> {
    return api('/rec/claim-events', { method: 'POST', body: { claim_id: claimId, description } });
  }
}
