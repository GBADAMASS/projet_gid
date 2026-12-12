import type { Etape, ExchangeType, Score, Source } from './types';
import type { Tone } from '@/components/ui';

export const ETAPES: { value: Etape; label: string }[] = [
  { value: 'nouveau', label: 'Nouveau' },
  { value: 'contacte', label: 'Contacté' },
  { value: 'interesse', label: 'Intéressé' },
  { value: 'negociation', label: 'Négociation' },
  { value: 'converti', label: 'Converti' },
  { value: 'perdu', label: 'Perdu' },
];

export const ETAPE_LABEL: Record<Etape, string> = Object.fromEntries(ETAPES.map((e) => [e.value, e.label])) as Record<Etape, string>;

export const ETAPE_TONE: Record<Etape, Tone> = {
  nouveau: 'neutral', contacte: 'info', interesse: 'info', negociation: 'warning', converti: 'success', perdu: 'danger',
};

export const SCORES: { value: Score; label: string; hint: string }[] = [
  { value: 'froid', label: 'Froid', hint: 'Peu de sinais d\'intérêt' },
  { value: 'tiede', label: 'Tiède', hint: 'Intérêt à confirmer' },
  { value: 'chaud', label: 'Chaud', hint: 'Prêt à acheter' },
];

export const SCORE_LABEL: Record<Score, string> = { froid: 'Froid', tiede: 'Tiède', chaud: 'Chaud' };
export const SCORE_TONE: Record<Score, Tone> = { froid: 'neutral', tiede: 'warning', chaud: 'danger' };

export const SOURCES: { value: Source; label: string }[] = [
  { value: 'porte_a_porte', label: 'Porte-à-porte' },
  { value: 'recommandation', label: 'Recommandation d\'un client' },
  { value: 'marche', label: 'Marché' },
  { value: 'evenement', label: 'Événement' },
  { value: 'appel', label: 'Appel entrant' },
];

export const SOURCE_LABEL: Record<Source, string> = Object.fromEntries(SOURCES.map((s) => [s.value, s.label])) as Record<Source, string>;

export const EXCHANGE_TYPES: { value: ExchangeType; label: string }[] = [
  { value: 'visite', label: 'Visite' },
  { value: 'appel', label: 'Appel' },
  { value: 'whatsapp', label: 'WhatsApp' },
];

export const NEED_CATEGORIES = ['Électroménager', 'Mobilité', 'Énergie', 'High-tech', 'Mobilier', 'Autre'];
