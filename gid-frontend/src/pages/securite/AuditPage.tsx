import { Download, Lock } from 'lucide-react';
import { Badge, Button, Card, DataTable, Flag, PageHeader } from '@/components/ui';
import { ROLE_LABEL } from '@/components/layout/navigation';
import { useApp } from '@/context/AppContext';
import { auditIn } from '@/data/selectors';
import { dateTime } from '@/lib/format';

/** Écran 47 — Journal d'audit des opérations sensibles (section J). Source : AZO securite_01 + Camara journal d'audit. */
export default function AuditPage() {
  const { scope } = useApp();
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3">Journal d'audit <Badge icon={<Lock size={12} />}>Non modifiable</Badge></span>}
        subtitle="Prix, comptes, validations, connexions, exports" actions={<Button variant="secondary" icon={<Download size={16} />}>Exporter</Button>} />
      <Card>
        <DataTable rows={auditIn(scope)} rowKey={(e) => e.id} columns={[
          { key: 'd', header: 'Date', render: (e) => <span className="num">{dateTime(e.at)}</span> },
          { key: 'u', header: 'Auteur', render: (e) => <div><p className="font-medium">{e.actor}</p><p className="text-xs text-ink-subtle">{ROLE_LABEL[e.role]}</p></div> },
          { key: 'a', header: 'Action', render: (e) => e.action },
          { key: 't', header: 'Objet', render: (e) => <span className="text-ink-muted">{e.target}</span> },
          { key: 'p', header: 'Pays', render: (e) => <Flag code={e.country} className="h-3 w-[18px]" /> },
          { key: 'ip', header: 'IP', render: (e) => <span className="font-mono text-xs text-ink-subtle">{e.ip}</span> },
        ]} />
      </Card>
    </>
  );
}
