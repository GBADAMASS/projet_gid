/**
 * État du module prospection : prospects, tournée, opérations.
 *
 * hydrateProspection() charge les données depuis l'API (/api/prospection).
 * Les actions sont optimistes (mise à jour locale immédiate) ; si l'API est
 * injoignable, l'opération part dans une file locale (localStorage) rejouée
 * au prochain chargement ou via syncProspection() — rien n'est perdu.
 */
import { useSyncExternalStore } from 'react';
import { api, ApiError, tokenStore } from '@/lib/api';
import type { Prospect, Tournee, ModuleOp, GeoPoint, ExchangeType, DuplicateCheck } from './types';
import { MOCK_POSITIONS, MODULE_OPS, PROSPECTS, TOURNEE } from './mocks';
import { flushTrace, stopTracking } from './trace';
import type { CountryCode, SyncStatus } from '@/types/domain';

interface ProspectionState {
  prospects: Prospect[];
  tournee: Tournee | null;
  ops: ModuleOp[];
  /** Dernier doublon signalé par le serveur (422) — affiché en bandeau, lien vers l'écran 53. */
  duplicate: DuplicateCheck | null;
}

let state: ProspectionState = { prospects: PROSPECTS, tournee: TOURNEE, ops: MODULE_OPS, duplicate: null };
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

/* ------------------------------------------------------------------ */
/* File de reprise hors ligne (prospection uniquement)                 */
/* ------------------------------------------------------------------ */

type PendingOp =
  | { kind: 'create'; tempId: string; payload: Record<string, unknown> }
  | { kind: 'event'; prospectId: string; payload: Record<string, unknown> }
  | { kind: 'lost'; prospectId: string; reason: string }
  | { kind: 'tournee-start'; payload: { position: GeoPoint; selfie?: string } }
  | { kind: 'tournee-end'; payload?: { comment?: string } }
  | { kind: 'tournee-cancel' };

const QUEUE_KEY = 'gid.prospection.queue';
const IDMAP_KEY = 'gid.prospection.idmap';

const readJSON = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? '') ?? fallback; } catch { return fallback; }
};
/** localStorage plein ou indisponible : on ignore sans planter l'application. */
const safeSet = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* quota */ } };
const safeRemove = (key: string) => { try { localStorage.removeItem(key); } catch { /* indisponible */ } };

/** Correspondance id local temporaire → id serveur (prospects créés hors ligne). */
const idMap: Record<string, string> = readJSON(IDMAP_KEY, {});
const persistIdMap = () => safeSet(IDMAP_KEY, JSON.stringify(idMap));
const remoteId = (local: string) => idMap[local] ?? local;

const pendingQueue = {
  list: (): PendingOp[] => readJSON<PendingOp[]>(QUEUE_KEY, []),
  save: (items: PendingOp[]) => safeSet(QUEUE_KEY, JSON.stringify(items)),
};
const pushPending = (op: PendingOp) => {
  try { pendingQueue.save([...pendingQueue.list(), op]); } catch { /* file pleine : l'opération reste en mémoire */ }
};

/** La file ne garde que le strict nécessaire : pas de photo en base64. */
const sanitizeForQueue = (op: PendingOp): PendingOp =>
  op.kind === 'create' ? { ...op, payload: { ...op.payload, photo: undefined } } : op;

/** Déconnexion / jeton révoqué : purge file et correspondances locales (événement émis par AppContext). */
if (typeof window !== 'undefined') {
  window.addEventListener('gid:session-end', () => {
    pendingQueue.save([]);
    safeRemove(IDMAP_KEY);
    Object.keys(idMap).forEach((k) => delete idMap[k]);
    set({ prospects: PROSPECTS, tournee: TOURNEE, ops: MODULE_OPS, duplicate: null });
  });
}

interface ApiProspect extends Omit<Prospect, 'lastContactAt'> { lastContactAt?: string | null }

const API_BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api').replace(/\/$/, '');

