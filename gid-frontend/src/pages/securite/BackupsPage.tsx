import { CheckCircle2, DatabaseBackup, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';

const ROWS = [
  { id: 'b1', at: '10/12/2026 03:00', kind: 'Automatique', size: '428 Mo', ok: true },
  { id: 'b2', at: '09/12/2026 03:00', kind: 'Automatique', size: '426 Mo', ok: true },
  { id: 'b3', at: '08/12/2026 14:12', kind: 'Manuelle (Admin central)', size: '425 Mo', ok: true },
  { id: 'b4', at: '08/12/2026 03:00', kind: 'Automatique', size: '424 Mo', ok: true },
];

/** Écran 48 — Sauvegardes (section J). Source : AZO securite_02 + Camara sauvegardes. */
export default function BackupsPage() {
  return (
    <>
      <PageHeader title="Sauvegardes" subtitle="Chiffrées, conservées 30 jours, copie hors site" actions={<Button icon={<DatabaseBackup size={16} />}>Lancer une sauvegarde</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Dernière sauvegarde" value="03:00" hint="Aujourd'hui · réussie" tone="success" />
        <Kpi label="Fréquence" value="Quotidienne" />
        <Kpi label="Rétention" value="30 jours" />
        <Kpi label="Dernier test de restauration" value="01/12" icon={<ShieldCheck size={16} />} hint="Réussi en 14 min" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Historique" />
        <DataTable rows={ROWS} rowKey={(r) => r.id} columns={[
          { key: 'd', header: 'Date', render: (r) => <span className="num">{r.at}</span> },
          { key: 'k', header: 'Type', render: (r) => r.kind },
          { key: 's', header: 'Taille', render: (r) => <span className="num">{r.size}</span> },
          { key: 'e', header: 'Chiffrement', render: () => 'AES-256' },
          { key: 'o', header: 'État', render: (r) => r.ok && <Badge tone="success" icon={<CheckCircle2 size={12} />}>Réussie</Badge> },
          { key: 'x', header: '', align: 'right', render: () => <Button size="sm" variant="ghost">Restaurer…</Button> },
        ]} />
      </Card>
    </>
  );
}
