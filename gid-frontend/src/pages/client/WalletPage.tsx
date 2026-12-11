import { Link } from 'react-router-dom';
import { ChevronRight, Clock, FileText } from 'lucide-react';
import { Badge, Card, CardHeader, PageHeader, Progress, Stat, ValidationBadge } from '@/components/ui';
import { ProductVisual } from '@/components/ProductVisual';
import { useCurrentClient } from '@/data/hooks';
import { productById } from '@/data/store';
import { progress, remaining } from '@/data/selectors';
import { date, fcfa } from '@/lib/format';

/** Écran 11 — Portefeuille client. Source : AZO client_09 (carte solde) + Onboarding client_03 (détail par article). */
export default function WalletPage() {
  const { client, operations } = useCurrentClient();
  const total = client.purchases.reduce((s, p) => s + p.price, 0);
  const paid = client.purchases.reduce((s, p) => s + p.paidValidated, 0);
  const pending = client.purchases.reduce((s, p) => s + p.pending, 0);
  const pct = Math.round((paid / total) * 100);

  return (
    <>
      <PageHeader title="Mon portefeuille" subtitle={`Bonjour ${client.fullName.split(' ')[0]} · dossier ${client.dossier}`} />
      <Card className="border-brand !bg-brand p-5 text-white sm:p-6">
        <div className="flex items-start justify-between">
          <p className="text-sm text-white/70">Solde restant à payer</p>
          <Badge className="bg-white/15 text-white">{pct} % payé</Badge>
        </div>
        <p className="mt-1 text-3xl font-semibold num sm:text-4xl">{fcfa(total - paid)}</p>
        <Progress value={pct} tone="white" className="mt-4" />
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
          <div><p className="text-white/60">Total</p><p className="mt-0.5 font-medium num">{fcfa(total)}</p></div>
          <div><p className="text-white/60">Payé (validé)</p><p className="mt-0.5 font-medium num">{fcfa(paid)}</p></div>
          <div><p className="text-white/60">En validation</p><p className="mt-0.5 font-medium num">{fcfa(pending)}</p></div>
        </div>
      </Card>
      {pending > 0 && (
        <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted"><Clock size={14} className="text-warning" />
          {fcfa(pending)} déclarés par votre agent seront ajoutés après validation par la comptabilité.</p>
      )}

      <h2 className="mb-3 mt-7 text-sm font-semibold">Mes articles en cours</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {client.purchases.map((pu) => {
          const p = productById(pu.productId);
          return (
            <Card key={pu.id} className="p-4">
              <div className="flex gap-3">
                <ProductVisual product={p} className="h-14 w-14 shrink-0 rounded-lg" size={24} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-xs text-ink-subtle">Depuis le {date(pu.startedAt)}</p>
                </div>
                <span className="text-sm font-semibold text-action num">{progress(pu)} %</span>
              </div>
              <Progress value={progress(pu)} className="mt-3" />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat label="Prix" value={fcfa(pu.price)} />
                <Stat label="Payé" value={fcfa(pu.paidValidated)} />
                <Stat label="Reste" value={fcfa(remaining(pu))} />
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <CardHeader title="Derniers versements" action={<Link to="/client/historique" className="text-xs font-medium text-action">Tout voir</Link>} />
        <ul className="divide-y divide-line">
          {operations.slice(0, 4).map((o) => (
            <li key={o.id}>
              <Link to={`/client/recus/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface-muted text-ink-muted"><FileText size={16} /></span>
                <div className="min-w-0 flex-1"><p className="text-sm font-medium num">{fcfa(o.amount)}</p><p className="text-xs text-ink-subtle">Reçu n° {o.receiptNumber} · {date(o.capturedAt)}</p></div>
                <ValidationBadge status={o.validation} />
                <ChevronRight size={16} className="text-ink-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
