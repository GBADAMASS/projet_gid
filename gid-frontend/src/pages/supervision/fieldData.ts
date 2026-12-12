import { useEffect, useSyncExternalStore } from 'react';
import { supervisionApi } from '@/lib/supervision-api';
import type {
  FieldAgent, FieldCheckIn, Prospect, ProspectActivity, ProspectActivityKind,
  ProspectHeat, ProspectStage, SupervisionDataset, WorkDay, Zone,
} from '@/types/supervision';
import type { CountryScope } from '@/types/domain';
import type { Tone } from '@/components/ui/Badge';
import { fcfa } from '@/lib/format';

/**
 * Helpers des écrans 57–63. Les données viennent de GET /api/supervision/dataset
 * (cache module alimenté par useFieldData / refreshFieldData).
 */

const EMPTY: SupervisionDataset = {
  agents: [], prospects: [], activities: [], workDays: [], checkins: [], zones: [], targets: [], operations: [],
};

let cache: SupervisionDataset = EMPTY;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(force = false): void {
  if (inflight && !force) return;
  inflight = supervisionApi.dataset()
    .then((d) => { cache = d; emit(); })
    .catch(() => { /* l'écran affiche ses états vides */ })
    .finally(() => { inflight = null; });
}

/** Recharge le dataset (après réaffectation, objectifs, zones…). */
export function refreshFieldData(): void {
  load(true);
}

/** Abonnement au dataset : déclenche le chargement et re-rend au retour des données. */
export function useFieldData(): SupervisionDataset {
  const data = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => cache,
  );
  useEffect(() => { load(); }, []);
  return data;
}

/* ---------- Référentiels statiques ---------- */

export const STAGE_META: Record<ProspectStage, { label: string; tone: Tone }> = {
  nouveau: { label: 'Nouveau', tone: 'info' },
  contacte: { label: 'Contacté', tone: 'warning' },
  interesse: { label: 'Intéressé', tone: 'warning' },
  negociation: { label: 'Négociation', tone: 'info' },
  converti: { label: 'Converti', tone: 'success' },
  perdu: { label: 'Perdu', tone: 'danger' },
};

export const STAGE_ORDER: ProspectStage[] = ['nouveau', 'contacte', 'interesse', 'negociation', 'converti', 'perdu'];

export const HEAT_META: Record<ProspectHeat, { label: string; tone: Tone }> = {
  chaud: { label: 'Chaud', tone: 'danger' },
  tiede: { label: 'Tiède', tone: 'warning' },
  froid: { label: 'Froid', tone: 'neutral' },
};

export const SOURCE_LABEL: Record<string, string> = {
  porte_a_porte: 'Porte-à-porte', recommandation: 'Recommandation',
  marche: 'Marché', evenement: 'Événement', appel: 'Appel entrant',
};

/* ---------- Accès aux collections du dataset ---------- */

const AGENTS = () => cache.agents;
const PROSPECTS = () => cache.prospects;
const ACTIVITIES = () => cache.activities;
const WORK_DAYS = () => cache.workDays;
const CHECKINS = () => cache.checkins;
const ZONES = () => cache.zones;
const TARGETS = () => cache.targets;
const OPS = () => cache.operations;

export const prospectsIn = (scope: CountryScope) =>
  PROSPECTS().filter((p) => scope === 'ALL' || p.country === scope);

export const prospectById = (id: string) => PROSPECTS().find((p) => p.id === id);

export const agentById = (id: string) => AGENTS().find((a) => a.id === id);
export const agentName = (id: string) => agentById(id)?.fullName ?? '—';
export const agentZone = (id: string) => agentById(id)?.agencyName ?? '';
export const prospectAgent = (p: Prospect) => `${agentName(p.agentId)} · ${agentZone(p.agentId)}`;

export const activitiesOf = (prospectId: string) =>
  ACTIVITIES().filter((a) => a.prospectId === prospectId).sort((a, b) => b.at.localeCompare(a.at));

