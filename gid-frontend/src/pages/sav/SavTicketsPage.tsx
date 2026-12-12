/**
 * Écran 93 — Tickets SAV (back-office) : tableau de bord, file des tickets, détail avec historique,
 * transitions de statut contrôlées par le serveur, notes (internes ou visibles client), attribution.
 */
import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, Search, UserCheck } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, Notice, PageHeader } from '@/components/ui';
import { SavCategoryBadge, SavPriorityBadge, SavStatusBadge, SavTimeline, WarrantyBadge } from '@/components/sav';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { apiErrorMessage } from '@/lib/api';
import { savApi } from '@/lib/sav-api';
import { SAV_ACTION_LABELS, SAV_STATUS_LABELS } from '@/data/sav';
import type { SavActionType, SavTicket, SavTicketStatus } from '@/types/assistant6';

/** Transitions autorisées (identiques à la machine à états du serveur). */
const NEXT: Record<SavTicketStatus, SavTicketStatus[]> = {
  ouvert: ['diagnostic', 'clos'],
  diagnostic: ['en_reparation', 'echange', 'clos'],
  en_reparation: ['echange', 'clos'],
  echange: ['clos'],
  clos: [],
};
const ACTION_TYPES: SavActionType[] = ['appel', 'visite', 'message', 'diagnostic', 'reparation'];
const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export default function SavTicketsPage() {
  const [status, setStatus] = useState<SavTicketStatus | ''>('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string>();
  const load = useCallback(() => savApi.dashboard({ status: status || undefined }), [status]);
  const { data, loading, error, retry } = useApiResource(load);

  const tickets = useMemo(() => (data?.tickets ?? []).filter((t) => !query
    || `${t.ref} ${t.clientName} ${t.serialValue} ${t.itemName}`.toLowerCase().includes(query.toLowerCase())), [data, query]);
  const overdueIds = new Set((data?.overdue ?? []).map((t) => t.id));
  const kpi = data?.kpi;

  return (
    <>
      <PageHeader title="Service après-vente" subtitle="Tickets des clients de votre périmètre" breadcrumb={['Livraison & SAV']} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi label="Ouverts" value={kpi?.ouvert ?? 0} />
            <Kpi label="En diagnostic" value={kpi?.diagnostic ?? 0} tone="warning" />
            <Kpi label="En réparation" value={kpi?.en_reparation ?? 0} tone="warning" />
            <Kpi label="Délai dépassé" value={data?.overdue.length ?? 0} tone={(data?.overdue.length ?? 0) > 0 ? 'danger' : 'default'} />
            <Kpi label="Clos" value={kpi?.clos ?? 0} tone="success" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_420px]">
            <Card>
              <CardHeader title="Tickets" action={<Badge tone="info">{tickets.length}</Badge>} />
              <CardBody className="flex flex-wrap gap-3 border-b border-line">
                <label className="relative min-w-56 flex-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                  <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Référence, client, n° de série" aria-label="Rechercher un ticket" />
                </label>
                <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as SavTicketStatus | '')} aria-label="Filtrer par statut">
                  <option value="">Tous les statuts</option>
                  {(Object.keys(SAV_STATUS_LABELS) as SavTicketStatus[]).map((s) => <option key={s} value={s}>{SAV_STATUS_LABELS[s]}</option>)}
                </select>
              </CardBody>
              <DataTable rows={tickets} rowKey={(t) => t.id} selectedKey={selected} onRowClick={(t) => setSelected(t.id)} empty="Aucun ticket." columns={[
                { key: 'ref', header: 'Ticket', render: (t) => <div><p className="font-mono text-xs">{t.ref}</p><p className="text-xs text-ink-subtle">{fmt(t.openedAt)}</p></div> },
                { key: 'client', header: 'Client / article', render: (t) => <div><p className="font-medium">{t.clientName}</p><p className="text-xs text-ink-subtle">{t.itemName} · {t.serialValue}</p></div> },
                { key: 'cat', header: 'Problème', render: (t) => <SavCategoryBadge category={t.category} /> },
                { key: 'prio', header: 'Priorité', render: (t) => <div className="flex items-center gap-1"><SavPriorityBadge priority={t.priority} />{overdueIds.has(t.id) && <AlertTriangle size={14} className="text-danger" aria-label="Délai dépassé" />}</div> },
                { key: 'status', header: 'Statut', render: (t) => <SavStatusBadge status={t.status} /> },
              ]} />
            </Card>
            {selected ? <TicketPanel id={selected} onChanged={retry} /> : (
              <Card><CardBody className="py-12 text-center text-sm text-ink-subtle">Sélectionnez un ticket pour le traiter.</CardBody></Card>
            )}
          </div>
        </>
      </ModuleLPageState>
    </>
  );
}

