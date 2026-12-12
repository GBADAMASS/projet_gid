import { useState } from 'react';
import { Badge, Card, CardBody, CardHeader, DataTable, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';

const rankings = [
  { rank: 1, name: 'Afi Mensah', agency: 'Agence Bè', country: 'TG', prospects: 18, conversions: 5, amount: 720000, rate: '27,8 %', delta: '+2' },
  { rank: 2, name: 'Fatou Ibrahim', agency: 'Agence Plateau', country: 'NE', prospects: 14, conversions: 3, amount: 430000, rate: '21,4 %', delta: '+1' },
  { rank: 3, name: 'Moussa Keïta', agency: 'Agence Hamdallaye', country: 'ML', prospects: 22, conversions: 4, amount: 560000, rate: '18,2 %', delta: '0' },
  { rank: 4, name: 'Amadou Camara', agency: 'Agence Hamdallaye', country: 'ML', prospects: 16, conversions: 2, amount: 310000, rate: '12,5 %', delta: '-1' },
];

/** Écran 62 — Classement des commerciaux. */
export default function SalesRankingPage() {
  const { scope } = useApp();
  const [group, setGroup] = useState<'agence' | 'pays'>('agence');
  const rows = rankings.filter((r) => scope === 'ALL' || r.country === scope);
  return <>
    <PageHeader title="Classement des commerciaux" subtitle="Performance du mois par agence ou par pays" actions={<Select className="h-10 w-48" value={group} onChange={(e) => setGroup(e.target.value as typeof group)}><option value="agence">Par agence</option><option value="pays">Par pays</option></Select>} />
    <div className="mb-6 grid gap-4 md:grid-cols-3">{rows.slice(0,3).map((r,i) => <Card key={r.name} className={cn('p-5 text-center', i===0 && 'border-warning/40 bg-warning-soft/40')}><p className="text-xs uppercase tracking-wider text-ink-subtle">{i===0 ? '1er' : `${i+1}e`}</p><p className="mt-2 text-lg font-semibold">{r.name}</p><p className="text-sm text-ink-muted">{r.agency} · {r.country}</p><p className="mt-3 text-2xl font-bold num">{new Intl.NumberFormat('fr-FR').format(r.amount)} FCFA</p><Badge tone={i===0?'warning':'neutral'}>{r.delta === '0' ? 'Stable' : r.delta.startsWith('+') ? `+${r.delta.slice(1)} rang` : `${r.delta} rang`}</Badge></Card>)}</div>
    <Card><CardHeader title="Classement détaillé" subtitle="Taux de conversion et évolution mensuelle" /><CardBody><DataTable rows={rows} rowKey={(r) => r.name} columns={[{ key:'r',header:'#',render:(r)=><span className="font-bold num">{r.rank}</span>},{key:'n',header:'Commercial',render:(r)=><div><p className="font-medium">{r.name}</p><p className="text-xs text-ink-subtle">{r.agency}</p></div>},{key:'p',header:'Prospects',align:'right',render:(r)=><span className="num">{r.prospects}</span>},{key:'c',header:'Conversions',align:'right',render:(r)=><span className="num">{r.conversions}</span>},{key:'t',header:'Taux',render:(r)=><span className="num">{r.rate}</span>},{key:'m',header:'Encaissé',align:'right',render:(r)=><span className="num">{new Intl.NumberFormat('fr-FR').format(r.amount)} FCFA</span>},{key:'e',header:'Évolution',render:(r)=><Badge tone={r.delta==='0'?'neutral':r.delta.startsWith('+')?'success':'danger'}>{r.delta==='0'?'Stable':r.delta.startsWith('+')?`+${r.delta.slice(1)}`:r.delta}</Badge>}]} /></CardBody></Card>
  </>;
}
