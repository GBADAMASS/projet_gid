import { Download } from 'lucide-react';
import { Button, Card, DataTable, Kpi, PageHeader, ValidationBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { clientById } from '@/data/store';
import { agentById, operationsIn } from '@/data/selectors';
import { downloadCsv } from '@/lib/export';
import { dateTime, fcfa } from '@/lib/format';

/** Écran 28 — Journal des validations (qui a validé quoi, quand). Source : Fintech compta_04 ; AZO compta_03 écarté. */
export default function JournalPage() {
  const { scope } = useApp();
  const rows = operationsIn(scope).filter((o) => o.validation !== 'en_attente').sort((a, b) => (b.validatedAt ?? '').localeCompare(a.validatedAt ?? ''));
  const valid = rows.filter((o) => o.validation === 'valide');
  return (
    <>
      <PageHeader title="Journal des validations" subtitle="Historique non modifiable de toutes les décisions comptables" breadcrumb={['Comptabilité']}
        actions={<Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadCsv(`journal-validations-${scope}.csv`,
  ['Décision le', 'Par', 'Décision', 'Reçu', 'Client', 'Agent', 'Montant', 'Motif'],
  rows.map((o) => [o.validatedAt ? dateTime(o.validatedAt) : '', o.validatedBy ?? '', o.validation === 'valide' ? 'Validée' : o.validation === 'rejete' ? 'Rejetée' : 'En attente', o.receiptNumber, clientById(o.clientId)?.fullName ?? '', agentById(o.agentId)?.fullName ?? '', o.amount, o.rejectReason ?? '']))}>Exporter</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Décisions" value={rows.length} /><Kpi label="Validées" value={valid.length} tone="success" />
        <Kpi label="Rejetées" value={rows.length - valid.length} tone="danger" /><Kpi label="Montant validé" value={fcfa(valid.reduce((s, o) => s + o.amount, 0))} />
      </div>
      <Card className="mt-6">
        <DataTable rows={rows} rowKey={(o) => o.id} columns={[
          { key: 'd', header: 'Décision le', render: (o) => <span className="num">{o.validatedAt && dateTime(o.validatedAt)}</span> },
          { key: 'v', header: 'Par', render: (o) => <span className="font-medium">{o.validatedBy}</span> },
          { key: 's', header: 'Décision', render: (o) => <ValidationBadge status={o.validation} /> },
          { key: 'r', header: 'Reçu', render: (o) => <span className="num">{o.receiptNumber}</span> },
          { key: 'c', header: 'Client', render: (o) => clientById(o.clientId)?.fullName },
          { key: 'a', header: 'Agent', render: (o) => agentById(o.agentId)?.fullName },
          { key: 'm', header: 'Montant', align: 'right', render: (o) => <span className="font-semibold num">{fcfa(o.amount)}</span> },
          { key: 'mo', header: 'Motif', render: (o) => <span className="text-ink-muted">{o.rejectReason ?? '—'}</span> },
        ]} />
      </Card>
    </>
  );
}
