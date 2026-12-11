import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Badge, Flag, PageHeader } from '@/components/ui';
import { ProductVisual, categoryName } from '@/components/ProductVisual';
import { useApp } from '@/context/AppContext';
import { CATEGORIES, PRODUCTS, countryOf } from '@/data/store';
import { fcfa } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Écran 09 — Catalogue du pays. Source : Onboarding client_01 + AZO client_07 (fusionnés). */
export default function CataloguePage() {
  const { country } = useApp();
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  // Isolation : seuls les articles actifs ayant un prix dans le pays sont visibles.
  const items = PRODUCTS.filter((p) => p.active && p.prices[country] !== undefined)
    .filter((p) => cat === 'all' || p.categoryId === cat)
    .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2">Catalogue <Flag code={country} /></span>} subtitle={`Prix en FCFA, valables au ${countryOf(country).name}`} />
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
        <input className="input pl-9" placeholder="Rechercher un article" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {[{ id: 'all', name: 'Tout' }, ...CATEGORIES].map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)}
            className={cn('shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium', cat === c.id ? 'border-brand !bg-brand text-white' : 'border-line bg-white text-ink-muted')}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {items.map((p) => (
          <Link key={p.id} to={`/client/produit/${p.id}`} className="group overflow-hidden rounded-card border border-line bg-white shadow-card hover:border-line-strong">
            <ProductVisual product={p} className="aspect-[4/3]" />
            <div className="p-3 sm:p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">{categoryName(p.categoryId)}</p>
              <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-ink group-hover:text-action">{p.name}</p>
              <p className="mt-2 text-base font-semibold text-brand num">{fcfa(p.prices[country]!)}</p>
              <Badge tone="success" className="mt-2">Disponible</Badge>
            </div>
          </Link>
        ))}
      </div>
      {items.length === 0 && <p className="py-16 text-center text-sm text-ink-subtle">Aucun article ne correspond à votre recherche.</p>}
    </>
  );
}
