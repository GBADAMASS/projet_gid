import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CASH_SUMMARY, COUNTRIES } from '@/data/store';
import { fcfa, pct } from '@/lib/format';
import { AXIS, CHART_COLORS, GRID, millions } from '@/lib/chart';

/** Écran 30 — Déclaré / reçu / validé (section F, H). Source : Fintech compta_05 (retenu) ; AZO compta_04 écarté. */
export default function AnalysisPage() {
  const { scope } = useApp();
  const list = COUNTRIES.filter((c) => scope === 'ALL' || c.code === scope).map((c) => ({ name: c.name, ...CASH_SUMMARY[c.code] }));
  const t = list.reduce((a, r) => ({ declared: a.declared + r.declared, received: a.received + r.received, validated: a.validated + r.validated }), { declared: 0, received: 0, validated: 0 });
  return (
    <>
      <PageHeader title="Déclaré vs validé" subtitle="Distinction entre l'argent déclaré sur le terrain et l'argent reçu puis validé — décembre 2026" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Déclaré (terrain)" value={fcfa(t.declared)} />
        <Kpi label="Reçu (caisse / MoMo)" value={fcfa(t.received)} />
        <Kpi label="Validé (comptabilité)" value={fcfa(t.validated)} tone="success" />
        <Kpi label="Taux de validation" value={pct((t.validated / t.declared) * 100, 1)} hint={`Écart : ${fcfa(t.declared - t.validated)}`} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Comparatif par pays" />
        <CardBody className="h-72">
          <ResponsiveContainer>
            <BarChart data={list} barGap={4}>
              <CartesianGrid {...GRID} /><XAxis dataKey="name" {...AXIS} /><YAxis {...AXIS} tickFormatter={millions} />
              <Tooltip formatter={(v: number) => fcfa(v)} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="declared" name="Déclaré" fill={CHART_COLORS.declared} radius={[4, 4, 0, 0]} />
              <Bar dataKey="received" name="Reçu" fill={CHART_COLORS.received} radius={[4, 4, 0, 0]} />
              <Bar dataKey="validated" name="Validé" fill={CHART_COLORS.validated} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>
      <Card className="mt-6">
        <DataTable rows={list} rowKey={(r) => r.name} columns={[
          { key: 'n', header: 'Pays', render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 'd', header: 'Déclaré', align: 'right', render: (r) => <span className="num">{fcfa(r.declared)}</span> },
          { key: 'r', header: 'Reçu', align: 'right', render: (r) => <span className="num">{fcfa(r.received)}</span> },
          { key: 'v', header: 'Validé', align: 'right', render: (r) => <span className="font-semibold text-success num">{fcfa(r.validated)}</span> },
          { key: 'e', header: 'Non validé', align: 'right', render: (r) => <span className="text-danger num">{fcfa(r.declared - r.validated)}</span> },
          { key: 'p', header: 'Taux', className: 'w-48', render: (r) => <div className="flex items-center gap-2"><Progress value={(r.validated / r.declared) * 100} tone="success" size="sm" /><span className="text-xs num">{pct((r.validated / r.declared) * 100)}</span></div> },
        ]} />
      </Card>
    </>
  );
}
