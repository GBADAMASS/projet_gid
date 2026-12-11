import type { ReactNode } from 'react';
import { CheckCircle2, Clock, CloudOff, RefreshCw, XCircle, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { AlertLevel, SyncStatus, ValidationStatus } from '@/types/domain';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'offline';

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-ink-muted',
  info: 'bg-action-soft text-action',
  success: 'bg-success-soft text-success-ink',
  warning: 'bg-warning-soft text-warning-ink',
  danger: 'bg-danger-soft text-danger-ink',
  offline: 'bg-offline-soft text-offline',
};

export function Badge({ tone = 'neutral', icon, children, className }: {
  tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

/** Statut comptable — toujours icône + texte (la couleur n'est jamais seule porteuse d'information). */
export function ValidationBadge({ status }: { status: ValidationStatus }) {
  const map = {
    en_attente: { tone: 'warning' as const, label: 'En attente', icon: <Clock size={12} /> },
    valide: { tone: 'success' as const, label: 'Validé', icon: <CheckCircle2 size={12} /> },
    rejete: { tone: 'danger' as const, label: 'Rejeté', icon: <XCircle size={12} /> },
  }[status];
  return <Badge tone={map.tone} icon={map.icon}>{map.label}</Badge>;
}

export function SyncBadge({ status }: { status: SyncStatus }) {
  const map = {
    local: { tone: 'offline' as const, label: 'En attente de synchro', icon: <CloudOff size={12} /> },
    synchronise: { tone: 'info' as const, label: 'Synchronisé', icon: <RefreshCw size={12} /> },
    echec: { tone: 'danger' as const, label: 'Échec synchro', icon: <AlertTriangle size={12} /> },
  }[status];
  return <Badge tone={map.tone} icon={map.icon}>{map.label}</Badge>;
}

export function AlertBadge({ level }: { level: AlertLevel }) {
  const map = {
    critique: { tone: 'danger' as const, label: 'Critique' },
    attention: { tone: 'warning' as const, label: 'Attention' },
    info: { tone: 'neutral' as const, label: 'Info' },
  }[level];
  return <Badge tone={map.tone}>{map.label}</Badge>;
}