export const agentActivities = (agentId: string) => {
  const ids = new Set(PROSPECTS().filter((p) => p.agentId === agentId).map((p) => p.id));
  return ACTIVITIES().filter((a) => a.userId === agentId || ids.has(a.prospectId));
};

/** Statut de tournée du jour pour un commercial (écran 57). */
export function workDayStatus(agentId: string, date: string): 'en_tournee' | 'termine' | 'pas_demarre' {
  const w = WORK_DAYS().find((x) => x.agentId === agentId && x.date === date);
  if (!w || !w.startedAt) return 'pas_demarre';
  return w.endedAt ? 'termine' : 'en_tournee';
}

/** Dernier check-in d'un commercial aujourd'hui. */
export const lastCheckIn = (agentId: string, date: string) =>
  CHECKINS().filter((c) => c.agentId === agentId && c.at.startsWith(date))
    .sort((a, b) => b.at.localeCompare(a.at))[0];

/** Nombre de prospects et de montants encaissés aujourd'hui par un commercial. */
export const todayStats = (agentId: string, date: string) => {
  const checks = CHECKINS().filter((c) => c.agentId === agentId && c.at.startsWith(date));
  return {
    visits: checks.filter((c) => c.kind.startsWith('visite')).length,
    prospects: new Set(checks.map((c) => c.prospectId).filter(Boolean)).size,
    collected: OPS().filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(date)).reduce((s, o) => s + o.amount, 0),
  };
};

export const agentsInScope = (scope: CountryScope) =>
  AGENTS().filter((a) => a.active && (scope === 'ALL' || a.country === scope));

export const zonesInScope = (scope: CountryScope) =>
  ZONES().filter((z) => scope === 'ALL' || z.country === scope);

export const targetsInScope = (scope: CountryScope) =>
  TARGETS().filter((t) => scope === 'ALL' || t.country === scope);

/* ---------- Helpers partagés par les écrans 57–63 ---------- */

export const zoneOfAgent = (agentId: string) => ZONES().find((z) => z.agentId === agentId);
export const zoneNameOfAgent = (agentId: string) =>
  zoneOfAgent(agentId)?.name ?? agentById(agentId)?.agencyName ?? '—';

/** Jours sans action : écart entre aujourd'hui et la dernière activité/création. */
export const daysWithoutAction = (p: Prospect) => {
  const times = ACTIVITIES().filter((a) => a.prospectId === p.id).map((a) => a.at).concat([p.createdAt]).sort();
  const last = times[times.length - 1];
  return Math.max(0, Math.floor((Date.now() - new Date(last).getTime()) / 86_400_000));
};

/** Nombre d'interactions enregistrées pour un prospect. */
export const activityCount = (prospectId: string) =>
  ACTIVITIES().filter((a) => a.prospectId === prospectId).length;

export const ACTIVITY_LABEL: Record<ProspectActivityKind, string> = {
  creation: 'Création de la fiche', visite: 'Visite terrain', appel: 'Appel',
  whatsapp: 'Message WhatsApp', relation: 'Relation', etape: 'Changement d’étape',
  reaffectation: 'Réaffectation', perdu: 'Marqué perdu',
};

/** Événements du fil d'activité (écran 58) : pointages, check-ins, activités prospects, versements. */
export interface FieldEvent {
  at: string; kind: 'pointage' | 'checkin' | 'prospect' | 'versement' | 'ecart';
  title: string; detail: string;
  tone: 'primary' | 'action' | 'success' | 'warning' | 'muted';
}

