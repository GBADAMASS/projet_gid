/** API client pour le module SAV (assistant 6, écrans 91-93). */

import { api } from './api';
import type { SavAction, SavCategory, SavTicket, SavTicketStatus } from '@/data/sav';

export interface SavDashboardResponse {
  kpi: {
    total: number;
    ouvert: number;
    diagnostic: number;
    en_reparation: number;
    echange: number;
    clos: number;
    urgent: number;
  };
  tickets: SavTicket[];
  overdue: SavTicket[];
}

export interface SavTicketDetailResponse {
  ticket: SavTicket;
  actions: SavAction[];
  serial?: any;
  item?: any;
}

export interface SavTicketsResponse {
  tickets: SavTicket[];
  pagination?: {
    page: number;
    total: number;
  };
}

const qs = (params: Record<string, any>) => {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
  }
  const qstr = query.toString();
  return qstr ? `?${qstr}` : '';
};

export const savApi = {
  /** Écran 93 — Tableau de bord SAV back-office */
  dashboard: (params: { country?: string; status?: SavTicketStatus }) =>
    api<SavDashboardResponse>(`/sav/dashboard${qs(params)}`),

  /** Liste des tickets SAV */
  tickets: (params: { country?: string; status?: SavTicketStatus; category?: SavCategory; client_id?: string }) =>
    api<SavTicketsResponse>(`/sav/tickets${qs(params)}`),

  /** Détail d'un ticket SAV avec actions */
  ticketDetail: (id: string) =>
    api<SavTicketDetailResponse>(`/sav/tickets/${id}`),

  /** Créer un ticket SAV (client) */
  createTicket: (data: {
    serial_number_id: string;
    category: SavCategory;
    description: string;
    photos?: string[];
    priority?: 'basse' | 'normale' | 'haute' | 'urgente';
  }) =>
    api<SavTicket>('/sav/tickets', { method: 'POST', body: data }),

  /** Mettre à jour le statut d'un ticket */
  updateStatus: (id: string, data: { status: SavTicketStatus; note?: string }) =>
    api<SavTicket>(`/sav/tickets/${id}/status`, { method: 'POST', body: data }),

  /** Ajouter une action à un ticket */
  addAction: (id: string, data: { type: string; note: string; attachments?: string[] }) =>
    api<SavAction>(`/sav/tickets/${id}/actions`, { method: 'POST', body: data }),

  /** Assigner un technicien */
  assignTechnician: (id: string, data: { technician_id: string }) =>
    api<SavTicket>(`/sav/tickets/${id}/assign`, { method: 'POST', body: data }),

  /** Écran 91 — Suivi SAV client */
  clientTracking: (params: { client_id?: string; serial_number_id?: string }) =>
    api<SavTicketsResponse>(`/sav/tracking${qs(params)}`),
};
