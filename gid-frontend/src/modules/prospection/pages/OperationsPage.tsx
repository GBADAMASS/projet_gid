import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, Card, Notice, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { dateTime } from '@/lib/format';
import { ProspectSyncBadge } from '../components';
import { pendingOpsCount, syncProspection, useProspection } from '../store';
import type { SyncStatus } from '@/types/domain';

/**
 * Opérations du commercial & synchronisation (badges par opération).
 * Route interne au module — la file de reprise hors ligne est gérée
 * par le store du module (localStorage + rejeu sur /api/prospection).
 */
export default function OperationsPage() {
  const { online } = useApp();
  const { ops } = useProspection();
  const [f, setF] = useState<'all' | SyncStatus>('all');
  const [syncing, setSyncing] = useState(false);
  const rows = ops.filter((o) => f === 'all' || o.sync === f);
  const pending = ops.filter((o) => o.sync !== 'synchronise').length + pendingOpsCount();
  const doSync = async () => {
    setSyncing(true);
    try { await syncProspection(); } finally { setSyncing(false); }
  };

  return (
    <>
      <PageHeader title="Opérations & synchronisation"
        subtitle="Prospects et visites saisies sur le terrain"
        actions={<Button size="sm" variant="secondary" className="h-11" icon={<RefreshCw size={15} />} disabled={!online || !pending || syncing} onClick={doSync}>
          {syncing ? 'Synchronisation…' : `Synchroniser (${pending})`}
        </Button>} />
      {!online && <Notice tone="offline" className="mb-4">Hors ligne : les {pending} opération(s) en attente partiront automatiquement au retour du réseau.</Notice>}
      <Segmented className="mb-4" value={f} onChange={(v) => setF(v as typeof f)}
        options={[{ value: 'all', label: 'Toutes' }, { value: 'local', label: 'Locales' }, { value: 'synchronise', label: 'Synchronisées' }, { value: 'echec', label: 'Échecs' }]} />
      {rows.length === 0 && <Card className="p-8 text-center text-sm text-ink-subtle">Aucune opération.</Card>}
      <ul className="space-y-2">
        {rows.map((o) => (
          <li key={o.id}>
            <Card className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{o.label}</p>
                <p className="text-xs text-ink-subtle num">{dateTime(o.at)}</p>
              </div>
              <ProspectSyncBadge sync={o.sync} />
            </Card>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[11px] text-ink-subtle">Les opérations hors ligne sont conservées sur l'appareil et renvoyées automatiquement au retour du réseau.</p>
    </>
  );
}
