import { api } from './api';

export interface SupCommercial {
  id: string;
  fullName: string;
  phone: string | null;
  agencyId: string | null;
  active: boolean;
  workDayStatus: string | null;
  lastLoginAt: string | null;
}

export interface SupAlert {
  id: string;
  kind: string;
  commercialId: string | null;
  severity: 'info' | 'moyenne' | 'haute';
  status: 'ouverte' | 'vue' | 'traitee';
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface SupVisit {
  id: string;
  clientId: string;
  done: boolean;
  missedReason: string | null;
  arrivedAt: string | null;
}

export const supervisionApi = {
  commercials: () => api<SupCommercial[]>('/supervision/commercials'),
  trace: (commercialId: string, day?: string) =>
    api<{ distanceKm: number; positions: { lat: number; lng: number; recordedAt: string }[] }>(
      `/supervision/commercials/${commercialId}/trace${day ? `?day=${day}` : ''}`,
    ),
  visits: (done?: boolean) =>
    api<SupVisit[]>(`/supervision/visits${done !== undefined ? `?done=${done}` : ''}`),
  alerts: (status?: string) =>
    api<SupAlert[]>(`/supervision/alerts${status ? `?status=${status}` : ''}`),
  handleAlert: (id: string, status: 'ouverte' | 'vue' | 'traitee', reason?: string) =>
    api<SupAlert>(`/supervision/alerts/${id}`, { method: 'PATCH', body: { status, reason } }),
};
