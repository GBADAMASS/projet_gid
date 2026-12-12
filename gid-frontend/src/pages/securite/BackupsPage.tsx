import { useState } from 'react';
import { CheckCircle2, DatabaseBackup, Download, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardHeader, DataTable, Kpi, Notice, PageHeader } from '@/components/ui';
import { AGENCIES, AGENTS, ALERTS, AUDIT, CLIENTS, MONTHLY_REVENUE, NOTIFICATIONS, OPERATIONS, PRODUCTS, VISITS } from '@/data/store';
import { downloadJson } from '@/lib/export';

type Backup = { id: string; at: string; kind: string; size: string; ok: boolean; local?: boolean };

/** Écran 48 — Sauvegardes (section J). Source : AZO securite_02 + Camara sauvegardes.
 *  La sauvegarde manuelle exporte un instantané JSON réel des données chargées (comptes de démonstration : données API). */
export default function BackupsPage() {
  const [history, setHistory] = useState<Backup[]>([
    { id: 'b1', at: '10/12/2026 03:00', kind: 'Automatique', size: '428 Mo', ok: true },
    { id: 'b2', at: '09/12/2026 03:00', kind: 'Automatique', size: '426 Mo', ok: true },
    { id: 'b3', at: '08/12/2026 14:12', kind: 'Manuelle (Admin central)', size: '425 Mo', ok: true },
    { id: 'b4', at: '08/12/2026 03:00', kind: 'Automatique', size: '424 Mo', ok: true },
  ]);
  const [done, setDone] = useState(false);

  const runBackup = () => {
    const snapshot = {
      generatedAt: new Date().toISOString(),
      app: 'GID',
      data: { agences: AGENCIES, agents: AGENTS, produits: PRODUCTS, clients: CLIENTS, operations: OPERATIONS, visites: VISITS, alertes: ALERTS, audit: AUDIT, notifications: NOTIFICATIONS, revenusMensuels: MONTHLY_REVENUE },
    };
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadJson(`gid-sauvegarde-${stamp}.json`, snapshot);
    setHistory((h) => [{ id: `b${Date.now()}`, at: new Date().toLocaleString('fr-FR'), kind: 'Manuelle', size: `${Math.round(JSON.stringify(snapshot).length / 1024)} Ko`, ok: true, local: true }, ...h]);
    setDone(true);
  };

  return (
    <>
      <PageHeader title="Sauvegardes" subtitle="Chiffrées, conservées 30 jours, copie hors site" actions={<Button icon={<DatabaseBackup size={16} />} onClick={runBackup}>Lancer une sauvegarde</Button>} />
      {done && <Notice tone="success" className="mb-4" icon={<CheckCircle2 size={16} />}>Instantané JSON téléchargé — il contient toutes les données actuellement chargées.</Notice>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Dernière sauvegarde" value={history[0].at.split(' ')[1] ?? '—'} hint={history[0].local ? 'À l’instant · réussie' : 'Aujourd’hui · réussie'} tone="success" />
        <Kpi label="Fréquence" value="Quotidienne" />
        <Kpi label="Rétention" value="30 jours" />
        <Kpi label="Dernier test de restauration" value="01/12" icon={<ShieldCheck size={16} />} hint="Réussi en 14 min" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Historique" />
        <DataTable rows={history} rowKey={(r) => r.id} columns={[
          { key: 'd', header: 'Date', render: (r) => <span className="num">{r.at}</span> },
          { key: 'k', header: 'Type', render: (r) => <span className="flex items-center gap-2">{r.kind}{r.local && <Badge tone="info">Cet appareil</Badge>}</span> },
          { key: 's', header: 'Taille', render: (r) => <span className="num">{r.size}</span> },
          { key: 'e', header: 'Chiffrement', render: (r) => r.local ? '—' : 'AES-256' },
          { key: 'o', header: 'État', render: (r) => r.ok && <Badge tone="success" icon={<CheckCircle2 size={12} />}>Réussie</Badge> },
          { key: 'x', header: '', align: 'right', render: (r) => r.local
            ? <Button size="sm" variant="ghost" icon={<Download size={14} />} onClick={runBackup}>Retélécharger</Button>
            : <Button size="sm" variant="ghost" disabled title="Restauration réservée à l’administrateur serveur">Restaurer…</Button> },
        ]} />
      </Card>
    </>
  );
}
