import { useMemo, useState } from 'react';
import { Badge, Card, CardBody, CardHeader, DataTable, PageHeader, Segmented, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { fcfa } from '@/lib/format';
import { HEAT_META, prospects, prospectAgents, STAGE_META, type ProspectStage } from './fieldData';

const stages: ProspectStage[] = ['nouveau', 'contacte', 'interesse', 'negociation', 'converti', 'perdu'];

/** Écran 59 — Pipeline des prospects, kanban et vue liste. */
export default function ProspectPipelinePage() {
  const { scope } = useApp();
  const [view, setView] = useState<'kanban' | 'liste'>('kanban');
  const [agent, setAgent] = useState('all');
  const [heat, setHeat] = useState('all');
  const rows = useMemo(() => prospects(scope).filter((p) => (agent === 'all' || `${p.agent} · ${p.agency}` === agent) && (heat === 'all' || p.heat === heat)), [scope, agent, heat]);

  return (
    <>
      <PageHeader title="Pipeline des prospects" subtitle="Conversion prospect vers client, par étape et par commercial" actions={<div className="flex flex-wrap gap-2"><Segmented value={view} onChange={setView} options={[{ value: 'kanban', label: 'Kanban' }, { value: 'liste', label: 'Liste' }]} /><Select className="h-10 w-56" value={agent} onChange={(e) => setAgent(e.target.value)}><option value="all">Tous les commerciaux</option>{prospectAgents.map((a) => <option key={a}>{a}</option>)}</Select><Select className="h-10 w-36" value={heat} onChange={(e) => setHeat(e.target.value)}><option value="all">Tous scores</option><option value="chaud">Chauds</option><option value="tiede">Tièdes</option><option value="froid">Froids</option></Select></div>} />
      {view === 'kanban' ? <div className="grid gap-4 overflow-x-auto pb-4 xl:grid-cols-6">
        {stages.map((stage) => { const items = rows.filter((p) => p.stage === stage); return <Card key={stage} className="min-w-[230px]"><CardHeader title={STAGE_META[stage].label} action={<span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs num">{items.length}</span>} /><CardBody className="space-y-3">{items.map((p) => <div key={p.id} className="rounded-lg border border-line p-3"><div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{p.name}</p><Badge tone={HEAT_META[p.heat].tone}>{HEAT_META[p.heat].label}</Badge></div><p className="mt-2 text-xs text-ink-muted">{p.product} · {fcfa(p.estimatedAmount)}</p><p className="mt-2 text-[11px] text-ink-subtle">{p.agent} · {p.daysWithoutAction} j sans action</p></div>)}{items.length === 0 && <p className="py-8 text-center text-xs text-ink-subtle">Aucun prospect</p>}</CardBody></Card>; })}
      </div> : <Card><CardHeader title="Vue liste" subtitle={`${rows.length} prospects`} /><CardBody><DataTable rows={rows} rowKey={(p) => p.id} columns={[{ key: 'n', header: 'Prospect', render: (p) => <span className="font-medium">{p.name}</span> }, { key: 'q', header: 'Quartier', render: (p) => `${p.district}, ${p.city}` }, { key: 'e', header: 'Étape', render: (p) => <Badge tone={STAGE_META[p.stage].tone}>{STAGE_META[p.stage].label}</Badge> }, { key: 's', header: 'Score', render: (p) => <Badge tone={HEAT_META[p.heat].tone}>{HEAT_META[p.heat].label}</Badge> }, { key: 'm', header: 'Montant', align: 'right', render: (p) => <span className="num">{fcfa(p.estimatedAmount)}</span> }, { key: 'a', header: 'Prochaine action', render: (p) => <span className="text-xs">{p.action}</span> }]} /></CardBody></Card>}
    </>
  );
}
