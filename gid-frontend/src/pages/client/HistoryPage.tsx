import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarRange, ChevronRight } from 'lucide-react';
import { Button, Card, DataTable, PageHeader, Segmented, ValidationBadge } from '@/components/ui';
import { useCurrentClient } from '@/data/hooks';
import { productById } from '@/data/store';
import { agentById } from '@/data/selectors';
import { date, fcfa } from '@/lib/format';
import type { Operation, ValidationStatus } from '@/types/domain';

/** Écran 12 — Historique des paiements & reçus. Source : Onboarding client_04 (desktop) + AZO client_10 (cartes mobile). */
export default function HistoryPage() {
  const { client, operations } = useCurrentClient();
  const [f, setF] = useState<'all' | ValidationStatus>('all');
  const nav = useNavigate();
  const rows = operations.filter((o) => f === 'all' || o.validation === f);
  const article = (o: Operation) => productById(client.purchases.find((p) => p.id === o.purchaseId)!.productId).name;

  return (
    <>
      <PageHeader title="Historique des paiements" subtitle="Tous vos versements et reçus"
        actions={<Link to="/client/recapitulatif"><Button variant="secondary" icon={<CalendarRange size={16} />}>Récapitulatif mensuel</Button></Link>} />
      <Segmented className="mb-4" value={f} onChange={setF} options={[
        { value: 'all', label: 'Tous' }, { value: 'valide', label: 'Validés' }, { value: 'en_attente', label: 'En attente' }, { value: 'rejete', label: 'Rejetés' }]} />

      <div className="space-y-2 md:hidden">
        {rows.map((o) => (
          <Link key={o.id} to={`/client/recus/${o.id}`} className="flex items-center gap-3 rounded-card border border-line bg-white p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold num">{fcfa(o.amount)}</p>
              <p className="truncate text-xs text-ink-subtle">{article(o)} · Reçu {o.receiptNumber}</p>
              <p className="text-xs text-ink-subtle">{date(o.capturedAt)}</p>
            </div>
            <ValidationBadge status={o.validation} /><ChevronRight size={16} className="text-ink-subtle" />
          </Link>
        ))}
      </div>

      <Card className="hidden md:block">
        <DataTable rows={rows} rowKey={(o) => o.id} onRowClick={(o) => nav(`/client/recus/${o.id}`)} columns={[
          { key: 'd', header: 'Date', render: (o) => <span className="num">{date(o.capturedAt)}</span> },
          { key: 'r', header: 'N° reçu', render: (o) => <span className="font-medium num">{o.receiptNumber}</span> },
          { key: 'a', header: 'Article', render: article },
          { key: 'ag', header: 'Agent', render: (o) => agentById(o.agentId)?.fullName },
          { key: 'm', header: 'Montant', align: 'right', render: (o) => <span className="font-semibold num">{fcfa(o.amount)}</span> },
          { key: 's', header: 'Statut', render: (o) => <ValidationBadge status={o.validation} /> },
        ]} />
      </Card>
    </>
  );
}
