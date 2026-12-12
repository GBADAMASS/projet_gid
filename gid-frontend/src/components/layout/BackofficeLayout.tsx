import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Bell, KeyRound, LogOut, Menu, Search, X } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { Logo } from './Logo';
import { BACKOFFICE_NAV, ROLE_LABEL } from './navigation';
import { ScopeSwitcher } from './ScopeSwitcher';
import { SyncIndicator } from './SyncIndicator';

/** Portail web d'administration (comptabilité, supervision, direction, admin) — section A. */
export function BackofficeLayout() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const role = user.role === 'client' || user.role === 'agent' || user.role === 'magasinier' || user.role === 'livreur' ? 'direction' : user.role;
  const groups = BACKOFFICE_NAV[role];

  const sidebar = (
    <div className="flex h-full flex-col bg-brand text-white">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo inverted subtitle={ROLE_LABEL[role]} />
        <button className="text-white/70 lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer le menu"><X size={20} /></button>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((g, i) => (
          <div key={i}>
            {g.title && <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-white/40">{g.title}</p>}
            <div className="space-y-0.5">
              {g.items.map(({ to, label, icon: I, end }) => (
                <NavLink key={to} to={to} end={end ?? false} onClick={() => setOpen(false)}
                  className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                    isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white')}>
                  <I size={17} />{label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <NavLink to="/securite/compte" className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 hover:bg-white/5 hover:text-white"><KeyRound size={17} />Sécurité du compte</NavLink>
        <NavLink to="/connexion" onClick={() => logout()} className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 hover:bg-white/5 hover:text-white"><LogOut size={17} />Se déconnecter</NavLink>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">{sidebar}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
          <button className="text-ink-muted lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><Menu size={22} /></button>
          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input className="input h-9 pl-9" placeholder="Rechercher un client, un reçu, un agent…" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ScopeSwitcher />
            <span className="hidden sm:block"><SyncIndicator /></span>
            <button className="relative grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted" aria-label="Notifications">
              <Bell size={18} /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />
            </button>
            <div className="hidden items-center gap-2 pl-2 md:flex">
              <Avatar name={user.fullName} size="sm" />
              <div className="text-xs leading-tight"><p className="font-medium text-ink">{user.fullName}</p><p className="text-ink-subtle">{ROLE_LABEL[role]}</p></div>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
