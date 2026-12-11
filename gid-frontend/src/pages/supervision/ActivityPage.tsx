import { useState } from 'react';
import { Badge, Card, DataTable, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { auditIn } from '@/data/selectors';
import { dateTime } from '@/lib/format';

/** Écran 33 — Historique des connexions et opérations des agents (section G). Source : AZO supervision_03 + ALY 10e. */
export default function ActivityPage() {
  const { scope } = useApp();
  const [f, setF] = useState<'all' | 'cnx' | 'ops'>('all');
  const rows = auditIn(scope).filter((e) => f === 'all' || (f === 'cnx' ? /connexion/i.test(e.action) : !/connexion/i.test(e.action)));
  return (
    <>
      <PageHeader title="Connexions & activité" subtitle="Traçabilité des agents et des équipes" />
      <Segmented className="mb-4" value={f} onChange={setF} options={[{ value: 'all', label: 'Tout' }, { value: 'cnx', label: 'Connexions' }, { value: 'ops', label: 'Opérations' }]} />
      <Card>
        <DataTable rows={rows} rowKey={(e) => e.id} columns={[
          { key: 'd', header: 'Date', render: (e) => <span className="num">{dateTime(e.at)}</span> },
          { key: 'u', header: 'Utilisateur', render: (e) => <span className="font-medium">{e.actor}</span> },
          { key: 'a', header: 'Action', render: (e) => /échec/i.test(e.action) ? <Badge tone="danger">{e.action}</Badge> : e.action },
          { key: 't', header: 'Détail', render: (e) => <span className="text-ink-muted">{e.target}</span> },
          { key: 'ip', header: 'Adresse IP', render: (e) => <span className="font-mono text-xs text-ink-subtle">{e.ip}</span> },
        ]} />
      </Card>
    </>
  );
}
