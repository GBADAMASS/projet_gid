import { useState } from 'react';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS, VISITS } from '@/data/store';
import { agenciesIn, agencyById, agentsIn } from '@/data/selectors';
import { date, dateTime, today, yesterday } from '@/lib/format';

/**
 * Écran 31 — Supervision des agents et des agences (section G).
 * Source : Camara quipe_terrain_supervision (retenu). Fusionne AZO supervision_01 + supervision_04, ALY 10b, tablette_03.
 */
export default function SupervisionPage() {
  const { scope } = useApp();
  const [agency, setAgency] = useState('all');
  const agents = agentsIn(scope).filter((a) => agency === 'all' || a.agencyId === agency);
  const stats = (id: string) => {
    const v = VISITS.filter((x) => x.agentId === id);
    return { clients: CLIENTS.filter((c) => c.agentId === id).length, done: v.filter((x) => x.done).length, planned: v.length };
  };
  const totalDone = agents.reduce((s, a) => s + stats(a.id).done, 0);
  const totalPlanned = agents.reduce((s, a) => s + stats(a.id).planned, 0);

  return (
    <>
      <PageHeader title="Supervision terrain" subtitle={`Agents, clients affectés et visites — ${date(today())}`}
        actions={<Select className="h-10 w-56" value={agency} onChange={(e) => setAgency(e.target.value)}>
          <option value="all">Toutes les agences</option>{agenciesIn(scope).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Agents actifs" value={`${agents.filter((a) => a.active).length} / ${agents.length}`} hint={`${agents.filter((a) => a.online).length} connectés`} />
        <Kpi label="Visites réalisées" value={`${totalDone} / ${totalPlanned}`} />
        <Kpi label="Non visités à la clôture" value={totalPlanned - totalDone} tone="warning" />
        <Kpi label="Agents hors ligne > 24 h" value={agents.filter((a) => !a.online && a.lastSeen < yesterday()).length} tone="danger" />
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Suivi des agents" />
          <DataTable rows={agents} rowKey={(a) => a.id} columns={[
            { key: 'n', header: 'Agent', render: (a) => <div><p className="font-medium">{a.fullName}</p><p className="text-xs text-ink-subtle">{agencyById(a.agencyId)?.name}</p></div> },
            { key: 'c', header: 'Clients', align: 'right', render: (a) => <span className="num">{stats(a.id).clients}</span> },
            { key: 'v', header: 'Visites', className: 'w-40', render: (a) => { const s = stats(a.id); return s.planned ? <div className="flex items-center gap-2"><Progress value={(s.done / s.planned) * 100} size="sm" /><span className="text-xs num">{s.done}/{s.planned}</span></div> : <span className="text-ink-subtle">—</span>; } },
            { key: 'l', header: 'Dernière activité', render: (a) => <span className="text-ink-muted num">{dateTime(a.lastSeen)}</span> },
            { key: 's', header: 'État', render: (a) => !a.active ? <Badge>Désactivé</Badge> : a.online ? <Badge tone="success">En ligne</Badge> : <Badge tone="offline">Hors ligne</Badge> },
          ]} />
        </Card>
        <Card>
          <CardHeader title="Taux de visite par agence" />
          <CardBody className="space-y-4">
            {agenciesIn(scope).map((ag, i) => {
              const v = [80, 88, 75, 92, 70, 85, 64][i % 7];
              return (
                <div key={ag.id}>
                  <div className="mb-1 flex justify-between text-sm"><span>{ag.name}</span><span className="font-medium num">{v} %</span></div>
                  <Progress value={v} tone={v < 75 ? 'warning' : 'success'} size="sm" />
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
