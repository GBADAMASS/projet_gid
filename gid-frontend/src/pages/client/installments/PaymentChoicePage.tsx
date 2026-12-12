import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Banknote, CalendarClock, ChevronRight } from 'lucide-react';
import { Button, Card, Notice } from '@/components/ui';
import { ProductVisual, categoryName } from '@/components/ProductVisual';
import { useApp } from '@/context/AppContext';
import { StockBadge } from '@/features/installments/components/ArticleSummary';
import { BackLink, LoadError, Loading } from '@/features/installments/components/States';
import { paths } from '@/features/installments/paths';
import { getOffer } from '@/features/installments/service';
import { useAsync } from '@/features/installments/useAsync';
import { fcfa } from '@/lib/format';

/** Écran 64 — Choix du mode de paiement sur la fiche article. */
export default function PaymentChoicePage() {
  const { id = '' } = useParams();
  const { country } = useApp();
  const { data, error, loading, reload } = useAsync(() => getOffer(id, country), [id, country]);
  const [cash, setCash] = useState(false);

  return (
    <div className="mx-auto max-w-md">
      <BackLink to={`/client/produit/${id}`}>Fiche article</BackLink>
      {loading && <Loading />}
      {error && <LoadError message={error} onRetry={reload} />}
      {data && (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <ProductVisual product={data.product} className="aspect-[16/9]" size={72} />
            <div className="p-4">
              <p className="text-xs text-ink-subtle">{categoryName(data.product.categoryId)}</p>
              <h1 className="text-xl font-semibold">{data.product.name}</h1>
              <p className="mt-1 text-2xl font-semibold text-brand num">{fcfa(data.price)}</p>
              <div className="mt-2"><StockBadge availability={data.availability} /></div>
              <p className="mt-3 text-sm text-ink-muted">{data.product.description}</p>
            </div>
          </Card>

          {data.availability.status === 'rupture' ? (
            <>
              <Notice tone="warning" title="Article indisponible à la vente">Il n'est plus en stock. Choisissez un autre article du catalogue.</Notice>
              <Link to="/client/catalogue" className="block"><Button size="lg" block>Voir le catalogue</Button></Link>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold">Comment voulez-vous payer ?</h2>
              <button type="button" onClick={() => setCash(true)} aria-pressed={cash}
                className={`flex w-full items-center gap-3 rounded-card border bg-white p-4 text-left shadow-card ${cash ? 'border-action ring-2 ring-action/20' : 'border-line'}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-surface-muted text-brand"><Banknote size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Payer comptant</span>
                  <span className="block text-xs text-ink-subtle num">{fcfa(data.price)} en une fois, sans frais</span>
                </span>
                <ChevronRight size={18} className="text-ink-subtle" />
              </button>
              {cash && <Notice tone="info" title="Paiement comptant choisi">Réglez {fcfa(data.price)} auprès de votre agence ou de votre agent. Aucune commande n'est enregistrée dans cette démonstration.</Notice>}

              {data.monthlyFrom && (
                <Link to={paths.simulator(id)} className="flex items-center gap-3 rounded-card border border-action-border bg-action-soft p-4 shadow-card">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-action text-white"><CalendarClock size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Payer en plusieurs fois</span>
                    <span className="block text-sm font-semibold text-action num">dès {fcfa(data.monthlyFrom.amount)} / mois</span>
                    <span className="block text-xs text-ink-muted num">Montant indicatif, avec un apport de {fcfa(data.monthlyFrom.downPayment)}</span>
                  </span>
                  <ChevronRight size={18} className="text-action" />
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