/** POST /prospects en fetch brut : conserve le payload `duplicate` du 422 (perdu par ApiError). */
async function postCreate(body: Record<string, unknown>): Promise<{ data?: ApiProspect; duplicate?: DuplicateCheck }> {
  const token = tokenStore.get();
  const res = await fetch(`${API_BASE}/prospection/prospects`, {
    method: 'POST',
    headers: {
      Accept: 'application/json', 'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 422 && json.duplicate) return { duplicate: json.duplicate as DuplicateCheck };
    if (res.status === 0) throw new ApiError(0, 'Serveur injoignable.');
    throw new ApiError(res.status, json.message ?? `Erreur ${res.status}`, json.errors ?? {});
  }
  return { data: json.data as ApiProspect };
}

/** Envoie une opération au serveur (utilisé à la fois pour l'essai et le rejeu de file). */
async function replay(op: PendingOp): Promise<unknown> {
  switch (op.kind) {
    case 'create': {
      const { tempId, ...body } = op.payload as { tempId?: string } & Record<string, unknown>;
      const res = await postCreate(body);
      if (res.duplicate) {
        set({ duplicate: res.duplicate });
        throw new ApiError(422, 'Ce numéro existe déjà.');
      }
      const data = res.data!;
      if (tempId) { idMap[tempId] = data.id; persistIdMap(); }
      return data;
    }
    case 'event':
      return api(`/prospection/prospects/${remoteId(op.prospectId)}/events`, { body: op.payload });
    case 'lost':
      return api(`/prospection/prospects/${remoteId(op.prospectId)}/lost`, { body: { reason: op.reason } });
    case 'tournee-start':
      return api<{ data: Tournee }>('/prospection/tournee/start', { body: op.payload });
    case 'tournee-end':
      return api<{ data: Tournee }>('/prospection/tournee/end', { method: 'POST', body: op.payload ?? {} });
    case 'tournee-cancel':
      return api('/prospection/tournee', { method: 'DELETE' });
  }
}

interface AttemptResult { sync: SyncStatus; data?: unknown }

/**
 * Tente l'envoi ; 'synchronise' = accepté, 'local' = en file (réseau coupé),
 * 'echec' = refus définitif du serveur (4xx/5xx). Seules les coupures réseau
 * remplissent la file — un refus métier ne doit pas être rejoué.
 */
async function attempt(op: PendingOp): Promise<AttemptResult> {
  try {
    return { sync: 'synchronise', data: await replay(op) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      pushPending(sanitizeForQueue(op));
      return { sync: 'local' };
    }
    return { sync: 'echec' };
  }
}

/** Rejoue la file locale puis recharge prospects + tournée. Appelé après hydrate et par « Synchroniser ». */
export async function flushProspectionQueue(): Promise<void> {
  const items = pendingQueue.list();
  if (items.length === 0) return;
  const remaining: PendingOp[] = [];
  const failedCreates = new Set<string>();
  let sent = false;
  for (const op of items) {
    try {
      await replay(op);
      sent = true;
    } catch (e) {
      const offline = e instanceof ApiError && e.status === 0;
      if (offline) {
        remaining.push(op);
      } else if (op.kind === 'create') {
        failedCreates.add(op.tempId);
      } else if ((op.kind === 'event' || op.kind === 'lost')
        && op.prospectId.startsWith('p-') && !idMap[op.prospectId] && !failedCreates.has(op.prospectId)) {
        // Le prospect parent est encore dans la file : on réessaie au prochain passage.
        remaining.push(op);
      }
      // Autres refus définitifs : abandon (le badge « Échec » reste côté écran).
    }
  }
  pendingQueue.save(remaining);
  // Ne conserve dans la correspondance que les ids encore utiles à la file.
  const stillNeeded = new Set(remaining.flatMap((o) =>
    o.kind === 'create' ? [o.tempId] : (o.kind === 'event' || o.kind === 'lost') ? [o.prospectId] : []));
  Object.keys(idMap).forEach((k) => { if (!stillNeeded.has(k)) { delete idMap[k]; } });
  persistIdMap();
  if (sent) await fetchRemote();
}

async function fetchRemote() {
  const [p, t] = await Promise.all([
    api<{ data: ApiProspect[] }>('/prospection/prospects'),
    api<{ data: Tournee | null }>('/prospection/tournee'),
  ]);
  set({
    prospects: p.data.map((x) => ({ ...x, lastContactAt: x.lastContactAt ?? null })),
    tournee: t.data ?? null,
  });
}

/** Charge prospects + tournée depuis l'API, puis rejoue la file hors ligne. */
export async function hydrateProspection(): Promise<void> {
  try {
    await fetchRemote();
    await flushProspectionQueue();
  } catch {
    /* API indisponible : les données fictives restent affichées */
  }
}

/** Bouton « Synchroniser » de l'écran Opérations : rejoue la file et recharge. */
export async function syncProspection(): Promise<void> {
  try {
    await flushProspectionQueue();
    await fetchRemote();
  } catch { /* hors ligne : la file reste en attente */ }
}

/** Nombre d'opérations en file locale (affiché dans SyncBanner / OperationsPage). */
export function pendingOpsCount(): number {
  return pendingQueue.list().length;
}

/** Ferme le bandeau d'alerte doublon. */
export function clearDuplicate() {
  set({ duplicate: null });
}

/* ------------------------------------------------------------------ */
/* Actions (optimistes + envoi API / file hors ligne)                  */
/* ------------------------------------------------------------------ */

/** Met à jour le badge de synchro d'une entrée de la liste des opérations. */
const syncOp = (opId: string, sync: SyncStatus) =>
  set({ ops: state.ops.map((o) => (o.id === opId ? { ...o, sync } : o)) });

export function addProspect(p: Omit<Prospect, 'id' | 'createdAt' | 'events' | 'lastContactAt'> & { lastContactAt?: string | null }) {
  const prospect: Prospect = {
    ...p, id: `p-${Date.now()}`, createdAt: new Date().toISOString(), lastContactAt: p.lastContactAt ?? null,
    events: [{ id: `e-${Date.now()}`, at: new Date().toISOString(), kind: 'creation', label: 'Prospect créé', detail: 'Saisie terrain (hors ligne possible)' }],
  };
  const opId = `o-${Date.now()}`;
  set({ prospects: [prospect, ...state.prospects] });
  set({ ops: [{ id: opId, label: `Prospect créé — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });

  const op: PendingOp = {
    kind: 'create', tempId: prospect.id,
    payload: {
      tempId: prospect.id,
      fullName: p.fullName, phone: p.phone, district: p.district,
      etape: p.etape, score: p.score, source: p.source,
      category: p.category, productInterest: p.productInterest,
      budget: p.budget, payment: p.payment, position: p.position,
      consentAt: p.consentAt, photo: p.photo,
    },
  };
  attempt(op).then(({ sync, data }) => {
    syncOp(opId, sync);
    if (sync === 'synchronise' && data) {
      const srv = data as ApiProspect;
      set({ prospects: state.prospects.map((x) => (x.id === prospect.id ? { ...srv, lastContactAt: srv.lastContactAt ?? null, sync: 'synchronise' } : x)) });
    } else {
      set({ prospects: state.prospects.map((x) => (x.id === prospect.id ? { ...x, sync } : x)) });
    }
  });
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
  attempt({ kind: 'event', prospectId: id, payload: { kind, label, detail, etape } }).then(({ sync }) => {
    if (sync !== 'synchronise') {
      set({ prospects: state.prospects.map((x) => (x.id === id ? { ...x, sync } : x)) });
    }
  });
}

export function markLost(id: string, reason: string) {
  const p = prospectById(id);
  if (!p) return;
  updateProspect(id, {
    etape: 'perdu', lostReason: reason, sync: 'local',
    events: [...p.events, { id: `e-${Date.now()}`, at: new Date().toISOString(), kind: 'note', label: 'Marqué perdu', detail: `Motif : ${reason}` }],
  });
  const opId = `o-${Date.now()}`;
  set({ ops: [{ id: opId, label: `Prospect perdu — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });
  attempt({ kind: 'lost', prospectId: id, reason }).then(({ sync }) => {
    syncOp(opId, sync);
    set({ prospects: state.prospects.map((x) => (x.id === id ? { ...x, sync } : x)) });
  });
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
  const opId = `o-${Date.now()}`;
  set({ ops: [{ id: opId, label: `${labels[type]} — ${p.fullName}`, at: new Date().toISOString(), sync: 'local' }, ...state.ops] });
  attempt({
    kind: 'event', prospectId: id,
    payload: {
      kind: type, label: labels[type], detail: compteRendu || undefined,
      etape, nextActionLabel: nextAction?.label, nextActionAt: nextAction?.at,
    },
  }).then(({ sync }) => {
    syncOp(opId, sync);
    if (sync !== 'synchronise') {
      set({ prospects: state.prospects.map((x) => (x.id === id ? { ...x, sync } : x)) });
    }
  });
}

export function startTournee(position: GeoPoint, selfie?: string) {
  const tournee: Tournee = { id: `t-${Date.now()}`, startedAt: new Date().toISOString(), position, selfie };
  set({ tournee });
  attempt({ kind: 'tournee-start', payload: { position, selfie } }).then(({ sync, data }) => {
    if (sync === 'synchronise' && data) {
      set({ tournee: data as Tournee });
    }
  });
}

export function endTournee(comment?: string) {
  if (!state.tournee) return;
  const text = comment?.trim() || undefined;
  set({ tournee: { ...state.tournee, endedAt: new Date().toISOString(), comment: text } });
  stopTracking();
  // Les derniers points GPS partent avant la clôture (le serveur les refuse une fois la tournée fermée).
  void flushTrace().finally(() => attempt({ kind: 'tournee-end', payload: text ? { comment: text } : undefined }));
}

export function cancelTournee() {
  set({ tournee: null });
  void attempt({ kind: 'tournee-cancel' });
}

/** Position fictive du pays courant — remplacée par le vrai GPS via geo.ts. */
export const mockPosition = (country: CountryCode): GeoPoint => MOCK_POSITIONS[country];
