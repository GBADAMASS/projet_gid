import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Repeat2 } from 'lucide-react';
import { Badge, Button, Card, DataTable, Field, Modal, ModalFooter, PageHeader, Select, Textarea } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { api, ApiError } from '@/lib/api';
import { date, dateTime, fcfa } from '@/lib/format';
import { AGENTS, PROSPECT_ACTIVITIES } from '@/data/store';
import { agentById } from '@/data/selectors';
import {
  ACTIVITY_LABEL, activityCount, agentName, HEAT_META, prospectById,
  SOURCE_LABEL, STAGE_META, zoneNameOfAgent,
} from './fieldData';
import type { ProspectActivity } from '@/types/domain';

const ACTIVITY_ICON: Record<ProspectActivity['kind'], string> = {
  creation: '＋', visite: '◎', appel: '☎', whatsapp: '✆', relation: '◇',
  etape: '→', reaffectation: '⇄', perdu: '✕',
};

/** Écran 60 — Fiche prospect côté superviseur (maquette Stitch). */
export default function ProspectDetailPage() {
  const { id } = useParams();
  const { scope, refresh } = useApp();
  const prospect = prospectById(id ?? '');
  const [modal, setModal] = useState(false);
  const [newAgentId, setNewAgentId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activities = useMemo(
    () => prospect ? PROSPECT_ACTIVITIES.filter((a) => a.prospectId === prospect.id).sort((a, b) => b.at.localeCompare(a.at)) : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prospect?.id],
  );

  if (!prospect || (scope !== 'ALL' && prospect.country !== scope)) {
    return <PageHeader title="Fiche prospect" subtitle="Prospect introuvable pour ce périmètre." />;
  }

  const currentAgent = agentById(prospect.agentId);
  const targets = AGENTS.filter((a) => a.active && a.id !== prospect.agentId && (scope === 'ALL' || a.country === scope));

  const reassign = async () => {
    if (!reason.trim() || !newAgentId) return;
    setSaving(true); setError('');
    try {
      await api(`/prospection/prospects/${prospect.id}/reassign`, { body: { agentId: Number(newAgentId), reason: reason.trim() } });
      setModal(false); setReason('');
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erreur lors de la réaffectation.');
    } finally { setSaving(false); }
  };

  const authorName = (a: ProspectActivity) => agentName(a.userId) !== '—' ? agentName(a.userId) : a.userId;

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {prospect.fullName}
            <Badge tone="info">Étape : {STAGE_META[prospect.stage].label}</Badge>
            <Badge tone={HEAT_META[prospect.heat].tone}>Score : {HEAT_META[prospect.heat].label}</Badge>
          </span>
        }
        breadcrumb={['Pipeline des prospects']}
        actions={<Button icon={<Repeat2 size={16} />} onClick={() => { setNewAgentId(targets[0]?.id ?? ''); setModal(true); }}>Réaffecter le prospect</Button>}
      />
      <Link to="/supervision/pipeline" className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-action hover:underline">
        <ArrowLeft size={14} /> Retour au pipeline
      </Link>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Colonne gauche */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Card className="p-6">
            <h2 className="mb-4 border-b border-line pb-3 text-base font-semibold text-ink">Identité & localisation</h2>
            <dl className="flex flex-col gap-3 text-sm">
              <Row k="Téléphone" v={prospect.phone} />
              <Row k="Quartier / Ville" v={`${prospect.district}, ${prospect.city}`} />
              <Row k="Source" v={SOURCE_LABEL[prospect.source] ?? prospect.source} />
              <Row k="Position GPS" v={prospect.latitude != null ? `${prospect.latitude.toFixed(4)}, ${prospect.longitude?.toFixed(4)} (±${prospect.gpsAccuracy ?? '—'} m)` : 'Non capturée'} />
              <Row k="Consentement" v={prospect.consentAt ? `Validé · ${dateTime(prospect.consentAt)}` : 'Non renseigné'} tone={prospect.consentAt ? 'success' : undefined} />
            </dl>
          </Card>

          <Card className="p-6">
            <h2 className="mb-4 border-b border-line pb-3 text-base font-semibold text-ink">Besoin exprimé</h2>
            <dl className="flex flex-col gap-3 text-sm">
              <Row k="Article" v={prospect.productInterest ?? '—'} />
              <Row k="Budget estimé" v={fcfa(prospect.estimatedAmount)} tone="action" />
              <Row k="Mode souhaité" v={prospect.paymentMode === 'echelonne' ? 'Échelonné' : prospect.paymentMode === 'comptant' ? 'Comptant' : '—'} />
              <Row k="Commercial actuel" v={`${currentAgent?.fullName ?? '—'} · ${zoneNameOfAgent(prospect.agentId)}`} tone="brand" />
              <Row k="Zone" v={prospect.zoneName ?? zoneNameOfAgent(prospect.agentId)} />
              <Row k="Prochaine action" v={prospect.nextAction ?? '—'} sub={prospect.nextActionAt ? date(prospect.nextActionAt) : undefined} />
            </dl>
          </Card>
        </div>

        {/* Colonne droite */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Card>
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="text-base font-semibold text-ink">Historique des échanges</h2>
              <span className="text-xs text-ink-subtle num">{activityCount(prospect.id)} interactions</span>
            </div>
            <div className="flex flex-col gap-5 px-6 py-5">
              {activities.length === 0 && <p className="py-6 text-center text-sm text-ink-subtle">Aucune interaction enregistrée.</p>}
              {activities.map((a) => (
                <div key={a.id} className="flex items-start gap-3 border-b border-line pb-5 last:border-0 last:pb-0">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-action-soft text-action">{ACTIVITY_ICON[a.kind]}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">{ACTIVITY_LABEL[a.kind]}{a.stageTo ? ` → ${STAGE_META[a.stageTo].label}` : ''}</h3>
                      <span className="text-xs text-ink-subtle num">{dateTime(a.at)}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-ink-muted">{a.note ?? authorName(a)}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="text-base font-semibold text-ink">Journal des modifications</h2>
              <span className="text-xs text-ink-subtle">Traçabilité superviseur</span>
            </div>
            <DataTable
              rows={activities}
              rowKey={(a) => a.id}
              columns={[
                { key: 'd', header: 'Date & heure', render: (a) => <span className="text-xs text-ink-muted num">{dateTime(a.at)}</span> },
                { key: 'a', header: 'Auteur', render: (a) => <span className="text-sm font-medium">{authorName(a)}</span> },
                { key: 'ac', header: 'Action', render: (a) => <span className="text-sm">{ACTIVITY_LABEL[a.kind]}{a.stageTo ? ` → ${STAGE_META[a.stageTo].label}` : ''}</span> },
                { key: 'm', header: 'Motif', render: (a) => <span className="text-sm text-ink-muted">{a.note ?? '—'}</span> },
              ]}
            />
          </Card>
        </div>
      </div>

      {/* Modal réaffectation */}
      <Modal open={modal} onClose={() => setModal(false)} title="Réaffecter le prospect">
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => { e.preventDefault(); void reassign(); }}
        >
          <Field label="Nouveau commercial" required>
            <Select value={newAgentId} onChange={(e) => setNewAgentId(e.target.value)}>
              {targets.map((a) => <option key={a.id} value={a.id}>{a.fullName} · {zoneNameOfAgent(a.id)}</option>)}
            </Select>
          </Field>
          <Field label="Motif de réaffectation" required hint="Obligatoire — inscrit au journal d'audit.">
            <Textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="Ex. : Redistribution de secteur suite à surcharge de tournée" />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Annuler</Button>
            <Button type="submit" disabled={saving || !reason.trim() || !newAgentId}>{saving ? 'Envoi…' : 'Confirmer la réaffectation'}</Button>
          </ModalFooter>
        </form>
      </Modal>
    </>
  );
}

function Row({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: 'success' | 'action' | 'brand' }) {
  const color = tone === 'success' ? 'text-success' : tone === 'action' ? 'text-action' : tone === 'brand' ? 'text-brand' : 'text-ink';
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-ink-muted">{k}</dt>
      <dd className={`text-right font-medium ${color}`}>{v}{sub && <span className="block text-xs font-normal text-ink-subtle num">{sub}</span>}</dd>
    </div>
  );
}
