/** Données de DÉMONSTRATION des écrans 68 à 71 — à remplacer par l'API. */
import type { CountryCode, SyncStatus } from '@/types/domain';

export interface DueLine { id: string; label: string; dueDate: string; amount: number }
export interface DueClient {
  id: string; name: string; phone: string; district: string; country: CountryCode; article: string;
  distance: number; lat: number; lng: number; sync: SyncStatus; lines: DueLine[];
}

/** Date relative à aujourd'hui (AAAA-MM-JJ), pour que J-3 / J / J+3 restent cohérents. */
export const inDays = (n: number) => {
  const d = new Date(); d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
};

const lines = (first: number, amount: number): DueLine[] =>
  [0, 1, 2].map((i) => ({ id: `e${i + 1}`, label: `Échéance ${i + 2}/6`, dueDate: inDays(first + i * 30), amount }));

const c = (id: string, name: string, phone: string, district: string, country: CountryCode, article: string,
  distance: number, lat: number, lng: number, first: number, amount: number, sync: SyncStatus = 'synchronise'): DueClient =>
  ({ id, name, phone, district, country, article, distance, lat, lng, sync, lines: lines(first, amount) });

export const DUE_CLIENTS: DueClient[] = [
  c('d1', 'Kossi Amegbor', '+22890123456', 'Bè', 'TG', 'Téléviseur 43"', 450, 6.1319, 1.2423, -12, 25000),
  c('d2', 'Akouvi Mensah', '+22891234567', 'Tokoin', 'TG', 'Réfrigérateur', 1800, 6.1472, 1.2137, -41, 30000, 'echec'),
  c('d3', 'Yao Agbeko', '+22892345678', 'Agoè', 'TG', 'Kit solaire', 5200, 6.2104, 1.2036, -4, 15000),
  c('d4', 'Afi Dossou', '+22893456789', 'Bè', 'TG', 'Moto 125', 900, 6.1350, 1.2450, 0, 60000),
  c('d5', 'Moussa Issoufou', '+22790112233', 'Plateau', 'NE', 'Moto 125', 1200, 13.5167, 2.1050, -18, 55000),
  c('d6', 'Aïssata Traoré', '+22370112233', 'Hamdallaye', 'ML', 'Réfrigérateur', 700, 12.6392, -8.0320, -9, 28000),
];

export const OPERATORS: Record<CountryCode, string[]> = {
  TG: ['T-Money', 'Flooz'], NE: ['Moov Money'], ML: ['Orange Money', 'Moov Money'],
};

export type NotifState = 'programme' | 'envoye' | 'lu' | 'echec';
export const REMINDERS: { id: string; stage: 'J-3' | 'J' | 'J+3'; date: string; due: string; amount: number; channel: 'SMS' | 'WhatsApp'; state: NotifState }[] = [
  { id: 'r1', stage: 'J+3', date: inDays(-9), due: inDays(-12), amount: 25000, channel: 'SMS', state: 'echec' },
  { id: 'r2', stage: 'J', date: inDays(-12), due: inDays(-12), amount: 25000, channel: 'WhatsApp', state: 'lu' },
  { id: 'r3', stage: 'J-3', date: inDays(-15), due: inDays(-12), amount: 25000, channel: 'WhatsApp', state: 'envoye' },
  { id: 'r4', stage: 'J-3', date: inDays(15), due: inDays(18), amount: 25000, channel: 'SMS', state: 'programme' },
];
