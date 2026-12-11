import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, LogOut } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useClientFile } from '@/data/hooks';

/**
 * Écrans client qui supposent un dossier (portefeuille, historique, reçus, récapitulatif, profil).
 * Un client inscrit sans être passé par un agent n'a pas encore de dossier : il voit le catalogue
 * et peut signaler son intérêt ; le dossier est ouvert par un agent au premier achat.
 */
export function DossierGate({ children }: { children: ReactNode }) {
  const { user, logout } = useApp();
  if (useClientFile()) return <>{children}</>;
  return (
    <Card className="mx-auto max-w-md p-6 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-card bg-action-soft text-action"><FolderOpen size={22} /></span>
      <h1 className="mt-4 text-lg font-semibold">Pas encore de dossier</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Bonjour {user.fullName}. Un agent GID ouvrira votre dossier lors de votre premier achat ; vos paiements et reçus apparaîtront ici.
      </p>
      <p className="mt-2 text-xs text-ink-subtle num">Compte : {user.phone}</p>
      <div className="mt-5 grid gap-2">
        <Link to="/client/catalogue"><Button block>Voir le catalogue</Button></Link>
        <Link to="/connexion" onClick={() => logout()}><Button block variant="secondary" icon={<LogOut size={16} />}>Se déconnecter</Button></Link>
      </div>
    </Card>
  );
}
