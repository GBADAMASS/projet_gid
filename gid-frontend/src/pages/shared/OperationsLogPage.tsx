import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button, Card, DataTable, Flag, PageHeader, Segmented, SyncBadge, ValidationBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { clientById } from '@/data/store';
import { agencyById, agentById, operationsIn } from '@/data/selectors';
import { downloadCsv } from '@/lib/export';
import { dateTime, fcfa } from '@/lib/format';

/**
 * Écran 38 — Journal des opérations (sections E, H) : toutes les opérations, dates de saisie et de synchro, agent.
 * Source : Camara op_rations_liste_et_d_tail.
 */
export default function OperationsLogPage() {
  const { scope } = useApp();
  const [f, setF] = useState<'all' | 'local' | 'en_attente'>('all');
  const rows = operationsIn(scope).filter((o) => f === 'all' || (f === 'local' ? o.sync === 'local' : o.validation === 'en_attente')).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  return (
    <>
      <PageHeader title="Journal des opérations" subtitle="Traçabilité complète : agent, reçu, saisie, synchronisation, validation"
        actions={<Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadCsv(`journal-operations-${scope}.csv`,
        ['Reçu', 'Client', 'Agent', 'Agence', 'Montant', 'Saisie', 'Synchro', 'Synchro le', 'Validation'],
        rows.map((o) => [o.receiptNumber, clientById(o.clientId)?.fullName ?? '', agentById(o.agentId)?.fullName ?? '', agencyById(o.agencyId)?.name ?? '', o.amount, dateTime(o.capturedAt), o.sync, o.syncedAt ? dateTime(o.syncedAt) : '', o.validation]))}>Exporter</Button>} />
      <Segmented className="mb-4" value={f} onChange={setF} options={[{ value: 'all', label: 'Toutes' }, { value: 'local', label: 'En attente de synchro' }, { value: 'en_attente', label: 'En attente de validation' }]} />
      <Card>
        <DataTable rows={rows} rowKey={(o) => o.id} columns={[
          { key: 'p', header: '', render: (o) => <Flag code={o.country} className="h-3 w-[18px]" /> },
          { key: 'r', header: 'Reçu', render: (o) => <span className="font-medium num">{o.receiptNumber}</span> },
          { key: 'c', header: 'Client', render: (o) => clientById(o.clientId)?.fullName },
          { key: 'a', header: 'Agent / agence', render: (o) => <div><p>{agentById(o.agentId)?.fullName}</p><p className="text-xs text-ink-subtle">{agencyById(o.agencyId)?.name}</p></div> },
          { key: 'm', header: 'Montant', align: 'right', render: (o) => <span className="font-semibold num">{fcfa(o.amount)}</span> },
          { key: 's', header: 'Saisie', render: (o) => <span className="text-xs num">{dateTime(o.capturedAt)}</span> },
          { key: 'y', header: 'Synchro', render: (o) => <div><SyncBadge status={o.sync} />{o.syncedAt && <p className="mt-1 text-xs text-ink-subtle num">{dateTime(o.syncedAt)}</p>}</div> },
          { key: 'v', header: 'Validation', render: (o) => <ValidationBadge status={o.validation} /> },
        ]} />
      </Card>
    </>
  );
}