function TicketPanel({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { user } = useApp();
  const load = useCallback(() => savApi.ticketDetail(id), [id]);
  const { data, loading, error, retry } = useApiResource(load);
  const [note, setNote] = useState('');
  const [type, setType] = useState<SavActionType>('message');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(undefined);
    try {
      await fn();
      setNote('');
      retry();
      onChanged();
    } catch (e) {
      setMessage(apiErrorMessage(e) || 'Action refusée.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        {data ? (() => {
          const t: SavTicket = data.ticket;
          return (
            <>
              <CardHeader title={t.ref} subtitle={`${t.clientName} · ${t.clientPhone}`} action={<SavStatusBadge status={t.status} />} />
              <CardBody className="space-y-4 text-sm">
                <div className="space-y-1">
                  <p><b>{t.itemName}</b> · <span className="font-mono">{t.serialValue}</span></p>
                  <div className="flex flex-wrap gap-2"><SavCategoryBadge category={t.category} /><SavPriorityBadge priority={t.priority} /><WarrantyBadge warranty={t.warranty} warrantyEnd={t.warrantyEnd} /></div>
                  <p className="text-ink-muted">{t.description}</p>
                  {t.diagnosis && <p><b>Diagnostic :</b> {t.diagnosis}</p>}
                  {t.resolution && <p><b>Résolution :</b> {t.resolution}</p>}
                  <p className="text-xs text-ink-subtle">Échéance : {fmt(t.slaDeadline)} · Attribué à : {t.assignedToName ?? 'personne'}</p>
                  {t.photos && t.photos.length > 0 && (
                    <div className="flex gap-2 pt-1">{t.photos.map((p, i) => <a key={i} href={p} target="_blank" rel="noreferrer"><img src={p} alt={`Photo ${i + 1}`} className="h-16 w-16 rounded object-cover" /></a>)}</div>
                  )}
                </div>

                {NEXT[t.status].length > 0 && (
                  <div>
                    <p className="mb-2 font-medium">Faire avancer le ticket</p>
                    <div className="flex flex-wrap gap-2">
                      {NEXT[t.status].map((s) => (
                        <Button key={s} size="sm" variant={s === 'clos' ? 'secondary' : 'primary'} disabled={busy}
                          onClick={() => run(() => savApi.updateStatus(t.id, {
                            status: s, note: note.trim() || undefined,
                            ...(s === 'diagnostic' && note.trim() ? { diagnosis: note.trim() } : {}),
                            ...(s === 'clos' && note.trim() ? { resolution: note.trim() } : {}),
                          } as { status: SavTicketStatus; note?: string }))}>
                          → {SAV_STATUS_LABELS[s]}
                        </Button>
                      ))}
                      {['ouvert', 'diagnostic'].includes(t.status) && ['superviseur', 'admin'].includes(user.role) && String(t.assignedTo) !== String(user.id) && (
                        <Button size="sm" variant="secondary" icon={<UserCheck size={14} />} disabled={busy}
                          onClick={() => run(() => savApi.assignTechnician(t.id, { technician_id: String(user.id) }))}>Me l'attribuer</Button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-subtle">La note ci-dessous sert de diagnostic ou de résolution lors du changement de statut.</p>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="font-medium">Ajouter une note</p>
                  <div className="flex gap-2">
                    <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value as SavActionType)} aria-label="Type d'action">
                      {ACTION_TYPES.map((a) => <option key={a} value={a}>{SAV_ACTION_LABELS[a]}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Interne</label>
                  </div>
                  <textarea className="input min-h-20" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Compte rendu d'appel, diagnostic, pièce commandée…" />
                  <Button size="sm" disabled={busy || !note.trim()}
                    onClick={() => run(() => savApi.addAction(t.id, { type, note: note.trim(), is_internal: internal } as { type: string; note: string }))}>Enregistrer la note</Button>
                </div>
                {message && <Notice tone="danger">{message}</Notice>}

                <div>
                  <p className="mb-2 font-medium">Historique</p>
                  <SavTimeline actions={data.actions} />
                </div>
              </CardBody>
            </>
          );
        })() : <></>}
      </ModuleLPageState>
    </Card>
  );
}
