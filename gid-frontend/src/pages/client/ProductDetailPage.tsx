import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Heart, ShieldCheck, Store } from 'lucide-react';
import { Button, Card, Notice } from '@/components/ui';
import { ProductVisual, categoryName } from '@/components/ProductVisual';
import { useApp } from '@/context/AppContext';
import { productById } from '@/data/store';
import { paths } from '@/features/installments/paths';
import { fcfa } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Écran 10 — Détail article + manifestation d'intérêt. Source : Onboarding client_02 + plans de paiement AZO client_08. */
export default function ProductDetailPage() {
  const { id = '' } = useParams();
  const { country } = useApp();
  const p = productById(id);
  const price = p.prices[country] ?? 0;
  const [plan, setPlan] = useState<'semaine' | 'mois'>('mois');
  const [sent, setSent] = useState(false);

  return (
    <>
      <Link to="/client/catalogue" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Catalogue</Link>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden"><ProductVisual product={p} className="aspect-square lg:aspect-[4/3]" size={96} /></Card>
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{categoryName(p.categoryId)}</p>
            <h1 className="mt-1 text-2xl font-semibold">{p.name}</h1>
            <p className="mt-2 text-3xl font-semibold text-brand num">{fcfa(price)}</p>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{p.description}</p>
          <Card className="p-4">
            <p className="text-sm font-semibold">Exemple de versements</p>
            <p className="text-xs text-ink-subtle">Indicatif — le rythme est convenu avec votre agent.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {([['semaine', 'Par semaine', 20], ['mois', 'Par mois', 5]] as const).map(([k, l, n]) => (
                <button key={k} onClick={() => setPlan(k)} className={cn('rounded-lg border p-3 text-left', plan === k ? 'border-action bg-action-soft' : 'border-line')}>
                  <p className="text-xs text-ink-subtle">{l}</p>
                  <p className="mt-0.5 font-semibold num">{fcfa(Math.ceil(price / n / 50) * 50)}</p>
                  <p className="text-[11px] text-ink-subtle">sur {n} {k === 'semaine' ? 'semaines' : 'mois'}</p>
                </button>
              ))}
            </div>
          </Card>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-success" />Garantie 12 mois</li>
            <li className="flex items-center gap-2"><Store size={16} className="text-action" />Retrait ou livraison via votre agence</li>
          </ul>
          <Link to={paths.choice(p.id)} className="block"><Button size="lg" block>Choisir le mode de paiement</Button></Link>
          {sent ? (
            <Notice tone="success" icon={<CheckCircle2 size={18} />} title="Intérêt enregistré">Un agent de votre agence vous contactera sous 48 h.</Notice>
          ) : (
            <Button size="lg" block variant="secondary" icon={<Heart size={18} />} onClick={() => setSent(true)}>Je suis intéressé</Button>
          )}
        </div>
      </div>
    </>
  );
}
