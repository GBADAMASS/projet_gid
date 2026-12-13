import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, FileText, Package, Search, User, Users } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { clientById, PRODUCTS } from '@/data/store';
import { agentsIn, clientsIn, operationsIn } from '@/data/selectors';
import { BACKOFFICE_NAV, ROLE_LABEL } from './navigation';
import { cn } from '@/lib/cn';
import { fcfa } from '@/lib/format';

type Hit = { key: string; icon: typeof Search; title: string; sub: string; to: string };

/** Recherche globale back-office : pages, dossiers clients, reçus, agents, produits — filtrés par périmètre pays. */
export function GlobalSearch() {
  const { user, scope } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const role = user.role === 'client' || user.role === 'agent' || user.role === 'commercial' || user.role === 'magasinier' || user.role === 'livreur' ? 'direction' : user.role;
  const isAdmin = role === 'admin';
  const isCompta = role === 'comptable';

  const hits = useMemo<Hit[]>(() => {
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) return [];
    const match = (...vals: (string | undefined)[]) => vals.some((v) => v?.toLowerCase().includes(needle));
    const out: Hit[] = [];

    // Pages du menu
    for (const g of BACKOFFICE_NAV[role]) for (const it of g.items)
      if (match(it.label, g.title)) out.push({ key: `p-${it.to}`, icon: it.icon, title: it.label, sub: g.title ?? 'Page', to: it.to });

    // Dossiers clients
    for (const c of clientsIn(scope))
      if (match(c.fullName, c.phone, c.dossier))
        out.push({ key: `c-${c.id}`, icon: User, title: c.fullName, sub: `${c.dossier} · ${c.phone}`, to: `/admin/clients/${c.id}` });

    // Reçus / opérations
    for (const o of operationsIn(scope)) {
      const c = clientById(o.clientId);
      if (match(o.receiptNumber, c?.fullName, c?.phone))
        out.push({ key: `o-${o.id}`, icon: FileText, title: `Reçu ${o.receiptNumber}`, sub: `${c?.fullName ?? ''} · ${fcfa(o.amount)}`, to: isCompta ? `/compta/operations/${o.id}` : '/operations' });
    }

    // Agents
    for (const a of agentsIn(scope))
      if (match(a.fullName, a.phone))
        out.push({ key: `a-${a.id}`, icon: Users, title: a.fullName, sub: `Agent · ${a.phone}`, to: isAdmin ? '/admin/utilisateurs' : '/supervision' });

    // Produits (catalogue direction/admin)
    if (role === 'direction' || isAdmin)
      for (const p of PRODUCTS) {
        const price = scope !== 'ALL' ? p.prices[scope] : undefined;
        if (match(p.name, p.description))
          out.push({ key: `pr-${p.id}`, icon: Package, title: p.name, sub: price ? `Produit · ${fcfa(price)}` : 'Produit', to: role === 'admin' ? '/admin/catalogue' : '/direction/produits' });
      }

    return out.slice(0, 12);
  }, [q, scope, role, isAdmin, isCompta]);

  const go = (to: string) => { nav(to); setQ(''); setOpen(false); };

  return (
    <div ref={boxRef} className="relative hidden max-w-md flex-1 md:block"
      onBlur={(e) => { if (!boxRef.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
      <input
        className="input h-9 pl-9 xl:pr-36"
        placeholder="Rechercher client, reçu, agent, page…"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setSel(0); }}
        onFocus={() => q.trim().length >= 2 && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { setOpen(false); setQ(''); }
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, hits.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
          if (e.key === 'Enter' && hits[sel]) go(hits[sel].to);
        }}
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-xl border border-line bg-white shadow-card">
          {hits.length === 0 && <p className="px-4 py-6 text-center text-sm text-ink-subtle">Aucun résultat pour « {q} »</p>}
          <ul className="max-h-96 overflow-y-auto py-1">
            {hits.map((h, i) => (
              <li key={h.key}>
                <button onMouseDown={(e) => e.preventDefault()} onClick={() => go(h.to)}
                  className={cn('flex w-full items-center gap-3 px-3 py-2 text-left text-sm', i === sel ? 'bg-action-soft' : 'hover:bg-surface')}>
                  <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', i === sel ? 'bg-action text-white' : 'bg-surface-muted text-ink-muted')}><h.icon size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{h.title}</span>
                    <span className="block truncate text-xs text-ink-subtle">{h.sub}</span>
                  </span>
                  {i === sel && <CornerDownLeft size={14} className="shrink-0 text-ink-subtle" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-[10px] text-ink-subtle xl:block">{ROLE_LABEL[role]}</span>
    </div>
  );
}
