import { Link } from 'react-router-dom';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { useProspection } from './store';

/**
 * Bandeau de synchronisation affiché en haut de chaque écran du module.
 * « En ligne / Hors ligne · N opérations en attente » — cliquable vers
 * la liste des opérations ; la synchro réelle est gérée par le socle.
 */
export function SyncBanner() {
  const { online } = useApp();
  const { ops } = useProspection();
  const pending = ops.filter((o) => o.sync !== 'synchronise').length;
  return (
    <Link to="/prospection/operations"
      className={cn('mb-4 flex items-center gap-2 rounded-card border px-4 py-2.5 text-xs font-medium transition-colors',
        online ? 'border-line bg-white text-ink-muted hover:border-line-strong' : 'border-warning/30 bg-warning-soft text-warning-ink')}>
      {online ? <RefreshCw size={14} className="text-success" /> : <CloudOff size={14} />}
      {online ? 'En ligne' : 'Hors ligne'} · {pending} opération{pending > 1 ? 's' : ''} en attente
      <span className="ml-auto text-[11px] font-normal underline-offset-2 hover:underline">Détail</span>
    </Link>
  );
}
