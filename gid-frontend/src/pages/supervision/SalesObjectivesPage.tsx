import { Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { fcfa } from '@/lib/format';
import { prospects } from './fieldData';

const agents = [
  { name: 'Afi Mensah', agency: 'Agence Bè', prospects: 18, conversions: 5, amount: 720000, conversionRate: 27.8, delay: 9 },
  { name: 'Moussa Keïta', agency: 'Agence Hamdallaye', prospects: 22, conversions: 4, amount: 560000, conversionRate: 18.2, delay: 14 },
  { name: 'Fatou Ibrahim', agency: 'Agence Plateau', prospects: 14, conversions: 3, amount: 430000, conversionRate: 21.4, delay: 11 },
  { name: 'Amadou Camara', agency: 'Agence Hamdallaye', prospects: 16, conversions: 2, amount: 310000, conversionRate: 12.5, delay: 18 },
];

/** Écran 61 — Objectifs et performance des commerciaux. */
export default function SalesObjectivesPage() {
  const { scope } = useApp();
  const count = prospects(scope).length;
  return <>
    <PageHeader title="Objectifs et performance" subtitle={`Mois en cours · ${scope === 'ALL' ? 'vue consolidée' : scope}`} actions={<button className="btn-primary h-10 px-4 text-sm">Définir les objectifs du mois</button>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Prospects créés" value={count} /><Kpi label="Conversions" value="14" /><Kpi label="Taux de conversion" value="19,4 %" /><Kpi label="Encaissé" value={fcfa(2020000)} /></div>
    <Card className="mt-6"><CardHeader title="Réalisation par commercial" subtitle="Objectifs mensuels et indicateurs de conversion" /><CardBody><DataTable rows={agents} rowKey={(a) => a.name} columns={[{ key:'n',header:'Commercial',render:(a)=><div><p className="font-medium">{a.name}</p><p className="text-xs text-ink-subtle">{a.agency}</p></div>},{key:'p',header:'Prospects',align:'right',render:(a)=><span className="num">{a.prospects} / 30</span>},{key:'c',header:'Conversions',align:'right',render:(a)=><span className="num">{a.conversions} / 8</span>},{key:'e',header:'Encaissé',align:'right',render:(a)=><span className="num">{fcfa(a.amount)}</span>},{key:'t',header:'Taux',render:(a)=><span className="num">{a.conversionRate.toFixed(1).replace('.',',')} %</span>},{key:'d',header:'Délai moyen',render:(a)=><span className="num">{a.delay} j</span>}]} /></CardBody></Card>
    <div className="mt-5 grid gap-5 lg:grid-cols-2"><Card><CardHeader title="Progression des prospects" /><CardBody className="space-y-4">{agents.map((a) => <div key={a.name}><div className="mb-1 flex justify-between text-sm"><span>{a.name}</span><span className="num">{a.prospects}/30</span></div><Progress value={(a.prospects/30)*100} size="sm" /></div>)}</CardBody></Card><Card><CardHeader title="Progression des conversions" /><CardBody className="space-y-4">{agents.map((a) => <div key={a.name}><div className="mb-1 flex justify-between text-sm"><span>{a.name}</span><span className="num">{a.conversions}/8</span></div><Progress value={(a.conversions/8)*100} tone="success" size="sm" /></div>)}</CardBody></Card></div>
  </>;
}
