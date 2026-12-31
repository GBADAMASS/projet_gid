import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Boxes, Calculator, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, Gauge, KeyRound, LogOut, Menu, PhoneCall,
  Search, ShieldCheck, Truck, UserCog, Users, X, type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { Notice } from '@/components/ui';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { LogoMark } from './Logo';
import { BACKOFFICE_NAV, ROLE_LABEL, type NavGroup, type NavItem } from './navigation';
import { GlobalSearch } from './GlobalSearch';
import { StockAlertsBell } from './StockAlertsBell';
import { ScopeSwitcher } from './ScopeSwitcher';
import { SyncIndicator } from './SyncIndicator';

/** Icône de chaque rubrique (navigation.ts ne décrit que les liens). */
const GROUP_ICON: Record<string, LucideIcon> = {
  Pilotage: Gauge, Comptabilité: Calculator, Supervision: Users, Recouvrement: PhoneCall, Stock: Boxes,
  Suivi: Activity, Administration: UserCog, Sécurité: ShieldCheck, 'Livraison & SAV': Truck,
};

const COLLAPSED_KEY = 'gid.sidebar.collapsed';
const OPEN_KEY = 'gid.sidebar.open';

const isActive = (item: NavItem, path: string) => path === item.to || (!item.end && path.startsWith(`${item.to}/`));
const groupKey = (g: NavGroup, i: number) => g.title ?? `rubrique-${i}`;
const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function readOpen(): string[] {
  try { const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

const longDate = () => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  .format(new Date()).replace(/^\w/, (c) => c.toUpperCase());

/** Portail web d'administration (comptabilité, supervision, direction, admin) — section A. */
export function BackofficeLayout() {
  const { user, logout, scope, countryNotice, dismissCountryNotice } = useApp();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const [open, setOpen] = useState<string[]>(readOpen);
  const [query, setQuery] = useState('');
  const role = user.role === 'client' || user.role === 'agent' || user.role === 'commercial' || user.role === 'magasinier' || user.role === 'livreur' ? 'direction' : user.role;
  const groups = BACKOFFICE_NAV[role];

  // Lien actif le plus précis, pour le fil d'Ariane et la rubrique à déplier.
  const current = useMemo(() => {
    let best: { group: NavGroup; key: string; item: NavItem } | undefined;
    groups.forEach((g, i) => g.items.forEach((item) => {
      if (isActive(item, pathname) && (!best || item.to.length > best.item.to.length)) best = { group: g, key: groupKey(g, i), item };
    }));
    return best;
  }, [groups, pathname]);

  useEffect(() => {
    if (current && !open.includes(current.key)) setOpen((o) => [...o, current.key]);
    // Déplie seulement à l'arrivée sur une nouvelle rubrique.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.key]);
  useEffect(() => { localStorage.setItem(OPEN_KEY, JSON.stringify(open)); }, [open]);
  useEffect(() => { localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const q = normalize(query.trim());
  const visible = groups
    .map((g, i) => ({ g, key: groupKey(g, i), items: q ? g.items.filter((it) => normalize(it.label).includes(q) || normalize(g.title ?? '').includes(q)) : g.items }))
    .filter((x) => x.items.length > 0);

  const toggle = (key: string) => setOpen((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));

  const sidebar = (compact: boolean) => (
    <div className="flex h-full flex-col border-r border-line bg-gradient-to-b from-white to-surface-muted/30">
      <div className={cn('flex items-center gap-3 border-b border-line py-4 bg-gradient-to-r from-white to-surface-muted/50', compact ? 'justify-center px-2' : 'px-5')}>
        <LogoMark className="h-11 w-11" />
        {!compact && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-base font-bold text-brand">GID · {scope === 'ALL' ? 'Consolidé' : countryOf(scope).name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-ink-muted">
              <span className="h-2 w-2 shrink-0 rounded-full bg-success" />Exercice {new Date().getFullYear()} en cours
            </p>
          </div>
        )}
        <button className="text-ink-subtle lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu"><X size={20} /></button>
      </div>

      {!compact && (
        <div className="px-4 pt-4">
          <label className="relative block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher dans le menu…"
              className="input h-10 rounded-xl pl-9" aria-label="Rechercher dans le menu" />
          </label>
        </div>
      )}

      <nav className={cn('flex-1 space-y-1 overflow-y-auto py-3', compact ? 'px-2' : 'px-3')} aria-label="Menu principal">
        {visible.map(({ g, key, items }) => {
          const Icon = GROUP_ICON[g.title ?? ''] ?? g.items[0]?.icon ?? Gauge;
          const here = current?.key === key;
          const expanded = q !== '' || open.includes(key);
          if (compact) {
            return (
              <button key={key} type="button" title={g.title} aria-label={g.title}
                onClick={() => { setCollapsed(false); if (!open.includes(key)) toggle(key); }}
                className={cn('mx-auto grid h-11 w-11 place-items-center rounded-xl transition-colors',
                  here ? 'bg-brand text-white' : 'bg-surface-muted text-ink-muted hover:bg-brand-50 hover:text-brand')}>
                <Icon size={19} />
              </button>
            );
          }
          return (
            <div key={key}>
              <button type="button" onClick={() => toggle(key)} aria-expanded={expanded}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-all duration-200 hover:bg-surface-muted hover:shadow-sm">
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-all duration-200', here ? 'bg-brand text-white shadow-md shadow-brand/30' : 'bg-surface-muted text-ink-muted hover:bg-brand-50 hover:text-brand')}>
                  <Icon size={18} />
                </span>
                <span className={cn('flex-1 text-[15px] font-semibold leading-tight transition-colors', here ? 'text-brand' : 'text-ink')}>{g.title}</span>
                {here && <span className="h-2 w-2 rounded-full bg-signal animate-pulse" aria-label="Rubrique en cours" />}
                <ChevronDown size={17} className={cn('shrink-0 text-ink-subtle transition-transform', expanded && 'rotate-180')} />
              </button>
              {expanded && (
                <div className="mb-2 ml-[26px] mt-0.5 space-y-0.5 border-l-2 border-line pl-3">
                  {items.map((item) => {
                    const active = current?.item.to === item.to;
                    return (
                      <NavLink key={item.to} to={item.to} end={item.end ?? false}
                        className={cn('flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                          active ? 'bg-brand-50 font-semibold text-brand shadow-[inset_3px_0_0_rgb(var(--accent))]' : 'text-ink-muted hover:bg-surface-muted hover:text-ink')}>
                        <item.icon size={16} className="shrink-0" />{item.label}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {visible.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-subtle">Aucune entrée pour « {query} ».</p>}
      </nav>

      <div className="border-t border-line">
        <div className={cn('flex items-center gap-3 py-3', compact ? 'flex-col px-2' : 'px-4')}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{initials(user.fullName)}</span>
          {!compact && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
              <p className="truncate text-xs text-ink-muted">{ROLE_LABEL[role]}</p>
            </div>
          )}
          <NavLink to="/securite/compte" title="Sécurité du compte" aria-label="Sécurité du compte"
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-brand"><KeyRound size={18} /></NavLink>
          <button type="button" title="Se déconnecter" aria-label="Se déconnecter" onClick={() => { void logout(); nav("/connexion"); }}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-danger-soft hover:text-danger"><LogOut size={18} /></button>
          <button type="button" onClick={() => setCollapsed(!compact)} title={compact ? 'Déplier le menu' : 'Réduire le menu'} aria-label={compact ? 'Déplier le menu' : 'Réduire le menu'}
            className="hidden h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-brand lg:grid">
            {compact ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        </div>
        {!compact && <p className="truncate px-4 pb-3 text-[11px] text-ink-subtle">Conçu et développé par GBADAMASSI ABDOU-AKIM</p>}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <aside className={cn('sticky top-0 hidden h-screen shrink-0 transition-[width] lg:block', collapsed ? 'w-[76px]' : 'w-[300px]')}>{sidebar(collapsed)}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[300px] max-w-[85vw]">{sidebar(false)}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-[72px] items-center gap-3 border-b border-line bg-white/90 backdrop-blur-md shadow-sm px-4 lg:px-8">
          <button className="grid h-11 w-11 place-items-center text-ink-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu"><Menu size={22} /></button>
          <div className="min-w-0 leading-tight">
            <p className="flex items-center gap-1.5 truncate text-[15px]">
              {current?.group.title && <><span className="text-ink-muted">{current.group.title}</span><ChevronRight size={15} className="shrink-0 text-ink-subtle" /></>}
              <span className="truncate font-semibold text-ink">{current?.item.label ?? 'Accueil'}</span>
            </p>
            <p className="mt-0.5 hidden text-xs text-ink-muted sm:block">{longDate()}</p>
          </div>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
            <GlobalSearch />
            <ScopeSwitcher />
            <span className="hidden sm:block"><SyncIndicator /></span>
            <StockAlertsBell />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {countryNotice && (
            <Notice tone="warning" className="mb-5" action={<button type="button" onClick={dismissCountryNotice} className="text-sm font-semibold hover:underline">Compris</button>}>
              {countryNotice}
            </Notice>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
