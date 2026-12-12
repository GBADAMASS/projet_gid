import { PROSPECTS, PROSPECT_ACTIVITIES, AGENTS, OPERATIONS, WORK_DAYS, FIELD_CHECKINS, ZONES } from '@/data/store';
import { agencyById } from '@/data/selectors';
import type { Agent, CountryScope, Prospect, ProspectActivity, ProspectHeat, ProspectStage } from '@/types/domain';
import type { Tone } from '@/components/ui/Badge';
import { fcfa } from '@/lib/format';

/** Helpers du module K — lisent le store hydraté par GET /prospection. */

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

export const prospectsIn = (scope: CountryScope) =>
  PROSPECTS.filter((p) => scope === 'ALL' || p.country === scope);

export const prospectById = (id: string) => PROSPECTS.find((p) => p.id === id);

export const agentName = (id: string) => AGENTS.find((a) => a.id === id)?.fullName ?? '—';
export const agentZone = (id: string) => {
  const a = AGENTS.find((x) => x.id === id);
  return a ? (agencyById(a.agencyId)?.name ?? '') : '';
};
export const prospectAgent = (p: Prospect) => `${agentName(p.agentId)} · ${agentZone(p.agentId)}`;

/** Statut de tournée du jour pour un agent (écran 57). */
export function workDayStatus(agentId: string, date: string): 'en_tournee' | 'termine' | 'pas_demarre' {
  const w = WORK_DAYS.find((x) => x.agentId === agentId && x.date === date);
  if (!w || !w.startedAt) return 'pas_demarre';
  return w.endedAt ? 'termine' : 'en_tournee';
}

/** Dernier check-in d'un agent aujourd'hui. */
export const lastCheckIn = (agentId: string, date: string) =>
  FIELD_CHECKINS.filter((c) => c.agentId === agentId && c.at.startsWith(date))
    .sort((a, b) => b.at.localeCompare(a.at))[0];

/** Nombre de prospects et de clients visités aujourd'hui par un agent. */
export const todayStats = (agentId: string, date: string) => {
  const checks = FIELD_CHECKINS.filter((c) => c.agentId === agentId && c.at.startsWith(date));
  return {
    visits: checks.filter((c) => c.kind.startsWith('visite')).length,
    prospects: new Set(checks.map((c) => c.prospectId).filter(Boolean)).size,
    collected: OPERATIONS.filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(date)).reduce((s, o) => s + o.amount, 0),
  };
};

export const agentsInScope = (scope: CountryScope) =>
  AGENTS.filter((a) => a.active && (scope === 'ALL' || a.country === scope));

export const zonesInScope = (scope: CountryScope) =>
  ZONES.filter((z) => scope === 'ALL' || z.country === scope);

/* ---------- Helpers partagés par les écrans 57–63 ---------- */

export const zoneOfAgent = (agentId: string) => ZONES.find((z) => z.agentId === agentId);
export const zoneNameOfAgent = (agentId: string) => zoneOfAgent(agentId)?.name ?? agencyById(AGENTS.find((a) => a.id === agentId)?.agencyId ?? '')?.name ?? '—';

/** Jours sans action : écart entre aujourd'hui et la dernière activité/création. */
export const daysWithoutAction = (p: Prospect) => {
  const times = PROSPECT_ACTIVITIES.filter((a) => a.prospectId === p.id).map((a) => a.at).concat([p.createdAt]).sort();
  const last = times[times.length - 1];
  return Math.max(0, Math.floor((Date.now() - new Date(last).getTime()) / 86_400_000));
};

/** Nombre d'interactions enregistrées pour un prospect. */
export const activityCount = (prospectId: string) =>
  PROSPECT_ACTIVITIES.filter((a) => a.prospectId === prospectId).length;

export const ACTIVITY_LABEL: Record<ProspectActivity['kind'], string> = {
  creation: 'Création de la fiche', visite: 'Visite terrain', appel: 'Appel',
  whatsapp: 'Message WhatsApp', relation: 'Relation', etape: 'Changement d’étape',
  reaffectation: 'Réaffectation', perdu: 'Marqué perdu',
};

/** Événements du fil d'activité (écran 58) : pointages, check-ins, activités prospects, versements. */
export interface FieldEvent { at: string; kind: 'pointage' | 'checkin' | 'prospect' | 'versement' | 'ecart'; title: string; detail: string; tone: 'primary' | 'action' | 'success' | 'warning' | 'muted'; }

