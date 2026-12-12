import { api } from '@/lib/api';
import type { SupervisionDataset } from '@/types/supervision';

/** Supervision terrain & pipeline (écrans 57 à 63) — API /supervision. */

export const supervisionApi = {
  /** Jeu de données complet des écrans 57 à 63 (commercials, prospects, zones, objectifs…). */
  dataset: () => api<{ data: SupervisionDataset }>('/supervision/dataset').then((r) => r.data),

  /** Écran 60 — réaffectation d'un prospect à un autre commercial (motif obligatoire). */
  reassignProspect: (id: string, commercialId: number, reason: string) =>
    api<{ data: { id: string; agentId: string } }>(`/supervision/prospects/${encodeURIComponent(id)}/reassign`, {
      body: { commercialId, reason },
    }),

  /** Écran 61 — crée ou met à jour l'objectif mensuel d'un commercial. */
  saveTarget: (body: { commercialId: number; period: string; prospectsTarget: number; conversionsTarget: number; amountTarget: number }) =>
    api<{ data: unknown }>('/supervision/targets', { body }),

  /** Écran 63 — création / modification d'une zone de prospection. */
  createZone: (body: { name: string; commercialId: number | null; color?: string; districts?: string[]; country?: string }) =>
    api<{ data: unknown }>('/supervision/zones', { body }),
  updateZone: (id: string, body: { name: string; commercialId: number | null; districts?: string[] }) =>
    api<{ data: unknown }>(`/supervision/zones/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
};
