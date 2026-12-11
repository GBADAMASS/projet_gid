import { BellRing } from 'lucide-react';
import { Badge, Button, Card, DataTable, Notice, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { VISITS, clientById } from '@/data/store';
import { agencyById, agentById, agentsIn } from '@/data/selectors';
import { date, today } from '@/lib/format';

/**
 * Écran 32 — Clients non visités à la clôture + motifs (section G).
 * Source : AZO supervision_02 + tablette_04 (fusionnés), mise en forme Camara.
 */
export default function UnvisitedPage() {
  const { scope } = useApp();
  const rows = VISITS.filter((v) => !v.done && (scope === 'ALL' || clientById(v.clientId)?.country === scope));
  return (
    <>
      <PageHeader title="Clients non visités" subtitle={`À la clôture du ${date(today())}`} />
      <Notice tone="warning" icon={<BellRing size={18} />} className="mb-5" title="Notifications envoyées à 18:00">Les superviseurs d'agence ont été prévenus des visites manquées. Les motifs absents sont signalés en rouge.</Notice>
      <Card>
        <DataTable rows={rows} rowKey={(v) => v.id} columns={[
          { key: 'c', header: 'Client', render: (v) => <div><p className="font-medium">{clientById(v.clientId)?.fullName}</p><p className="text-xs text-ink-subtle">{clientById(v.clientId)?.district}</p></div> },
          { key: 'a', header: 'Agent', render: (v) => agentById(v.agentId)?.fullName },
          { key: 'g', header: 'Agence', render: (v) => agencyById(agentById(v.agentId)!.agencyId)?.name },
          { key: 'm', header: 'Motif déclaré', render: (v) => v.reason ? <span>{v.reason}</span> : <Badge tone="danger">Motif manquant</Badge> },
          { key: 'r', header: 'Réaffecter', render: (v) => <Select className="h-9 w-44" defaultValue={v.agentId}>{agentsIn(scope).map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}</Select> },
          { key: 'x', header: '', align: 'right', render: () => <Button size="sm" variant="secondary">Planifier demain</Button> },
        ]} />
      </Card>
    </>
  );
}
