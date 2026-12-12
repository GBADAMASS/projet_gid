import { useMemo, useState } from 'react';
import { Card, CardBody, DataTable, Kpi, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { date } from '@/lib/format';
import { prospects, prospectAgents, STAGE_META } from './fieldData';

/** Écran 57 — Carte terrain en direct (module K). Vue de démonstration basée sur les données de suivi. */
export default function FieldMapPage() {
  const { scope } = useApp();
  const [agent, setAgent] = useState('all');
  const rows = useMemo(() => prospects(scope).filter((p) => agent === 'all' || `${p.agent} · ${p.agency}` === agent), [scope, agent]);
  const active = scope === 'ALL' ? 9 : scope === 'TG' ? 4 : 3;
  const activeAgents = prospectAgents.filter((a) => rows.some((p) => `${p.agent} · ${p.agency}` === a));

  return (
    <>
      <PageHeader title="Carte terrain en direct" subtitle="Dernières positions, visites et zones prospectées" actions={
        <Select className="h-10 w-64" value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="all">Tous les commerciaux</option>{prospectAgents.map((a) => <option key={a}>{a}</option>)}
        </Select>
      } />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Commerciaux actifs" value={active} hint="positions disponibles" />
        <Kpi label="Prospects visités aujourd’hui" value="18" />
        <Kpi label="Zones non couvertes" value="2" tone="warning" />
        <Kpi label="Check-ins à vérifier" value="1" tone="danger" hint="écart GPS > 200 m" />
      </div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardBody>
            <div className="grid h-[430px] place-items-center rounded-card bg-brand-soft/40 p-6 text-center">
              <div><p className="text-lg font-semibold text-ink">Carte interactive des commerciaux</p><p className="mt-1 text-sm text-ink-muted">L’intégration cartographique sera branchée sur les check-ins géolocalisés.</p><p className="mt-5 rounded-full bg-white px-4 py-2 text-xs text-ink-subtle num">{date(new Date().toISOString())} · données {scope === 'ALL' ? 'consolidées' : scope}</p></div>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="space-y-3">
            {activeAgents.map((a) => <div key={a} className="flex items-center justify-between rounded-lg border border-line px-3 py-2"><div><p className="text-sm font-medium">{a}</p><p className="text-xs text-ink-subtle">Dernier pointage : 08:42</p></div><span className="h-2.5 w-2.5 rounded-full bg-success" /></div>)}
            {activeAgents.length === 0 && <p className="py-10 text-center text-sm text-ink-subtle">Aucune position pour ce périmètre.</p>}
          </CardBody>
        </Card>
      </div>
      <div className="mt-5"><Card><CardBody><DataTable rows={rows} rowKey={(p) => p.id} columns={[{ key: 'n', header: 'Prospect', render: (p) => <span className="font-medium">{p.name}</span> }, { key: 'l', header: 'Quartier', render: (p) => `${p.district}, ${p.city}` }, { key: 'e', header: 'Étape', render: (p) => <span className="rounded-full bg-surface-muted px-2 py-1 text-xs">{STAGE_META[p.stage].label}</span> }, { key: 's', header: 'Prochaine action', render: (p) => <span className="text-xs num">{p.action} · {date(p.actionDate)}</span> }]} /></CardBody></Card></div>
    </>
  );
}
