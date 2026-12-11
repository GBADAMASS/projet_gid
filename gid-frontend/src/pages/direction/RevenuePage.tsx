import { useState } from 'react';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, Card, CardBody, CardHeader, DataTable, Flag, Kpi, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CASH_SUMMARY, COUNTRIES, MONTHLY_REVENUE } from '@/data/store';
import { downloadCsv } from '@/lib/export';
import { fcfa } from '@/lib/format';
import { AXIS, CHART_COLORS, GRID } from '@/lib/chart';

/** Écran 35 — Recettes par pays et consolidées (section H). Source : Onboarding dashboard_03 (retenu) ; AZO tableaudebord_02 écarté. */
export default function RevenuePage() {
  const { scope } = useApp();
  const [period, setPeriod] = useState<'mois' | 'trimestre' | 'annee'>('mois');
  const countries = COUNTRIES.filter((c) => scope === 'ALL' || c.code === scope);
  const rows = countries.map((c) => ({ code: c.code, name: c.name, ...CASH_SUMMARY[c.code] }));
  const tot = rows.reduce((a, r) => ({ declared: a.declared + r.declared, received: a.received + r.received, validated: a.validated + r.validated }), { declared: 0, received: 0, validated: 0 });
  return (
    <>
      <PageHeader title="Recettes" subtitle={scope === 'ALL' ? 'Consolidé Togo · Niger · Mali' : countries[0].name}
        actions={<><Segmented value={period} onChange={setPeriod} options={[{ value: 'mois', label: 'Mois' }, { value: 'trimestre', label: 'Trimestre' }, { value: 'annee', label: 'Année' }]} />
          <Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadCsv(`recettes-${scope}-${period}.csv`,
          ['Pays', 'Déclaré', 'Reçu', 'Validé'],
          [...rows.map((r) => [r.name, r.declared, r.received, r.validated]), ...(scope === 'ALL' ? [['Total consolidé', tot.declared, tot.received, tot.validated] as (string | number)[]] : [])])}>Exporter</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Recettes validées" value={fcfa(tot.validated)} tone="brand" />
        <Kpi label="Reçues, non validées" value={fcfa(tot.received - tot.validated)} tone="warning" />
        <Kpi label="Déclarées, non reçues" value={fcfa(tot.declared - tot.received)} tone="danger" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Recettes validées mensuelles" subtitle="Millions de FCFA" />
        <CardBody className="h-72">
          <ResponsiveContainer>
            <BarChart data={MONTHLY_REVENUE}>
              <CartesianGrid {...GRID} /><XAxis dataKey="month" {...AXIS} /><YAxis {...AXIS} /><Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              {countries.map((c) => <Bar key={c.code} dataKey={c.code} name={c.name} stackId="a" fill={CHART_COLORS[c.code]} />)}
            </BarChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>
      <Card className="mt-6">
        <DataTable rows={rows} rowKey={(r) => r.code} columns={[
          { key: 'n', header: 'Pays', render: (r) => <span className="flex items-center gap-2 font-medium"><Flag code={r.code} />{r.name}</span> },
          { key: 'd', header: 'Déclaré', align: 'right', render: (r) => <span className="num">{fcfa(r.declared)}</span> },
          { key: 'r', header: 'Reçu', align: 'right', render: (r) => <span className="num">{fcfa(r.received)}</span> },
          { key: 'v', header: 'Validé', align: 'right', render: (r) => <span className="font-semibold text-success num">{fcfa(r.validated)}</span> },
        ]} />
        {scope === 'ALL' && <div className="flex justify-between border-t border-line bg-surface px-4 py-3 text-sm font-semibold"><span>Total consolidé</span><span className="num">{fcfa(tot.validated)}</span></div>}
      </Card>
    </>
  );
}
