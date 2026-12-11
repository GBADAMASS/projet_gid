import { CloudOff, RefreshCw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';

export function SyncIndicator({ pending = 0, compact }: { pending?: number; compact?: boolean }) {
  const { online } = useApp();
  return (
    <span className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium',
      online ? 'border-line bg-white text-ink-muted' : 'border-warning/30 bg-warning-soft text-warning-ink')}>
      {online ? <RefreshCw size={14} className="text-success" /> : <CloudOff size={14} />}
      {!compact && (online ? (pending ? `${pending} à synchroniser` : 'Synchronisé') : 'Hors ligne')}
    </span>
  );
}
