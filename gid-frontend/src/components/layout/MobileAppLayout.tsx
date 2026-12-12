import { NavLink, Outlet } from 'react-router-dom';
import { Bell, CloudOff, LogOut } from 'lucide-react';
import { Avatar, Flag } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { OPERATIONS } from '@/data/store';
import { cn } from '@/lib/cn';
import { Logo } from './Logo';
import { AGENT_NAV, CLIENT_NAV, MAGASINIER_NAV, LIVREUR_NAV, ROLE_LABEL } from './navigation';
import { SyncIndicator } from './SyncIndicator';

/**
 * Coque des applications client, agent, magasinier et livreur : mobile-first (barre d'onglets en bas),
 * barre latérale à partir de la tablette paysage (lg).
 */
export function MobileAppLayout({ kind }: { kind: 'client' | 'agent' | 'magasinier' | 'livreur' }) {
  const { user, country, online, logout } = useApp();
  const nav = kind === 'client' ? CLIENT_NAV : kind === 'agent' ? AGENT_NAV : kind === 'magasinier' ? MAGASINIER_NAV : LIVREUR_NAV;
  const pending = OPERATIONS.filter((o) => o.agentId === user.id && o.sync === 'local').length;

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-brand text-white lg:flex">
        <div className="px-5 py-6"><Logo inverted subtitle={kind === 'client' ? 'Espace client' : 'Espace agent'} /></div>
        <nav className="flex-1 space-y-0.5 px-3">
          {nav.map(({ to, label, icon: I, end }) => (
            <NavLink key={to} to={to} end={end ?? false}
              className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white')}>
              <I size={18} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
          <Avatar name={user.fullName} size="sm" className="bg-white/15 text-white" />
          <div className="min-w-0 flex-1 text-xs"><p className="truncate font-medium">{user.fullName}</p><p className="text-white/60">{ROLE_LABEL[user.role]}</p></div>
          <NavLink to="/connexion" onClick={() => logout()} aria-label="Se déconnecter" className="text-white/60 hover:text-white"><LogOut size={16} /></NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="lg:hidden"><Logo /></div>
          <div className="hidden items-center gap-2 text-xs text-ink-muted lg:flex"><Flag code={country} />{user.fullName} · {ROLE_LABEL[user.role]}</div>
          <div className="flex items-center gap-2">
            {kind === 'agent' && <SyncIndicator pending={pending} compact />}
            <span className="hidden items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium sm:inline-flex lg:hidden"><Flag code={country} className="h-3 w-[18px]" />{country}</span>
            {kind === 'client' && (
              <NavLink to="/client/notifications" className="relative grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted" aria-label="Notifications">
                <Bell size={18} /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" />
              </NavLink>
            )}
            <NavLink to={kind === 'client' ? '/client/profil' : '/agent/cloture'} className="lg:hidden"><Avatar name={user.fullName} size="sm" /></NavLink>
          </div>
        </header>

        {kind === 'agent' && !online && (
          <div className="flex items-center gap-2 bg-warning-soft px-4 py-2 text-xs font-medium text-warning-ink lg:px-8">
            <CloudOff size={14} /> Mode hors ligne — vos saisies sont enregistrées sur l'appareil et seront envoyées au retour du réseau ({pending} en attente).
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-10 lg:pt-8">
          <Outlet />
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
          style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map(({ to, label, icon: I, end }) => (
            <NavLink key={to} to={to} end={end ?? false}
              className={({ isActive }) => cn('flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-action' : 'text-ink-subtle')}>
              <I size={20} />{label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