export const fieldEvents = (agentId: string, dateIso: string): FieldEvent[] => {
  const ev: FieldEvent[] = [];
  const day = WORK_DAYS().find((w) => w.agentId === agentId && w.date === dateIso);
  if (day?.startedAt) ev.push({ at: day.startedAt, kind: 'pointage', title: 'Début de tournée pointé', detail: `Précision GPS ${day.startAccuracy ?? '—'} m`, tone: 'primary' });
  if (day?.endedAt) ev.push({ at: day.endedAt, kind: 'pointage', title: 'Fin de tournée pointée', detail: 'Clôture de la journée', tone: 'primary' });
  CHECKINS().filter((c) => c.agentId === agentId && c.at.startsWith(dateIso)).forEach((c) => {
    const name = c.prospectId ? prospectById(c.prospectId)?.fullName : null;
    const gap = c.gapM != null && c.gapM > 200;
    ev.push({
      at: c.at, kind: gap ? 'ecart' : 'checkin',
      title: name ? `Visite · ${name}` : c.kind === 'pointage_debut' ? 'Pointage de début' : c.kind === 'pointage_fin' ? 'Pointage de fin' : 'Check-in',
      detail: gap ? `Écart GPS de ${c.gapM} m` : c.note ?? `Précision ${c.accuracy ?? '—'} m`,
      tone: gap ? 'warning' : c.kind.startsWith('visite') ? 'success' : 'muted',
    });
  });
  const prospectIds = new Set(PROSPECTS().filter((p) => p.agentId === agentId).map((p) => p.id));
  ACTIVITIES().filter((a) => a.userId === agentId || prospectIds.has(a.prospectId))
    .filter((a) => a.at.startsWith(dateIso)).forEach((a) => {
      const p = prospectById(a.prospectId);
      ev.push({
        at: a.at, kind: 'prospect',
        title: `${ACTIVITY_LABEL[a.kind]}${p ? ` · ${p.fullName}` : ''}`,
        detail: a.note ?? (a.stageTo ? `Étape : ${STAGE_META[a.stageTo].label}` : ''),
        tone: a.kind === 'creation' ? 'action' : 'muted',
      });
    });
  OPS().filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).forEach((o) => {
    ev.push({ at: o.capturedAt!, kind: 'versement', title: 'Versement encaissé', detail: `Reçu #${o.receiptNumber ?? o.id} · ${fcfa(o.amount)}`, tone: 'success' });
  });
  return ev.sort((a, b) => a.at.localeCompare(b.at));
};

export const agentLabel = (a: FieldAgent) => {
  return a.agencyName ? `${a.fullName} · ${a.agencyName}` : a.fullName;
};

export const agentStats = (agentId: string, dateIso: string) => {
  const checks = CHECKINS().filter((c) => c.agentId === agentId && c.at.startsWith(dateIso));
  const acts = agentActivities(agentId).filter((a) => a.at.startsWith(dateIso));
  return {
    prospectsCreated: acts.filter((a) => a.kind === 'creation').length,
    visits: checks.filter((c) => c.kind.startsWith('visite')).length,
    gaps: checks.filter((c) => c.gapM != null && c.gapM > 200).length,
    collected: OPS().filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).reduce((s, o) => s + o.amount, 0),
    receipts: OPS().filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).length,
    relances: acts.filter((a) => a.kind === 'whatsapp' || a.kind === 'appel').length,
    conversions: acts.filter((a) => a.kind === 'etape' && a.stageTo === 'converti').length,
  };
};

/** Tous les commerciaux actifs du périmètre, enrichis de leur zone. */
export const agentsWithZone = (scope: CountryScope) =>
  agentsInScope(scope).map((a) => ({ ...a, zone: zoneNameOfAgent(a.id) }));

/** Check-ins d'un commercial pour une date (écrans 57-58). */
export const checkinsOf = (agentId: string, day: string): FieldCheckIn[] =>
  CHECKINS().filter((c) => c.agentId === agentId && c.at.startsWith(day)).sort((a, b) => a.at.localeCompare(b.at));

export type { FieldAgent, FieldCheckIn, Prospect, ProspectActivity, SupervisionDataset, WorkDay, Zone };
