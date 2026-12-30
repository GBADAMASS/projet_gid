import { useEffect, useState } from 'react';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS, VISITS } from '@/data/store';
import { agenciesIn, agencyById, agentsIn } from '@/data/selectors';
import { supervisionApi, type SupAlert, type SupCommercial } from '@/lib/supervision-api';
import { date, dateTime, today, yesterday } from '@/lib/format';

/**
 * Écran 31 — Supervision des agents et des agences (module SUP).
 */
export default function SupervisionPage() {
  const { scope, dataVersion } = useApp();
  const [agency, setAgency] = useState('all');
  const [apiCommercials, setApiCommercials] = useState<SupCommercial[]>([]);
  const [alerts, setAlerts] = useState<SupAlert[]>([]);

  useEffect(() => {
    supervisionApi.commercials().then(setApiCommercials).catch(() => {});
    supervisionApi.alerts('ouverte').then(setAlerts).catch(() => {});
  }, [dataVersion, scope]);

  const fallbackAgents = agentsIn(scope).map((a) => ({
    id: a.id,
    fullName: a.fullName,
    phone: a.phone,
    agencyId: a.agencyId,
    active: a.active,
    workDayStatus: a.online ? 'ouverte' : null,
    lastLoginAt: a.lastSeen,
  }));
  const baseRows = apiCommercials.length > 0 ? apiCommercials : fallbackAgents;
  const agents = baseRows.filter((a) => agency === 'all' || a.agencyId === agency);

  const stats = (id: string) => {
    const v = VISITS.filter((x) => x.agentId === id);
    return { clients: CLIENTS.filter((c) => c.agentId === id).length, done: v.filter((x) => x.done).length, planned: v.length };
  };
  const totalDone = agents.reduce((s, a) => s + stats(a.id).done, 0);
  const totalPlanned = agents.reduce((s, a) => s + stats(a.id).planned, 0);

  return (
    <>
      <PageHeader title="Supervision terrain" subtitle={`Commerciaux, pointage et alertes — ${date(today())}`}
        actions={<Select className="h-10 w-56" value={agency} onChange={(e) => setAgency(e.target.value)}>
          <option value="all">Toutes les agences</option>{agenciesIn(scope).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Commerciaux actifs" value={`${agents.filter((a) => a.active).length} / ${agents.length}`}
          hint={`${agents.filter((a) => a.workDayStatus === 'ouverte').length} journée(s) ouverte(s)`} />
        <Kpi label="Visites réalisées" value={`${totalDone} / ${totalPlanned}`} />
        <Kpi label="Alertes ouvertes" value={alerts.length} tone={alerts.length ? 'warning' : 'success'} />
        <Kpi label="Inactifs > 24 h" value={agents.filter((a) => !a.workDayStatus && (!a.lastLoginAt || a.lastLoginAt < yesterday())).length} tone="danger" />
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Suivi des commerciaux" />
          <DataTable rows={agents} rowKey={(a) => a.id} columns={[
            { key: 'n', header: 'Commercial', render: (a) => <div><p className="font-medium">{a.fullName}</p><p className="text-xs text-ink-subtle">{a.agencyId ? agencyById(a.agencyId)?.name : '—'}</p></div> },
            { key: 'c', header: 'Clients', align: 'right', render: (a) => <span className="num">{stats(a.id).clients}</span> },
            { key: 'v', header: 'Visites', className: 'w-40', render: (a) => { const s = stats(a.id); return s.planned ? <div className="flex items-center gap-2"><Progress value={(s.done / s.planned) * 100} size="sm" /><span className="text-xs num">{s.done}/{s.planned}</span></div> : <span className="text-ink-subtle">—</span>; } },
            { key: 'l', header: 'Dernière activité', render: (a) => <span className="text-ink-muted num">{a.lastLoginAt ? dateTime(a.lastLoginAt) : '—'}</span> },
            { key: 's', header: 'Journée', render: (a) => !a.active ? <Badge>Désactivé</Badge> : a.workDayStatus === 'ouverte' ? <Badge tone="success">Pointé</Badge> : a.workDayStatus === 'cloturee' ? <Badge tone="info">Clôturée</Badge> : <Badge tone="offline">Non pointé</Badge> },
          ]} />
        </Card>
        <Card>
          <CardHeader title="Alertes récentes" />
          <CardBody className="space-y-3">
            {alerts.length === 0 && <p className="text-sm text-ink-subtle">Aucune alerte ouverte.</p>}
            {alerts.map((al) => (
              <div key={al.id} className="rounded-lg border border-line p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{al.kind}</span>
                  <Badge tone={al.severity === 'haute' ? 'danger' : 'warning'}>{al.severity}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-subtle">{dateTime(al.createdAt)}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
