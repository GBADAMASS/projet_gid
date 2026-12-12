import { api } from '@/lib/api';

/** Traçabilité des commerciaux (module K3) — API supervision/commerciaux et prospection/historique. */

export interface CommercialRow {
  id: string;
  nom: string;
  telephone: string;
  pays: string;
  agence: string | null;
  actif: boolean;
  prospects: number;
  convertis: number;
  dernier_prospect: string | null;
  tournee_en_cours: { depuis: string } | null;
  derniere_position: string | null;
  derniere_connexion: string | null;
}

export interface TraceDay {
  jour: string;
  prospects: number;
  convertis: number;
  perdus: number;
  echanges: number;
  quartiers: string[];
  debut: string | null;
  fin: string | null;
  km: number | null;
  tournee: { debut: string; fin: string | null; cloturee: boolean; commentaire: string | null } | null;
}

export interface CommercialHistory {
  agent: { id: string; nom: string; telephone: string; pays: string; agence: string | null; actif: boolean; derniere_connexion: string | null; compte_cree_le: string | null };
  periode: { du: string | null; au: string | null };
  indicateurs: {
    prospects: number; convertis: number; perdus: number; en_cours: number;
    taux_conversion: number; taux_perte: number; echanges: number; visites: number;
    taux_gps: number; hors_tournee: number; relances_en_retard: number; dormants: number; budget_estime: number;
    jours: number; prospects_par_jour: number; km: number; km_par_jour: number;
    tournees: number; tournees_cloturees: number; rang: number | null; classes: number;
    meilleur_jour: { jour: string; prospects: number } | null;
    premiere_activite: string | null; derniere_activite: string | null;
  };
  zones: { quartier: string; prospects: number; convertis: number; perdus: number; jours: number; premier: string | null; dernier: string | null }[];
  sources: Record<string, number>;
  jours: TraceDay[];
  prospects: { id: string; nom: string; quartier: string; etape: string; score: string; source: string; le: string; gps: boolean; hors_tournee: boolean; motif_perte: string | null }[];
}

export interface DayTrace {
  jour: string;
  mesure: { distance_km: number; duree_min: number; points: number; imprecis: number; sauts: number };
  positions: { lat: number; lng: number; precision: number | null; at: string }[];
  tournees: { debut: string; fin: string | null; commentaire: string | null; bilan: Record<string, number> | null }[];
  prospects: { id: string; nom: string; etape: string; position: { lat: number; lng: number } | null; le: string }[];
}

const period = (du?: string, au?: string) => {
  const q = new URLSearchParams();
  if (du) q.set('du', du);
  if (au) q.set('au', au);
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const tracabiliteApi = {
  commerciaux: () => api<{ data: CommercialRow[] }>('/supervision/commerciaux').then((r) => r.data),
  historique: (id: string, du?: string, au?: string) =>
    api<{ data: CommercialHistory }>(`/supervision/commerciaux/${encodeURIComponent(id)}/historique${period(du, au)}`).then((r) => r.data),
  trace: (id: string, jour: string) =>
    api<{ data: DayTrace }>(`/supervision/commerciaux/${encodeURIComponent(id)}/trace?jour=${jour}`).then((r) => r.data),
  /** Envoi d'un lot de positions pendant la tournée (application du commercial). */
  envoyerPositions: (points: { lat: number; lng: number; accuracy?: number; at: string }[]) =>
    api<{ recorded: number; ignored: number }>('/prospection/positions', { body: { points } }),
};
