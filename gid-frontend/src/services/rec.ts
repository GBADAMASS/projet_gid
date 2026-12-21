/* Module REC - Relances et recouvrement - Service API */

import { api } from '@/lib/api';
import type {
  ReminderRule, ReminderLog, OverdueCase, PaymentPromise, Penalty, Claim, ClaimEvent,
  ReminderRuleCreate, ReminderRuleUpdate, OverdueCaseCreate, OverdueCaseUpdate,
  PaymentPromiseCreate, PaymentPromiseUpdate, PenaltyCreate, ClaimCreate, ClaimUpdate, ClaimEventCreate
} from '@/types/rec';

export const reminderRuleService = {
  list: () => api<ReminderRule[]>('/api/v1/rec/reminder-rules'),
  get: (id: string) => api<ReminderRule>(`/api/v1/rec/reminder-rules/${id}`),
  create: (data: ReminderRuleCreate) =>
    api<ReminderRule>('/api/v1/rec/reminder-rules', { method: 'POST', body: data }),
  update: (id: string, data: ReminderRuleUpdate) =>
    api<ReminderRule>(`/api/v1/rec/reminder-rules/${id}`, { method: 'PATCH', body: data }),
  delete: (id: string) =>
    api<void>(`/api/v1/rec/reminder-rules/${id}`, { method: 'DELETE' }),
};

export const overdueCaseService = {
  list: (clientId?: string) =>
    api<OverdueCase[]>(clientId ? `/api/v1/rec/overdue-cases?client_id=${clientId}` : '/api/v1/rec/overdue-cases'),
  get: (id: string) => api<OverdueCase>(`/api/v1/rec/overdue-cases/${id}`),
  create: (data: OverdueCaseCreate) =>
    api<OverdueCase>('/api/v1/rec/overdue-cases', { method: 'POST', body: data }),
  update: (id: string, data: OverdueCaseUpdate) =>
    api<OverdueCase>(`/api/v1/rec/overdue-cases/${id}`, { method: 'PATCH', body: data }),
};

export const paymentPromiseService = {
  get: (id: string) => api<PaymentPromise>(`/api/v1/rec/payment-promises/${id}`),
  create: (data: PaymentPromiseCreate) =>
    api<PaymentPromise>('/api/v1/rec/payment-promises', { method: 'POST', body: data }),
  update: (id: string, data: PaymentPromiseUpdate) =>
    api<PaymentPromise>(`/api/v1/rec/payment-promises/${id}`, { method: 'PATCH', body: data }),
};

export const penaltyService = {
  list: (installmentId: string) =>
    api<Penalty[]>(`/api/v1/rec/penalties?installment_id=${installmentId}`),
  get: (id: string) => api<Penalty>(`/api/v1/rec/penalties/${id}`),
  create: (data: PenaltyCreate) =>
    api<Penalty>('/api/v1/rec/penalties', { method: 'POST', body: data }),
};

export const claimService = {
  list: (clientId?: string) =>
    api<Claim[]>(clientId ? `/api/v1/rec/claims?client_id=${clientId}` : '/api/v1/rec/claims'),
  get: (id: string) => api<Claim>(`/api/v1/rec/claims/${id}`),
  create: (data: ClaimCreate) =>
    api<Claim>('/api/v1/rec/claims', { method: 'POST', body: data }),
  update: (id: string, data: ClaimUpdate) =>
    api<Claim>(`/api/v1/rec/claims/${id}`, { method: 'PATCH', body: data }),
};

export const claimEventService = {
  list: (claimId: string) => api<ClaimEvent[]>(`/api/v1/rec/claim-events?claim_id=${claimId}`),
  create: (data: ClaimEventCreate) =>
    api<ClaimEvent>('/api/v1/rec/claim-events', { method: 'POST', body: data }),
};