export const fieldEvents = (agentId: string, dateIso: string): FieldEvent[] => {
  const ev: FieldEvent[] = [];
  const day = WORK_DAYS.find((w) => w.agentId === agentId && w.date === dateIso);
  if (day?.startedAt) ev.push({ at: day.startedAt, kind: 'pointage', title: 'Début de tournée pointé', detail: `Précision GPS ${day.startAccuracy ?? '—'} m`, tone: 'primary' });
  if (day?.endedAt) ev.push({ at: day.endedAt, kind: 'pointage', title: 'Fin de tournée pointée', detail: 'Clôture de la journée', tone: 'primary' });
  FIELD_CHECKINS.filter((c) => c.agentId === agentId && c.at.startsWith(dateIso)).forEach((c) => {
    const name = c.prospectId ? prospectById(c.prospectId)?.fullName : null;
    const gap = c.gapM != null && c.gapM > 200;
    ev.push({
      at: c.at, kind: gap ? 'ecart' : 'checkin',
      title: name ? `Visite · ${name}` : c.kind === 'pointage_debut' ? 'Pointage de début' : c.kind === 'pointage_fin' ? 'Pointage de fin' : 'Check-in',
      detail: gap ? `Écart GPS de ${c.gapM} m` : c.note ?? `Précision ${c.accuracy ?? '—'} m`,
      tone: gap ? 'warning' : c.kind.startsWith('visite') ? 'success' : 'muted',
    });
  });
  const prospectIds = new Set(PROSPECTS.filter((p) => p.agentId === agentId).map((p) => p.id));
  PROSPECT_ACTIVITIES.filter((a) => a.userId === agentId || prospectIds.has(a.prospectId))
    .filter((a) => a.at.startsWith(dateIso)).forEach((a) => {
      const p = prospectById(a.prospectId);
      ev.push({ at: a.at, kind: 'prospect', title: `${ACTIVITY_LABEL[a.kind]}${p ? ` · ${p.fullName}` : ''}`, detail: a.note ?? (a.stageTo ? `Étape : ${STAGE_META[a.stageTo].label}` : ''), tone: a.kind === 'creation' ? 'action' : 'muted' });
    });
  OPERATIONS.filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).forEach((o) => {
    ev.push({ at: o.capturedAt!, kind: 'versement', title: 'Versement encaissé', detail: `Reçu #${o.receiptNumber ?? o.id} · ${fcfa(o.amount)}`, tone: 'success' });
  });
  return ev.sort((a, b) => a.at.localeCompare(b.at));
};

export const agentLabel = (a: Agent) => {
  const ag = agencyById(a.agencyId);
  return ag ? `${a.fullName} · ${ag.name}` : a.fullName;
};

export const agentStats = (agentId: string, dateIso: string) => {
  const checks = FIELD_CHECKINS.filter((c) => c.agentId === agentId && c.at.startsWith(dateIso));
  const prospectIds = PROSPECTS.filter((p) => p.agentId === agentId).map((p) => p.id);
  return {
    prospectsCreated: PROSPECT_ACTIVITIES.filter((a) => a.kind === 'creation' && a.userId === agentId && a.at.startsWith(dateIso)).length,
    visits: checks.filter((c) => c.kind.startsWith('visite')).length,
    gaps: checks.filter((c) => c.gapM != null && c.gapM > 200).length,
    collected: OPERATIONS.filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).reduce((s, o) => s + o.amount, 0),
    receipts: OPERATIONS.filter((o) => o.agentId === agentId && o.capturedAt?.startsWith(dateIso)).length,
    relances: PROSPECT_ACTIVITIES.filter((a) => (a.kind === 'whatsapp' || a.kind === 'appel') && a.userId === agentId && a.at.startsWith(dateIso)).length,
    conversions: PROSPECT_ACTIVITIES.filter((a) => a.kind === 'etape' && a.stageTo === 'converti' && prospectIds.includes(a.prospectId) && a.at.startsWith(dateIso)).length,
  };
};

/** Tous les commerciaux actifs du périmètre, enrichis de leur zone. */
export const agentsWithZone = (scope: CountryScope) =>
  agentsInScope(scope).map((a) => ({ ...a, zone: zoneNameOfAgent(a.id) }));
