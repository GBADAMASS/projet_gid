import { useState } from 'react';
import { Trophy } from 'lucide-react';
import { Card, CardBody, CardHeader, DataTable, Flag, Kpi, PageHeader, Progress, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { agenciesIn, agencyById, agentsIn } from '@/data/selectors';
import { fcfa } from '@/lib/format';

/** Écran 36 — Performances des agents et des agences (section H). Source : Onboarding dashboard_04 (retenu) ; AZO tableaudebord_03 écarté. */
export default function PerformancePage() {
  const { scope } = useApp();
  const [period, setPeriod] = useState<'mois' | 'trimestre' | 'annee'>('mois');
  const agents = agentsIn(scope).filter((a) => a.active).map((a, i) => ({ ...a, visits: 98 - i * 6, payments: 74 - i * 5, revenue: 2_180_000 - i * 180_000, rate: 94 - i * 3 }));
  const agencies = agenciesIn(scope).map((g, i) => ({ ...g, revenue: 5_850_000 - i * 700_000, rate: 92 - i * 4 }));
  return (
    <>
      <PageHeader title="Performances commerciales" actions={<Segmented value={period} onChange={setPeriod} options={[{ value: 'mois', label: 'Mois' }, { value: 'trimestre', label: 'Trimestre' }, { value: 'annee', label: 'Année' }]} />} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Taux de visite global" value="86 %" hint="412 / 479 clients planifiés" />
        <Kpi label="Meilleur agent" value={agents[0]?.fullName ?? '—'} icon={<Trophy size={16} />} hint={agents[0] && fcfa(agents[0].revenue)} />
        <Kpi label="Meilleure agence" value={agencies[0]?.name ?? '—'} hint={agencies[0] && fcfa(agencies[0].revenue)} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Classement des agents" />
        <DataTable rows={agents} rowKey={(a) => a.id} columns={[
          { key: 'r', header: '#', render: (a) => <span className="text-ink-subtle num">{agents.indexOf(a) + 1}</span> },
          { key: 'n', header: 'Agent', render: (a) => <span className="font-medium">{a.fullName}</span> },
          { key: 'g', header: 'Agence', render: (a) => <span className="flex items-center gap-2"><Flag code={a.country} className="h-3 w-[18px]" />{agencyById(a.agencyId)?.name}</span> },
          { key: 'v', header: 'Visites', align: 'right', render: (a) => <span className="num">{a.visits}</span> },
          { key: 'p', header: 'Paiements', align: 'right', render: (a) => <span className="num">{a.payments}</span> },
          { key: 'm', header: 'Recettes validées', align: 'right', render: (a) => <span className="font-semibold num">{fcfa(a.revenue)}</span> },
          { key: 't', header: 'Taux de collecte', className: 'w-44', render: (a) => <div className="flex items-center gap-2"><Progress value={a.rate} size="sm" tone={a.rate < 80 ? 'warning' : 'success'} /><span className="text-xs num">{a.rate} %</span></div> },
        ]} />
      </Card>
      <h2 className="mb-3 mt-6 text-sm font-semibold">Agences</h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {agencies.map((g, i) => (
          <Card key={g.id}><CardBody>
            <div className="flex items-center justify-between"><p className="text-sm font-semibold">{i + 1}. {g.name}</p><Flag code={g.country} className="h-3 w-[18px]" /></div>
            <p className="mt-2 text-xl font-semibold num">{fcfa(g.revenue)}</p>
            <div className="mt-3 flex items-center gap-2"><Progress value={g.rate} size="sm" /><span className="text-xs text-ink-muted num">{g.rate} %</span></div>
            <p className="mt-1 text-xs text-ink-subtle">Taux d'objectif · resp. {g.managerName}</p>
          </CardBody></Card>
        ))}
      </div>
    </>
  );
}
