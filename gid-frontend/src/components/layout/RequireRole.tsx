import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { Role } from '@/types/domain';

/**
 * Garde d'accès : le rôle vient du compte renvoyé par l'API.
 * - non connecté → /connexion ;
 * - mauvais profil → page 403 (en mode dev, ouvre le compte de démo du profil attendu pour parcourir les écrans).
 */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, authenticated, booting, loginAs } = useApp();
  const location = useLocation();
  const ok = authenticated && roles.includes(user.role);
  const [demoFailed, setDemoFailed] = useState(false);
  const demoSwitch = import.meta.env.DEV && !ok && !booting && !demoFailed;

  useEffect(() => {
    if (!demoSwitch) return;
    let alive = true;
    loginAs(roles[0]).catch(() => { if (alive) setDemoFailed(true); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoSwitch]);

  if (ok) return <>{children}</>;
  if (booting || demoSwitch) return <div className="grid min-h-[50vh] place-items-center text-sm text-ink-subtle">Chargement…</div>;
  if (!authenticated) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />;
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <ShieldAlert className="mx-auto text-danger" size={32} />
      <h1 className="mt-3 text-lg font-semibold">Accès refusé</h1>
      <p className="mt-1 text-sm text-ink-muted">Votre profil ne donne pas accès à cet écran.</p>
      <Link to="/connexion" className="mt-4 inline-block text-sm font-medium text-action">Changer de compte</Link>
    </div>
  );
}
