import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge, Button, Card, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { agentsIn, agencyById } from '@/data/selectors';
import { date, fcfa, today } from '@/lib/format';

interface Row { id: string; agent: string; agency: string; declared: number; handed: number; confirmed: boolean }

/** Écran 29 — Rapprochement de caisse : argent déclaré vs effectivement remis (section F). Source : Camara comptabilit_rapprochement_de_caisse. */
export default function ReconciliationPage() {
  const { scope } = useApp();
  const seed = [[275000, 275000, false], [340000, 315000, false], [285000, 285000, true], [240000, 240000, true]] as const;
  const rows: Row[] = agentsIn(scope).filter((a) => a.active).map((a, i) => {
    const [declared, handed, confirmed] = seed[i % seed.length];
    return { id: a.id, agent: a.fullName, agency: agencyById(a.agencyId)!.name, declared, handed, confirmed };
  });
  const decl = rows.reduce((s, r) => s + r.declared, 0);
  const hand = rows.reduce((s, r) => s + r.handed, 0);
  return (
    <>
      <PageHeader title="Rapprochement de caisse" subtitle={`Remises de fonds des agents — ${date(today())}`} breadcrumb={['Comptabilité']} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Déclaré par les agents" value={fcfa(decl)} />
        <Kpi label="Remis en caisse" value={fcfa(hand)} tone="success" />
        <Kpi label="Écart total" value={fcfa(hand - decl)} tone={hand - decl < 0 ? 'danger' : 'success'} icon={<AlertTriangle size={16} />} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Remises par agent" />
        <DataTable rows={rows} rowKey={(r) => r.id} columns={[
          { key: 'a', header: 'Agent', render: (r) => <div><p className="font-medium">{r.agent}</p><p className="text-xs text-ink-subtle">{r.agency}</p></div> },
          { key: 'd', header: 'Déclaré', align: 'right', render: (r) => <span className="num">{fcfa(r.declared)}</span> },
          { key: 'h', header: 'Remis', align: 'right', render: (r) => <span className="num">{fcfa(r.handed)}</span> },
          { key: 'e', header: 'Écart', align: 'right', render: (r) => <span className={r.handed - r.declared < 0 ? 'font-semibold text-danger num' : 'text-ink-subtle num'}>{fcfa(r.handed - r.declared)}</span> },
          { key: 's', header: 'Statut', render: (r) => r.confirmed ? <Badge tone="success" icon={<CheckCircle2 size={12} />}>Confirmé</Badge> : r.handed < r.declared ? <Badge tone="danger">Écart à justifier</Badge> : <Badge tone="warning">À confirmer</Badge> },
          { key: 'x', header: '', align: 'right', render: (r) => !r.confirmed && <Button size="sm" variant={r.handed < r.declared ? 'secondary' : 'primary'}>{r.handed < r.declared ? 'Signaler un écart' : 'Confirmer la réception'}</Button> },
        ]} />
      </Card>
    </>
  );
}
