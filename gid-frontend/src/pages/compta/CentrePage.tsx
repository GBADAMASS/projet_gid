import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck, Clock, XCircle } from 'lucide-react';
import { Avatar, Button, Card, CardHeader, DataTable, Kpi, PageHeader, Select, SyncBadge, ValidationBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { clientById } from '@/data/store';
import { agenciesIn, agencyById, agentById, operationsIn } from '@/data/selectors';
import { dateTime, fcfa, today } from '@/lib/format';

/** Écran 26 — Centre de traitement des opérations déclarées (section F). Source : Fintech compta_01 (retenu) ; Onboarding compta_01, AZO compta_01, ALY 8 écartés. */
export default function CentrePage() {
  const { scope } = useApp();
  const nav = useNavigate();
  const [agency, setAgency] = useState('all');
  const [status, setStatus] = useState('en_attente');
  const all = operationsIn(scope);
  const rows = all.filter((o) => (agency === 'all' || o.agencyId === agency) && (status === 'all' || o.validation === status));
  const pending = all.filter((o) => o.validation === 'en_attente');

  return (
    <>
      <PageHeader title="Centre de traitement" subtitle="Vérifiez et validez les paiements déclarés par les agents" breadcrumb={['Comptabilité']} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="À traiter" value={pending.length} tone="warning" icon={<Clock size={16} />} hint="Priorité : les plus anciennes" />
        <Kpi label="Montant déclaré en attente" value={fcfa(pending.reduce((s, o) => s + o.amount, 0))} />
        <Kpi label="Validées aujourd'hui" value={all.filter((o) => o.validation === 'valide' && o.validatedAt?.startsWith(today())).length} tone="success" icon={<CheckCheck size={16} />} />
        <Kpi label="Rejetées aujourd'hui" value={all.filter((o) => o.validation === 'rejete' && o.validatedAt?.startsWith(today())).length} tone="danger" icon={<XCircle size={16} />} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Paiements à contrôler" subtitle="Seules les opérations synchronisées peuvent être validées"
          action={<div className="flex gap-2">
            <Select className="h-9 w-44" value={agency} onChange={(e) => setAgency(e.target.value)}>
              <option value="all">Toutes les agences</option>{agenciesIn(scope).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
            <Select className="h-9 w-36" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">Tous statuts</option><option value="en_attente">En attente</option><option value="valide">Validés</option><option value="rejete">Rejetés</option>
            </Select>
          </div>} />
        <DataTable rows={rows} rowKey={(o) => o.id} onRowClick={(o) => nav(`/compta/operations/${o.id}`)} columns={[
          { key: 'c', header: 'Client', render: (o) => <div className="flex items-center gap-2.5"><Avatar name={clientById(o.clientId)!.fullName} size="sm" /><span className="font-medium">{clientById(o.clientId)?.fullName}</span></div> },
          { key: 'a', header: 'Agent / agence', render: (o) => <div><p>{agentById(o.agentId)?.fullName}</p><p className="text-xs text-ink-subtle">{agencyById(o.agencyId)?.name}</p></div> },
          { key: 'r', header: 'Reçu', render: (o) => <span className="num">{o.receiptNumber}</span> },
          { key: 'm', header: 'Déclaré', align: 'right', render: (o) => <span className="font-semibold num">{fcfa(o.amount)}</span> },
          { key: 'd', header: 'Saisie', render: (o) => <span className="num text-ink-muted">{dateTime(o.capturedAt)}</span> },
          { key: 'sy', header: 'Synchro', render: (o) => <SyncBadge status={o.sync} /> },
          { key: 's', header: 'Statut', render: (o) => <ValidationBadge status={o.validation} /> },
          { key: 'x', header: '', align: 'right', render: (o) => <Button size="sm" variant={o.validation === 'en_attente' ? 'primary' : 'secondary'} disabled={o.sync !== 'synchronise'}>Examiner</Button> },
        ]} />
      </Card>
    </>
  );
}
