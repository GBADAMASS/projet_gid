import { Plus } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, DataTable, Flag, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS } from '@/data/store';
import { agenciesIn, agentsIn } from '@/data/selectors';

/** Écran 45 — Agences & affectation des agents (section I). Source : AZO admin_04 + Camara affectation agents ↔ agences. */
export default function AssignmentsPage() {
  const { scope } = useApp();
  const agencies = agenciesIn(scope);
  return (
    <>
      <PageHeader title="Agences & affectations" actions={<Button icon={<Plus size={16} />}>Nouvelle agence</Button>} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {agencies.map((g) => (
          <Card key={g.id}><CardBody>
            <div className="flex items-center justify-between"><p className="font-semibold">{g.name}</p><Flag code={g.country} className="h-3 w-[18px]" /></div>
            <p className="text-xs text-ink-subtle">{g.city} · resp. {g.managerName}</p>
            <p className="mt-3 text-sm"><span className="font-semibold num">{agentsIn(scope).filter((a) => a.agencyId === g.id).length}</span> agents · <span className="font-semibold num">{CLIENTS.filter((c) => c.agencyId === g.id).length}</span> clients</p>
          </CardBody></Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader title="Affectation des agents" subtitle="Changer d'agence transfère l'accès aux clients selon la règle choisie dans Paramètres" />
        <DataTable rows={agentsIn(scope)} rowKey={(a) => a.id} columns={[
          { key: 'n', header: 'Agent', render: (a) => <span className="font-medium">{a.fullName}</span> },
          { key: 'c', header: 'Clients affectés', align: 'right', render: (a) => <span className="num">{CLIENTS.filter((c) => c.agentId === a.id).length}</span> },
          { key: 'g', header: 'Agence', render: (a) => <Select className="h-9 w-56" defaultValue={a.agencyId}>{agenciesIn(a.country).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select> },
          { key: 'x', header: '', align: 'right', render: () => <Button size="sm" variant="secondary">Enregistrer</Button> },
        ]} />
      </Card>
    </>
  );
}
