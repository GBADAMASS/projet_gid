/**
 * État du module prospection : prospects, tournée, opérations.
 * En attendant l'API, les données fictives de mocks.ts sont mutées en mémoire
 * (useSyncExternalStore) — chaque écran voit les mêmes modifications.
 * À brancher : remplacer hydrate() par GET /api/prospects et les actions par POST.
 */
import { useSyncExternalStore } from 'react';
import type { Prospect, Tournee, ModuleOp, GeoPoint, ExchangeType } from './types';
import { MOCK_POSITIONS, MODULE_OPS, PROSPECTS, TOURNEE } from './mocks';
import type { CountryCode } from '@/types/domain';

interface ProspectionState {
  prospects: Prospect[];
  tournee: Tournee | null;
  ops: ModuleOp[];
}

let state: ProspectionState = { prospects: PROSPECTS, tournee: TOURNEE, ops: MODULE_OPS };
const listeners = new Set<() => void>();
const emit = () => { listeners.forEach((l) => l()); };
const set = (p: Partial<ProspectionState>) => { state = { ...state, ...p }; emit(); };

export function useProspection(): ProspectionState {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
  );
}

export const prospectById = (id: string) => state.prospects.find((p) => p.id === id);

export function addProspect(p: Omit<Prospect, 'id' | 'createdAt' | 'events' | 'lastContactAt'> & { lastContactAt?: string | null }) {
  const prospect: Prospect = {
    ...p, id: `p-${Date.now()}`, createdAt: new Date().toISOString(), lastContactAt: p.lastContactAt ?? null,
    events: [{ id: `e-${Date.now()}`, at: new Date().toISOString(), kind: 'creation', label: 'Prospect créé', detail: 'Saisie terrain (hors ligne possible)' }],
  };
  set({ prospects: [prospect, ...state.prospects] });
  set({ ops: [{ id: `o-${Date.now()}`, label: `Prospect créé — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });
  return prospect;
}

export function updateProspect(id: string, patch: Partial<Prospect>) {
  set({ prospects: state.prospects.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
}

/** Ajoute un événement à la chronologie et met à jour l'étape / le dernier contact. */
export function addProspectEvent(id: string, kind: Prospect['events'][number]['kind'], label: string, detail?: string, etape?: Prospect['etape']) {
  const p = prospectById(id);
  if (!p) return;
  const isExchange = kind === 'visite' || kind === 'appel' || kind === 'whatsapp';
  updateProspect(id, {
    events: [...p.events, { id: `e-${Date.now()}-${p.events.length}`, at: new Date().toISOString(), kind, label, detail }],
    lastContactAt: isExchange ? new Date().toISOString() : p.lastContactAt,
    ...(etape ? { etape } : {}),
  });
}

export function markLost(id: string, reason: string) {
  const p = prospectById(id);
  if (!p) return;
  updateProspect(id, {
    etape: 'perdu', lostReason: reason, sync: 'local',
    events: [...p.events, { id: `e-${Date.now()}`, at: new Date().toISOString(), kind: 'note', label: 'Marqué perdu', detail: `Motif : ${reason}` }],
  });
  set({ ops: [{ id: `o-${Date.now()}`, label: `Prospect perdu — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });
}

/** Enregistre une visite / appel / WhatsApp (écran 56) : événement + étape + prochaine action. */
export function recordExchange(id: string, type: ExchangeType, compteRendu: string, etape: Prospect['etape'], nextAction: { label: string; at: string } | null) {
  const p = prospectById(id);
  if (!p) return;
  const labels: Record<ExchangeType, string> = { visite: 'Visite enregistrée', appel: 'Appel enregistré', whatsapp: 'Échange WhatsApp' };
  const events = [...p.events, { id: `e-${Date.now()}`, at: new Date().toISOString(), kind: type, label: labels[type], detail: compteRendu || undefined }];
  updateProspect(id, {
    events,
    lastContactAt: new Date().toISOString(),
    etape,
    nextAction: nextAction ?? p.nextAction,
    sync: 'local',
  });
  set({ ops: [{ id: `o-${Date.now()}`, label: `${labels[type]} — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });
}

export function startTournee(position: GeoPoint, selfie?: string) {
  set({ tournee: { id: `t-${Date.now()}`, startedAt: new Date().toISOString(), position, selfie } });
}

export function endTournee() {
  if (!state.tournee) return;
  set({ tournee: { ...state.tournee, endedAt: new Date().toISOString() } });
}

export function cancelTournee() {
  set({ tournee: null });
}

/** Position fictive du pays courant — remplacée par le vrai GPS via geo.ts. */
export const mockPosition = (country: CountryCode): GeoPoint => MOCK_POSITIONS[country];
