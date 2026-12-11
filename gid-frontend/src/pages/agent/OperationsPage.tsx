import { useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { Button, Card, DataTable, Kpi, Notice, PageHeader, Segmented, SyncBadge, ValidationBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { clientById } from '@/data/store';
import { dateTime, fcfa, time } from '@/lib/format';
import { useAgentData } from './_agent';

/**
 * Écran 23 — Mes opérations & synchronisation (sections C, E).
 * Source : Onboarding agent_05 + AZO agent_06. Le « mode hors ligne » (Onboarding agent_06, AZO agent_08) devient un état de la page, pas un écran séparé.
 */
export default function OperationsPage() {
  const { online } = useApp();
  const { operations, today } = useAgentData();
  const [f, setF] = useState<'all' | 'local' | 'synchronise'>('all');
  const rows = operations.filter((o) => f === 'all' || o.sync === f);
  const local = operations.filter((o) => o.sync === 'local');

  return (
    <>
      <PageHeader title="Mes opérations" subtitle="Statut de synchronisation et de validation comptable"
        actions={<Button icon={<RefreshCw size={16} />} disabled={!online || !local.length}>Synchroniser ({local.length})</Button>} />
      {!online && <Notice tone="offline" icon={<CloudOff size={18} />} className="mb-4" title="Vous êtes hors ligne">Vous pouvez continuer à travailler. Les {local.length} opération(s) locales partiront automatiquement au retour du réseau.</Notice>}
      <div className="mb-5 grid grid-cols-3 gap-3">
        <Kpi label="Déclaré aujourd'hui" value={fcfa(today.reduce((s, o) => s + o.amount, 0))} />
        <Kpi label="Sur l'appareil" value={local.length} tone={local.length ? 'warning' : 'success'} />
        <Kpi label="Rejetées" value={operations.filter((o) => o.validation === 'rejete').length} tone="danger" />
      </div>
      <Segmented className="mb-4" value={f} onChange={setF} options={[{ value: 'all', label: 'Toutes' }, { value: 'local', label: 'Non synchronisées' }, { value: 'synchronise', label: 'Synchronisées' }]} />
      <div className="space-y-2 md:hidden">
        {rows.map((o) => (
          <Card key={o.id} className="p-4">
            <div className="flex justify-between"><p className="font-semibold num">{fcfa(o.amount)} · {clientById(o.clientId)?.fullName}</p></div>
            <p className="text-xs text-ink-subtle">Reçu {o.receiptNumber} · saisi {dateTime(o.capturedAt)}{o.syncedAt && ` · envoyé ${time(o.syncedAt)}`}</p>
            <div className="mt-2 flex gap-2"><SyncBadge status={o.sync} /><ValidationBadge status={o.validation} /></div>
            {o.rejectReason && <p className="mt-2 text-xs text-danger">Motif : {o.rejectReason}</p>}
          </Card>
        ))}
      </div>
      <Card className="hidden md:block">
        <DataTable rows={rows} rowKey={(o) => o.id} columns={[
          { key: 'c', header: 'Client', render: (o) => <span className="font-medium">{clientById(o.clientId)?.fullName}</span> },
          { key: 'r', header: 'Reçu', render: (o) => <span className="num">{o.receiptNumber}</span> },
          { key: 'm', header: 'Montant', align: 'right', render: (o) => <span className="font-semibold num">{fcfa(o.amount)}</span> },
          { key: 'd', header: 'Saisie', render: (o) => <span className="num">{dateTime(o.capturedAt)}</span> },
          { key: 's', header: 'Envoi', render: (o) => <span className="num">{o.syncedAt ? dateTime(o.syncedAt) : '—'}</span> },
          { key: 'sy', header: 'Synchro', render: (o) => <SyncBadge status={o.sync} /> },
          { key: 'v', header: 'Comptabilité', render: (o) => <div><ValidationBadge status={o.validation} />{o.rejectReason && <p className="mt-1 text-xs text-danger">{o.rejectReason}</p>}</div> },
        ]} />
      </Card>
    </>
  );
}
