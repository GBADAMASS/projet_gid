import { useEffect, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { AlertTriangle, Flame, Home, MapPinned, Snowflake, ThermometerSun, UserPlus, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge, Flag } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { Logo } from '@/components/layout/Logo';
import { SyncBanner } from './SyncBanner';
import { clearDuplicate, hydrateProspection, useProspection } from './store';
import type { Etape, Score } from './types';
import type { SyncStatus } from '@/types/domain';
import { ETAPE_LABEL, ETAPE_TONE, SCORE_LABEL, SCORE_TONE } from './labels';
import type { Tone } from '@/components/ui';
import { flushTrace, startTracking, stopTracking } from './trace';

export interface ProspectionNavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export const PROSPECTION_NAV: ProspectionNavItem[] = [
  { to: '/prospection', label: 'Accueil', icon: Home, end: true },
  { to: '/prospection/prospects', label: 'Prospects', icon: Users, end: true },
  { to: '/prospection/tournee', label: 'Tournée', icon: MapPinned },
  { to: '/prospection/prospects/nouveau', label: 'Nouveau', icon: UserPlus },
];

/** Garde d'accès du module : réservée au commercial (rôle 'commercial', à ajouter au domaine).
 *  En attendant, le profil 'agent' est accepté pour pouvoir parcourir les écrans en démo. */
export function RequireProspection({ children }: { children: ReactNode }) {
  const { user, authenticated, booting, loginAs } = useApp();
  const role = user.role as string;
  const ok = authenticated && (role === 'commercial' || role === 'agent');
  const demoSwitch = import.meta.env.DEV && !ok && !booting;
  useEffect(() => { if (demoSwitch) loginAs('agent').catch(() => {}); }, [demoSwitch, loginAs]);
  if (ok) return <>{children}</>;
  if (booting || demoSwitch) return <div className="grid min-h-[50vh] place-items-center text-sm text-ink-subtle">Chargement…</div>;
  return <div className="p-6 text-center text-sm text-ink-muted">Accès réservé au profil commercial.</div>;
}

/** Coque mobile du module : en-tête pays, bandeau de synchro, barre d'onglets en bas (390 px). */
export function ProspectionLayout() {
  const { user, country, logout, authenticated } = useApp();
  const c = countryOf(country);
  const { duplicate, tournee } = useProspection();
  useEffect(() => { if (authenticated) hydrateProspection(); }, [authenticated]);
  // Traçabilité K3 : trace GPS uniquement pendant la tournée pointée (règle K4)
  const touring = authenticated && !!tournee && !tournee.endedAt;
  useEffect(() => {
    if (!touring) return undefined;
    startTracking();
    void flushTrace();
    return () => stopTracking();
  }, [touring]);
  return (
    <div className="min-h-screen bg-surface lg:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-brand text-white lg:flex">
        <div className="px-5 py-6"><Logo inverted subtitle="Prospection terrain" /></div>
        <nav className="flex-1 space-y-0.5 px-3">
          {PROSPECTION_NAV.map(({ to, label, icon: I, end }) => (
            <NavItem key={to} to={to} label={label} icon={I} end={end} />
          ))}
        </nav>
        <div className="border-t border-white/10 px-5 py-4 text-xs text-white/70">
          <p className="font-medium text-white">{user.fullName}</p>
          <p>Commercial · {c.name}</p>
          <button type="button" onClick={() => logout()} className="mt-2 text-white/60 hover:text-white">Se déconnecter</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur">
          <div className="lg:hidden"><Logo /></div>
          <div className="hidden items-center gap-2 text-xs text-ink-muted lg:flex">
            <Flag code={country} />{c.name} · {user.fullName}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium">
            <Flag code={country} className="h-3 w-[18px]" />{c.name}
          </span>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-10 lg:pt-8">
          <SyncBanner />
          {duplicate && (
            <div className="mb-4 flex items-start gap-2.5 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
              <AlertTriangle size={17} className="mt-0.5 shrink-0 text-warning" />
              <p className="min-w-0 flex-1">
                <span className="font-medium">Numéro déjà enregistré : {duplicate.fullName}.</span>{' '}
                <Link to={`/prospection/doublon?tel=${encodeURIComponent(duplicate.phone)}&name=${encodeURIComponent(duplicate.fullName)}&type=${duplicate.type}&id=${encodeURIComponent(duplicate.id)}&dossier=${encodeURIComponent(duplicate.dossier ?? '')}`} className="font-medium text-action underline">Voir l'alerte doublon</Link>
              </p>
              <button type="button" onClick={clearDuplicate} className="shrink-0 text-xs text-ink-subtle hover:text-ink">Fermer</button>
            </div>
          )}
          <Outlet />
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {PROSPECTION_NAV.map(({ to, label, icon: I, end }) => (
            <NavItem key={to} to={to} label={label} icon={I} end={end} mobile />
          ))}
        </nav>
      </div>
    </div>
  );
}

function NavItem({ to, label, icon: I, end, mobile }: ProspectionNavItem & { mobile?: boolean }) {
  const base = mobile
    ? 'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium'
    : 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors';
  return (
    <NavLink to={to} end={end ?? false}
      className={({ isActive }) => cn(base,
        isActive
          ? mobile ? 'text-action' : 'bg-white/15 text-white'
          : mobile ? 'text-ink-subtle' : 'text-white/70 hover:bg-white/5 hover:text-white')}>
      <I size={mobile ? 20 : 18} />{label}
    </NavLink>
  );
}

export function EtapeBadge({ etape }: { etape: Etape }) {
  return <Badge tone={ETAPE_TONE[etape]}>{ETAPE_LABEL[etape]}</Badge>;
}

const SCORE_ICON: Record<Score, ReactNode> = {
  froid: <Snowflake size={12} />,
  tiede: <ThermometerSun size={12} />,
  chaud: <Flame size={12} />,
};

export function ScoreBadge({ score }: { score: Score }) {
  return <Badge tone={SCORE_TONE[score]} icon={SCORE_ICON[score]}>Score {SCORE_LABEL[score]}</Badge>;
}

const SYNC_LABEL: Record<SyncStatus, { tone: Tone; label: string }> = {
  local: { tone: 'offline', label: 'Local' },
  synchronise: { tone: 'info', label: 'Synchronisé' },
  echec: { tone: 'danger', label: 'Échec' },
};

export function ProspectSyncBadge({ sync }: { sync: SyncStatus }) {
  const m = SYNC_LABEL[sync];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}
