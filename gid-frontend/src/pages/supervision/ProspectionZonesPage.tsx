import { useState } from 'react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { prospects, prospectAgents } from './fieldData';

const zones = [
  { name: 'Centre — Bè / Tokoin', country: 'TG', agent: 'Afi Mensah', prospects: 18, coverage: 82, color: 'bg-action' },
  { name: 'Nord — Hamdallaye', country: 'ML', agent: 'Moussa Keïta', prospects: 22, coverage: 74, color: 'bg-success' },
  { name: 'Plateau', country: 'NE', agent: 'Fatou Ibrahim', prospects: 14, coverage: 68, color: 'bg-warning' },
  { name: 'Ouest — Agoè', country: 'TG', agent: 'Afi Mensah', prospects: 11, coverage: 55, color: 'bg-danger' },
];

/** Écran 63 — Zones de prospection. */
export default function ProspectionZonesPage() {
  const { scope } = useApp();
  const [creating, setCreating] = useState(false);
  const [agent, setAgent] = useState('all');
  const rows = zones.filter((z) => (scope === 'ALL' || z.country === scope) && (agent === 'all' || z.agent === agent));
  const prospectCount = prospects(scope).length;
  return <>
    <PageHeader title="Zones de prospection" subtitle="Secteurs attribués et couverture du terrain" actions={<div className="flex gap-2"><Select className="h-10 w-56" value={agent} onChange={(e) => setAgent(e.target.value)}><option value="all">Tous les commerciaux</option>{prospectAgents.map((a) => <option key={a}>{a}</option>)}</Select><Button onClick={() => setCreating(!creating)}>{creating ? 'Fermer' : 'Créer une zone'}</Button></div>} />
    {creating && <Card className="mb-5"><CardBody className="grid gap-3 md:grid-cols-4"><Select><option>Togo</option><option>Niger</option><option>Mali</option></Select><Select><option>Choisir le quartier</option><option>Bè</option><option>Tokoin</option><option>Hamdallaye</option><option>Plateau</option></Select><Select>{prospectAgents.map((a) => <option key={a}>{a}</option>)}</Select><Button>Enregistrer la zone</Button></CardBody></Card>}
    <div className="grid gap-5 xl:grid-cols-[1fr_360px]"><Card><CardHeader title="Carte des secteurs" subtitle="Répartition géographique des zones" /><CardBody><div className="grid h-80 place-items-center rounded-card bg-brand-soft/40"><div className="text-center"><p className="font-semibold">Carte des quartiers prospectés</p><p className="mt-1 text-sm text-ink-muted">Les zones seront superposées aux check-ins des commerciaux.</p><div className="mt-5 flex justify-center gap-3">{zones.map((z) => <span key={z.name} className={cn('h-3 w-3 rounded-full', z.color)} />)}</div></div></div></CardBody></Card>
      <Card><CardHeader title="Couverture" /><CardBody className="space-y-4">{rows.map((z) => <div key={z.name}><div className="mb-1 flex justify-between text-sm"><span>{z.name}</span><span className="num">{z.coverage} %</span></div><div className="h-2 overflow-hidden rounded-full bg-line"><div className={cn('h-full', z.color)} style={{ width: `${z.coverage}%` }} /></div><p className="mt-1 text-xs text-ink-subtle">{z.agent} · {z.prospects} prospects</p></div>)}</CardBody></Card>
    </div>
    <div className="mt-5"><Card><CardHeader title="Liste des zones" subtitle={`${rows.length} zones · ${prospectCount} prospects dans le périmètre`} /><CardBody><DataTable rows={rows} rowKey={(z) => z.name} columns={[{ key:'n',header:'Zone',render:(z)=><span className="font-medium">{z.name}</span>},{key:'c',header:'Commercial',render:(z)=>z.agent},{key:'p',header:'Prospects',align:'right',render:(z)=><span className="num">{z.prospects}</span>},{key:'t',header:'Couverture',render:(z)=><Badge tone={z.coverage>=75?'success':z.coverage>=60?'warning':'danger'}>{z.coverage} %</Badge>},{key:'a',header:'',render:()=><button className="text-sm font-medium text-action">Modifier</button>}]} /></CardBody></Card></div>
  </>;
}
