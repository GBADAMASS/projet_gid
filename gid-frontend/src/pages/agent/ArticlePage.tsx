import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bike, CheckCircle2, Refrigerator, Smartphone, Sofa, Sun, Tv } from 'lucide-react';
import { Button, Card, Notice, PageHeader, Stepper } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CATEGORIES, CLIENTS, PRODUCTS } from '@/data/store';
import { ApiError, api } from '@/lib/api';
import type { Purchase } from '@/types/domain';
import { fcfa } from '@/lib/format';
import { cn } from '@/lib/cn';

const ICONS = { refrigerator: Refrigerator, tv: Tv, bike: Bike, sofa: Sofa, sun: Sun, smartphone: Smartphone };

/**
 * Écran 21 — Catégorie puis article (section C). Le champ « Référence du produit » est supprimé.
 * Source : Onboarding agent_03 (une seule page en 2 étapes). Fusionne AZO agent_03 + agent_04, ALY 5, mobile_3.
 */
export default function ArticlePage() {
  const { country, refresh } = useApp();
  const [params] = useSearchParams();
  const client = CLIENTS.find((c) => c.id === params.get('client'));
  const [cat, setCat] = useState(CATEGORIES[0]?.id ?? '');
  const [prod, setProd] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  /** Ajoute l'achat au dossier du client (prix du pays figé côté serveur) puis passe au premier versement. */
  const next = async () => {
    if (!client || !prod) return;
    setBusy(true); setError(undefined);
    try {
      const { data } = await api<{ data: Purchase }>(`/clients/${client.id}/purchases`, { body: { productId: prod } });
      await refresh();
      nav(`/agent/paiement?client=${client.id}&achat=${data.id}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Erreur inattendue'); }
    finally { setBusy(false); }
  };
  const products = PRODUCTS.filter((p) => p.active && p.categoryId === cat && p.prices[country] !== undefined);

  return (
    <>
      <PageHeader title="Choisir l'article" subtitle={client ? `Nouvel achat pour ${client.fullName} (${client.dossier})` : 'Catalogue et prix de votre pays'} />
      {!client && <Notice tone="warning">Ouvrez cet écran depuis le dossier d'un client pour lui ajouter un achat.</Notice>}
      <Stepper step={prod ? 2 : 1} total={3} />
      <p className="mb-3 mt-6 text-sm font-semibold">1. Catégorie</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {CATEGORIES.map((c) => {
          const I = ICONS[c.icon];
          return (
            <button key={c.id} onClick={() => { setCat(c.id); setProd(undefined); }}
              className={cn('flex flex-col items-center gap-2 rounded-card border bg-white px-2 py-4 text-center text-xs font-medium',
                cat === c.id ? 'border-action text-action ring-2 ring-action/15' : 'border-line text-ink-muted')}>
              <I size={22} />{c.name}
            </button>
          );
        })}
      </div>
      <p className="mb-3 mt-6 text-sm font-semibold">2. Article</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {products.map((p) => (
          <button key={p.id} onClick={() => setProd(p.id)}
            className={cn('flex items-center gap-3 rounded-card border bg-white p-4 text-left', prod === p.id ? 'border-action ring-2 ring-action/15' : 'border-line')}>
            <div className="flex-1"><p className="font-semibold">{p.name}</p><p className="text-sm font-medium text-brand num">{fcfa(p.prices[country]!)}</p></div>
            {prod === p.id && <CheckCircle2 className="text-action" size={20} />}
          </button>
        ))}
        {products.length === 0 && <Card className="p-6 text-center text-sm text-ink-subtle sm:col-span-2">Aucun article actif dans cette catégorie pour votre pays.</Card>}
      </div>
      <div className="sticky bottom-20 mt-6 lg:bottom-4">
        {error && <Notice tone="danger" className="mb-2">{error}</Notice>}
        <Button size="lg" block disabled={!prod || !client || busy} onClick={next}>{busy ? 'Enregistrement…' : 'Continuer vers le premier versement'}</Button>
      </div>
    </>
  );
}
