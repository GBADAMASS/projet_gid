import { Link } from 'react-router-dom';
import { AlertTriangle, CloudOff, TrendingUp, Users, Wallet } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertBadge, Card, CardBody, CardHeader, Flag, Kpi, PageHeader, Progress } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CASH_SUMMARY, COUNTRIES, MONTHLY_REVENUE, PRODUCTS } from '@/data/store';
import { alertsIn, clientsIn, operationsIn } from '@/data/selectors';
import { fcfa, num } from '@/lib/format';
import { AXIS, CHART_COLORS, GRID } from '@/lib/chart';

/**
 * Écran 34 — Tableau de bord central (section H). Un seul écran, piloté par le sélecteur Togo / Niger / Mali / Consolidé.
 * Source : Camara tableau_de_bord_togo + Onboarding dashboard_01. Écartés : Onboarding dashboard_02 (vue pays = même écran filtré), ALY 10, AZO tableaudebord_01.
 */
export default function DashboardPage() {
  const { scope } = useApp();
  const countries = COUNTRIES.filter((c) => scope === 'ALL' || c.code === scope);
  const cash = countries.reduce((a, c) => ({ d: a.d + CASH_SUMMARY[c.code].declared, r: a.r + CASH_SUMMARY[c.code].received, v: a.v + CASH_SUMMARY[c.code].validated }), { d: 0, r: 0, v: 0 });
  const pendingSync = operationsIn(scope).filter((o) => o.sync === 'local').length;
  const balances = clientsIn(scope).flatMap((c) => c.purchases).reduce((s, p) => s + p.price - p.paidValidated, 0);
  const title = scope === 'ALL' ? 'Vue consolidée — 3 pays' : `Tableau de bord — ${COUNTRIES.find((c) => c.code === scope)!.name}`;

  return (
    <>
      <PageHeader title={title} subtitle="Décembre 2026 · données validées par la comptabilité" breadcrumb={['Direction']} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="Recettes validées (mois)" value={fcfa(cash.v)} tone="brand" icon={<TrendingUp size={16} />} hint="+4,2 % vs novembre" />
        <Kpi label="Clients enregistrés" value={num(scope === 'ALL' ? 4812 + 1931 + 1640 : { TG: 4812, NE: 1931, ML: 1640 }[scope])} icon={<Users size={16} />} hint="+142 ce mois" />
        <Kpi label="Soldes portefeuilles clients" value={fcfa(balances * 410)} icon={<Wallet size={16} />} />
        <Kpi label="Opérations en attente de synchro" value={pendingSync} tone={pendingSync ? 'warning' : 'success'} icon={<CloudOff size={16} />} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Évolution des recettes validées" subtitle="En millions de FCFA — 6 derniers mois" />
          <CardBody className="h-72">
            <ResponsiveContainer>
              <LineChart data={MONTHLY_REVENUE}>
                <CartesianGrid {...GRID} /><XAxis dataKey="month" {...AXIS} /><YAxis {...AXIS} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1).replace('.', ',')} M FCFA`} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                {countries.map((c) => <Line key={c.code} type="monotone" dataKey={c.code} name={c.name} stroke={CHART_COLORS[c.code]} strokeWidth={2.5} dot={false} />)}
              </LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Déclaré / reçu / validé" subtitle="Décembre 2026" />
          <CardBody className="space-y-4">
            {[['Déclaré par les agents', cash.d, 'action'], ['Reçu en caisse', cash.r, 'action'], ['Validé comptabilité', cash.v, 'success']].map(([l, v, t]) => (
              <div key={l as string}>
                <div className="mb-1 flex justify-between text-sm"><span className="text-ink-muted">{l}</span><span className="font-semibold num">{fcfa(v as number)}</span></div>
                <Progress value={((v as number) / cash.d) * 100} tone={t as 'action' | 'success'} />
              </div>
            ))}
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning-ink">Écart non validé : {fcfa(cash.d - cash.v)}</p>
          </CardBody>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {scope === 'ALL' && (
          <Card>
            <CardHeader title="Recettes par pays" />
            <CardBody className="space-y-4">
              {COUNTRIES.map((c) => (
                <div key={c.code} className="flex items-center gap-3">
                  <Flag code={c.code} /><span className="flex-1 text-sm">{c.name}</span><span className="font-semibold num">{fcfa(CASH_SUMMARY[c.code].validated)}</span>
                </div>
              ))}
            </CardBody>
          </Card>
        )}
        <Card>
          <CardHeader title="Produits les plus demandés" action={<Link to="/direction/produits" className="text-xs font-medium text-action">Détail</Link>} />
          <ul className="divide-y divide-line">
            {[...PRODUCTS].sort((a, b) => b.interestCount - a.interestCount).slice(0, 5).map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 px-5 py-2.5 text-sm"><span className="w-4 text-ink-subtle num">{i + 1}</span><span className="flex-1">{p.name}</span><span className="text-ink-muted num">{p.interestCount}</span></li>
            ))}
          </ul>
        </Card>
        <Card className={scope === 'ALL' ? '' : 'xl:col-span-2'}>
          <CardHeader title="Alertes & incidents" action={<Link to="/alertes" className="text-xs font-medium text-action">Tout voir</Link>} />
          <ul className="divide-y divide-line">
            {alertsIn(scope).slice(0, 4).map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                <AlertTriangle size={16} className={a.level === 'critique' ? 'mt-0.5 text-danger' : 'mt-0.5 text-warning'} />
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{a.title}</p><p className="truncate text-xs text-ink-subtle">{a.detail}</p></div>
                <AlertBadge level={a.level} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
