import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { Badge, Button, Card, DataTable, Flag, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { agencyById, agentById, clientsIn, remaining } from '@/data/selectors';
import { downloadCsv } from '@/lib/export';
import { fcfa } from '@/lib/format';

/** Écran 42 — Dossiers clients (back-office) avec onglet doublons potentiels (section D). Source : Camara recensement_liste_des_clients ; ALY 10d écarté. */
export default function ClientsAdminPage() {
  const { scope } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState<'all' | 'linked' | 'unlinked'>('all');
  const rows = clientsIn(scope).filter((c) => f === 'all' || (f === 'linked' ? c.accountLinked : !c.accountLinked));
  return (
    <>
      <PageHeader title="Dossiers clients" subtitle="Créés par les agents ou depuis l'application" actions={<Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadCsv(`dossiers-clients-${scope}.csv`,
  ['Dossier', 'Client', 'Téléphone', 'Agent', 'Agence', 'Achats', 'Solde restant', 'Application'],
  rows.map((c) => [c.dossier, c.fullName, c.phone, agentById(c.agentId)?.fullName ?? '', agencyById(c.agencyId)?.name ?? '', c.purchases.length, c.purchases.reduce((s, p) => s + remaining(p), 0), c.accountLinked ? 'Rattachée' : 'Non installée']))}>Exporter</Button>} />
      <Segmented className="mb-4" value={f} onChange={setF} options={[{ value: 'all', label: 'Tous' }, { value: 'linked', label: 'Application rattachée' }, { value: 'unlinked', label: 'Sans application' }]} />
      <Card>
        <DataTable rows={rows} rowKey={(c) => c.id} onRowClick={(c) => nav(`/admin/clients/${c.id}`)} columns={[
          { key: 'd', header: 'Dossier', render: (c) => <span className="flex items-center gap-2 font-medium num"><Flag code={c.country} className="h-3 w-[18px]" />{c.dossier}</span> },
          { key: 'n', header: 'Client', render: (c) => <div><p className="font-medium">{c.fullName}</p><p className="text-xs text-ink-subtle num">{c.phone}</p></div> },
          { key: 'a', header: 'Agent / agence', render: (c) => <div><p>{agentById(c.agentId)?.fullName}</p><p className="text-xs text-ink-subtle">{agencyById(c.agencyId)?.name}</p></div> },
          { key: 'p', header: 'Achats', align: 'right', render: (c) => <span className="num">{c.purchases.length}</span> },
          { key: 's', header: 'Solde', align: 'right', render: (c) => <span className="font-semibold num">{fcfa(c.purchases.reduce((s, p) => s + remaining(p), 0))}</span> },
          { key: 'l', header: 'Application', render: (c) => c.accountLinked ? <Badge tone="success">Rattachée</Badge> : <Badge>Non installée</Badge> },
        ]} />
      </Card>
    </>
  );
}
