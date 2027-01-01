/** Services API du module REC (Relances et recouvrement) : routes `/rec/*` de gid-api. */
import { api } from '@/lib/api';
import type {
  Claim,
  ClaimCreate,
  ClaimEvent,
  ClaimEventCreate,
  ClaimQuery,
  ClaimUpdate,
  DetectOverdueReport,
  OverdueCase,
  OverdueCaseCreate,
  OverdueCaseQuery,
  OverdueCaseUpdate,
  PaymentPromise,
  PaymentPromiseCreate,
  PaymentPromiseQuery,
  PaymentPromiseUpdate,
  Penalty,
  PenaltyCreate,
  PenaltyQuery,
  RecPage,
  RecPageQuery,
  ReminderRule,
  ReminderRuleCreate,
  ReminderRuleUpdate,
} from '@/types/rec';

/** Construit `?cle=valeur&…` en ignorant les valeurs vides. */
function query(params: object = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export class ReminderRuleService {
  static create(data: ReminderRuleCreate): Promise<ReminderRule> {
    return api('/rec/reminder-rules', { method: 'POST', body: data });
  }

  static list(params?: RecPageQuery): Promise<RecPage<ReminderRule>> {
    return api(`/rec/reminder-rules${query(params)}`);
  }

  static get(id: string): Promise<ReminderRule> {
    return api(`/rec/reminder-rules/${id}`);
  }

  static update(id: string, data: ReminderRuleUpdate): Promise<ReminderRule> {
    return api(`/rec/reminder-rules/${id}`, { method: 'PATCH', body: data });
  }

  static remove(id: string): Promise<void> {
    return api(`/rec/reminder-rules/${id}`, { method: 'DELETE' });
  }
}

export class OverdueCaseService {
  static create(data: OverdueCaseCreate): Promise<OverdueCase> {
    return api('/rec/overdue-cases', { method: 'POST', body: data });
  }

  static list(params?: OverdueCaseQuery): Promise<RecPage<OverdueCase>> {
    return api(`/rec/overdue-cases${query(params)}`);
  }

  static get(id: string): Promise<OverdueCase> {
    return api(`/rec/overdue-cases/${id}`);
  }

  static update(id: string, data: OverdueCaseUpdate): Promise<OverdueCase> {
    return api(`/rec/overdue-cases/${id}`, { method: 'PATCH', body: data });
  }

  /** Détecte les échéances VTE en retard (toutes, comme la tâche de 00h30, ou une seule). */
  static detect(installmentId?: number): Promise<DetectOverdueReport | Record<string, unknown>> {
    return api(`/rec/integrations/detect-overdue${query({ installmentId })}`, { method: 'POST' });
  }
}

export class PaymentPromiseService {
  static create(data: PaymentPromiseCreate): Promise<PaymentPromise> {
    return api('/rec/payment-promises', { method: 'POST', body: data });
  }

  static list(params?: PaymentPromiseQuery): Promise<RecPage<PaymentPromise>> {
    return api(`/rec/payment-promises${query(params)}`);
  }

  static get(id: string): Promise<PaymentPromise> {
    return api(`/rec/payment-promises/${id}`);
  }

  static update(id: string, data: PaymentPromiseUpdate): Promise<PaymentPromise> {
    return api(`/rec/payment-promises/${id}`, { method: 'PATCH', body: data });
  }
}

export class PenaltyService {
  static create(data: PenaltyCreate): Promise<Penalty> {
    return api('/rec/penalties', { method: 'POST', body: data });
  }

  static list(params?: PenaltyQuery): Promise<RecPage<Penalty>> {
    return api(`/rec/penalties${query(params)}`);
  }

  static get(id: string): Promise<Penalty> {
    return api(`/rec/penalties/${id}`);
  }
}

export class ClaimService {
  static create(data: ClaimCreate): Promise<Claim> {
    return api('/rec/claims', { method: 'POST', body: data });
  }

  static list(params?: ClaimQuery): Promise<RecPage<Claim>> {
    return api(`/rec/claims${query(params)}`);
  }

  static get(id: string): Promise<Claim> {
    return api(`/rec/claims/${id}`);
  }

  static update(id: string, data: ClaimUpdate): Promise<Claim> {
    return api(`/rec/claims/${id}`, { method: 'PATCH', body: data });
  }
}

export class ClaimEventService {
  static list(claimId: string): Promise<ClaimEvent[]> {
    return api(`/rec/claim-events${query({ claimId })}`);
  }

  static create(data: ClaimEventCreate): Promise<ClaimEvent> {
    return api('/rec/claim-events', { method: 'POST', body: data });
  }
}
