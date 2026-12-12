import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, Package, Truck, XCircle } from 'lucide-react';
import { Badge, type Tone } from '@/components/ui';
import {
  DELIVERY_FAILURE_LABELS, DELIVERY_STATUS_LABELS,
  type Delivery, type DeliveryFailureReason, type DeliveryStatus,
} from '@/data/delivery';
import { cn } from '@/lib/cn';

/** Badge de statut de livraison — toujours icône + texte. */
export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  const config: Record<DeliveryStatus, { tone: Tone; label: string; icon: ReactNode }> = {
    a_livrer: { tone: 'info', label: DELIVERY_STATUS_LABELS.a_livrer, icon: <Clock size={12} /> },
    en_route: { tone: 'warning', label: DELIVERY_STATUS_LABELS.en_route, icon: <Truck size={12} /> },
    livre: { tone: 'success', label: DELIVERY_STATUS_LABELS.livre, icon: <CheckCircle2 size={12} /> },
    echec: { tone: 'danger', label: DELIVERY_STATUS_LABELS.echec, icon: <XCircle size={12} /> },
  };
  const { tone, label, icon } = config[status];
  return <Badge tone={tone} icon={icon}>{label}</Badge>;
}

/** Badge de motif d'échec de livraison. */
export function FailureReasonBadge({ reason }: { reason: DeliveryFailureReason }) {
  const tone: Record<DeliveryFailureReason, Tone> = {
    absent: 'warning',
    adresse: 'danger',
    refus: 'danger',
    article: 'warning',
    autre: 'neutral',
  };
  return <Badge tone={tone[reason]}>{DELIVERY_FAILURE_LABELS[reason]}</Badge>;
}

/** Carte de livraison — affichage compact pour listes. */
export function DeliveryCard({ delivery, onClick }: { delivery: Delivery; onClick?: () => void }) {
  return (
    <div 
      className={cn(
        'rounded-lg border border-line bg-white p-4 transition-colors',
        onClick && 'cursor-pointer hover:border-action',
        delivery.status === 'a_livrer' && 'ring-1 ring-action/20'
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-ink-subtle">{delivery.ref}</span>
            <DeliveryStatusBadge status={delivery.status} />
          </div>
          <h3 className="mt-1 font-medium text-ink">{delivery.clientName}</h3>
          <div className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
            <MapPin size={12} />
            <span>{delivery.address}</span>
          </div>
        </div>
      </div>
      {delivery.itemName && (
        <div className="mt-2 flex items-center gap-2 text-sm text-ink-muted">
          <Package size={14} />
          <span>{delivery.itemName}</span>
          {delivery.serialValue && (
            <span className="font-mono text-xs">S/N: {delivery.serialValue}</span>
          )}
        </div>
      )}
      {delivery.status === 'echec' && delivery.failureReason && (
        <div className="mt-2 rounded bg-danger-soft px-2 py-1 text-xs text-danger-ink">
          {DELIVERY_FAILURE_LABELS[delivery.failureReason]}
          {delivery.failureNote && ` — ${delivery.failureNote}`}
        </div>
      )}
    </div>
  );
}

/** Timeline de livraison — étapes visuelles. */
export function DeliveryTimeline({ delivery }: { delivery: Delivery }) {
  const steps = [
    { label: 'Planifiée', date: delivery.scheduledAt, done: true },
    { label: 'En route', date: delivery.startedAt, done: !!delivery.startedAt },
    { label: delivery.status === 'echec' ? 'Échec' : 'Livrée', date: delivery.completedAt, done: !!delivery.completedAt },
  ];

  return (
    <div className="space-y-3">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
            step.done ? 'bg-success-soft text-success' : 'bg-surface-muted text-ink-subtle'
          )}>
            {step.done ? <CheckCircle2 size={14} /> : <Clock size={14} />}
          </div>
          <div className="flex-1">
            <p className={cn('text-sm font-medium', !step.done && 'text-ink-subtle')}>{step.label}</p>
            {step.date && <p className="text-xs text-ink-subtle">{new Date(step.date).toLocaleString('fr-FR')}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Info géolocalisation — affiche lat/lng avec précision. */
export function LocationInfo({ lat, lng, accuracy }: { lat?: number; lng?: number; accuracy?: number }) {
  if (!lat || !lng) return null;
  return (
    <div className="flex items-center gap-2 text-sm text-ink-muted">
      <MapPin size={14} />
      <span className="font-mono">{lat.toFixed(4)}° N, {lng.toFixed(4)}° E</span>
      {accuracy && <span className="text-xs">(±{accuracy}m)</span>}
    </div>
  );
}

/** Alerte de livraison en échec. */
export function DeliveryFailureAlert({ delivery }: { delivery: Delivery }) {
  if (delivery.status !== 'echec') return null;
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-soft/50 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" />
        <div>
          <p className="text-sm font-medium text-danger-ink">Échec de livraison</p>
          <p className="text-sm text-ink-muted">
            {delivery.failureReason && DELIVERY_FAILURE_LABELS[delivery.failureReason]}
            {delivery.failureNote && ` — ${delivery.failureNote}`}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Bouton d'action pour livraison. */
export function DeliveryActionButton({ 
  status, 
  onStart, 
  onComplete, 
  onFail,
  size = 'md'
}: { 
  status: DeliveryStatus;
  onStart?: () => void;
  onComplete?: () => void;
  onFail?: () => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass = size === 'sm' ? 'h-8 px-3 text-xs' : size === 'lg' ? 'h-12 px-6 text-base' : 'h-10 px-4 text-sm';
  
  if (status === 'a_livrer') {
    return (
      <button 
        onClick={onStart}
        className={cn('inline-flex items-center justify-center gap-2 rounded-lg bg-action font-medium text-white transition-colors hover:bg-action-hover', sizeClass)}
      >
        <Truck size={16} />
        Démarrer la livraison
      </button>
    );
  }
  
  if (status === 'en_route') {
    return (
      <div className="flex gap-2">
        <button 
          onClick={onComplete}
          className={cn('inline-flex items-center justify-center gap-2 rounded-lg bg-success font-medium text-white transition-colors hover:bg-success-ink', sizeClass)}
        >
          <CheckCircle2 size={16} />
          Confirmer la livraison
        </button>
        <button 
          onClick={onFail}
          className={cn('inline-flex items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger-soft text-danger-ink font-medium transition-colors hover:bg-danger-soft/80', sizeClass)}
        >
          <XCircle size={16} />
          Échec
        </button>
      </div>
    );
  }
  
  return null;
}
