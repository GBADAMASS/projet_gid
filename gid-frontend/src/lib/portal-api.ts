import { api } from './api';

export interface PortalSimulationTerm {
  count: number;
  installment: number;
  lastInstallment: number;
  total: number;
}

export interface PortalSimulationPlan {
  planId: string;
  label: string;
  frequency: string;
  minDownPayment: number;
  downPayment: number;
  terms: PortalSimulationTerm[];
}

export interface PortalSimulation {
  articleId: string;
  salePrice: number;
  currency: string;
  plans: PortalSimulationPlan[];
}

export interface InterestOut {
  id: string;
  clientId: string;
  articleId: string;
  message: string | null;
  status: string;
  createdAt: string;
}

export const portalApi = {
  simulate: (articleId: string, downPayment?: number) =>
    api<PortalSimulation>('/portal/simulate', { body: { articleId, ...(downPayment !== undefined ? { downPayment } : {}) } }),
  createInterest: (articleId: string, message?: string) =>
    api<InterestOut>('/portal/interests', { body: { articleId, message } }),
  interests: () => api<InterestOut[]>('/portal/interests'),
  preferences: () => api<{ preferredChannel: string | null; sms: boolean; whatsapp: boolean; email: boolean } | null>('/portal/preferences'),
  updatePreferences: (body: { preferredChannel: string | null; sms: boolean; whatsapp: boolean; email: boolean }) =>
    api('/portal/preferences', { method: 'PUT', body }),
};
