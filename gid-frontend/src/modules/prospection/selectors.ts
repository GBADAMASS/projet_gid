import type { Prospect } from './types';

/** Jours depuis une date ISO (négatif si dans le futur). */
export const daysSince = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
};

/** Prospect « dormant » : aucun contact depuis plus de 7 jours (hors converti / perdu). */
export const isStale = (p: Prospect): boolean => {
  if (p.etape === 'converti' || p.etape === 'perdu') return false;
  const d = daysSince(p.lastContactAt);
  return d === null || d > 7;
};

export const staleLabel = (p: Prospect): string => {
  const d = daysSince(p.lastContactAt);
  return d === null ? 'Jamais contacté' : `Sans contact depuis ${d} j`;
};

export const prospectsIn = (list: Prospect[], country: string) => list.filter((p) => p.country === country);

/** Prospects dont la prochaine action est aujourd'hui (relances du jour, écran 51). */
export const dueToday = (list: Prospect[]) => {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return list.filter((p) => p.nextAction?.at === iso && p.etape !== 'perdu' && p.etape !== 'converti');
};
