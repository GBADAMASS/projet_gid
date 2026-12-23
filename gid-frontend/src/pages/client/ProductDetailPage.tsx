import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Heart, ShieldCheck, Store } from 'lucide-react';
import { Button, Card, Notice } from '@/components/ui';
import { ProductVisual, categoryName } from '@/components/ProductVisual';
import { useApp } from '@/context/AppContext';
import { productById } from '@/data/store';
import { paths } from '@/features/installments/paths';
import { ApiError } from '@/lib/api';
import { portalApi, type PortalSimulation } from '@/lib/portal-api';
import { fcfa } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Écran 10 — Détail article + simulateur réel + manifestation d'intérêt (ESP-04). */
export default function ProductDetailPage() {
  const { id = '' } = useParams();
  const { authenticated, country } = useApp();
  const p = productById(id);
  const price = p.prices[country] ?? 0;
  const [sim, setSim] = useState<PortalSimulation | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!authenticated || !p.id) return;
    portalApi.simulate(p.id).then((res) => {
      setSim(res);
      if (res.plans[0]) setSelectedPlan(res.plans[0].planId);
    }).catch(() => {});
  }, [authenticated, p.id]);

  const sendInterest = async () => {
    if (!p.id) return;
    setBusy(true);
    setError(undefined);
    try {
      if (authenticated) {
        await portalApi.createInterest(p.id, `Intérêt client depuis le catalogue (${country})`);
      }
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Impossible d’enregistrer votre intérêt.');
    } finally {
      setBusy(false);
    }
  };

  const activePlan = sim?.plans.find((pl) => pl.planId === selectedPlan) ?? sim?.plans[0];

  return (
    <>
      <Link to="/client/catalogue" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Catalogue</Link>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden"><ProductVisual product={p} className="aspect-square lg:aspect-[4/3]" size={96} /></Card>
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{categoryName(p.categoryId)}</p>
            <h1 className="mt-1 text-2xl font-semibold">{p.name}</h1>
            <p className="mt-2 text-3xl font-semibold text-brand num">{fcfa(sim?.salePrice ?? price)}</p>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{p.description}</p>
          <Card className="p-4">
            <p className="text-sm font-semibold">Simulation d'échelonnement</p>
            <p className="text-xs text-ink-subtle">Calculée selon les plans configurés pour votre pays.</p>
            {activePlan ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-ink-muted">
                  Plan <span className="font-medium text-ink">{activePlan.label}</span> · Apport min.{' '}
                  <span className="num font-semibold">{fcfa(activePlan.minDownPayment)}</span>
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {activePlan.terms.map((t) => (
                    <div key={t.count} className={cn('rounded-lg border p-3 text-left border-action/40 bg-action-soft/40')}>
                      <p className="text-xs text-ink-subtle">{t.count} échéances ({activePlan.frequency})</p>
                      <p className="mt-0.5 font-semibold num">{fcfa(t.installment)}</p>
                      <p className="text-[11px] text-ink-subtle num">Total {fcfa(t.total)}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {([['semaine', 'Par semaine', 20], ['mois', 'Par mois', 5]] as const).map(([k, l, n]) => (
                  <div key={k} className="rounded-lg border border-line p-3 text-left">
                    <p className="text-xs text-ink-subtle">{l}</p>
                    <p className="mt-0.5 font-semibold num">{fcfa(Math.ceil(price / n / 50) * 50)}</p>
                    <p className="text-[11px] text-ink-subtle">sur {n} {k === 'semaine' ? 'semaines' : 'mois'}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-success" />Garantie 12 mois</li>
            <li className="flex items-center gap-2"><Store size={16} className="text-action" />Retrait ou livraison via votre agence</li>
          </ul>
          <Link to={paths.choice(p.id)} className="block"><Button size="lg" block>Choisir le mode de paiement</Button></Link>
          {error && <Notice tone="danger">{error}</Notice>}
          {sent ? (
            <Notice tone="success" icon={<CheckCircle2 size={18} />} title="Intérêt enregistré">Un agent de votre agence vous contactera sous 48 h.</Notice>
          ) : (
            <Button size="lg" block variant="secondary" icon={<Heart size={18} />} disabled={busy} onClick={sendInterest}>
              {busy ? 'Enregistrement…' : 'Je suis intéressé'}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
