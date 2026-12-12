import { useState } from 'react';
import { Card, CardBody, CardHeader, DataTable, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { dateTime, time } from '@/lib/format';
import { prospectAgents, prospects } from './fieldData';

const events = [
  { at: '2026-12-11T09:12:00', actor: 'Afi Mensah', action: 'Pointage de début', detail: 'Position GPS · précision 8 m' },
  { at: '2026-12-11T09:38:00', actor: 'Afi Mensah', action: 'Prospect créé', detail: 'Kossi Amegbor · Bè' },
  { at: '2026-12-11T10:05:00', actor: 'Afi Mensah', action: 'Check-in prospect', detail: 'Kossi Amegbor · Tokoin' },
  { at: '2026-12-11T10:22:00', actor: 'Afi Mensah', action: 'Relance planifiée', detail: 'Aïssata Traoré · Bamako' },
  { at: '2026-12-11T11:10:00', actor: 'Afi Mensah', action: 'Écart GPS signalé', detail: 'Écart de 240 m avec le prospect' },
];

/** Écran 58 — Fil d’activité d’un commercial. */
export default function FieldActivityPage() {
  const { scope } = useApp();
  const [agent, setAgent] = useState(prospectAgents[0] ?? 'all');
  const [day, setDay] = useState('2026-12-11');
  const items = prospects(scope).filter((p) => agent === 'all' || `${p.agent} · ${p.agency}` === agent);

  return (
    <>
      <PageHeader title="Fil d’activité d’un commercial" subtitle="Chronologie horodatée des actions terrain" actions={<div className="flex gap-2"><Select className="h-10 w-64" value={agent} onChange={(e) => setAgent(e.target.value)}><option value="all">Tous les commerciaux</option>{prospectAgents.map((a) => <option key={a}>{a}</option>)}</Select><input type="date" className="input h-10" value={day} onChange={(e) => setDay(e.target.value)} /></div>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card><CardHeader title="Chronologie du jour" subtitle={`${dateTime(`${day}T08:00:00`)} — 17:30`} /><CardBody className="relative space-y-5 before:absolute before:bottom-5 before:left-[15px] before:top-5 before:w-px before:bg-line">
          {events.filter(() => agent === 'all' || events[0].actor === agent.split(' · ')[0]).map((e, i) => <div key={i} className="relative flex gap-4 pl-10"><span className="absolute left-0 top-1 h-8 w-8 rounded-full border-4 border-white bg-action-soft text-center text-xs font-semibold leading-7 text-action">{time(e.at)}</span><div><p className="text-sm font-medium">{e.action}</p><p className="text-xs text-ink-muted">{e.actor} · {e.detail}</p></div></div>)}
        </CardBody></Card>
        <div className="space-y-5"><Card><CardHeader title="KPI du jour" /><CardBody className="space-y-4">{[['Prospects créés','4'],['Visites réalisées','7'],['Relances','5'],['Conversions','1']].map(([a,b]) => <div key={a} className="flex justify-between text-sm"><span className="text-ink-muted">{a}</span><strong className="num">{b}</strong></div>)}</CardBody></Card><Card><CardHeader title="Prospects liés" /><DataTable rows={items.slice(0,4)} rowKey={(p) => p.id} columns={[{ key:'n',header:'Nom',render:(p)=><span className="text-sm font-medium">{p.name}</span>},{key:'d',header:'Quartier',render:(p)=>p.district}]} /></Card></div>
      </div>
    </>
  );
}
