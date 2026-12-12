import { useState, type ReactNode, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MessageSquare, Phone, Wrench } from 'lucide-react';
import { Badge, type Tone } from '@/components/ui';
import {
  SAV_ACTION_LABELS, SAV_CATEGORY_LABELS, SAV_PRIORITY_LABELS, SAV_STATUS_LABELS,
  daysOpen, isOverdue,
  type SavAction, type SavActionType, type SavCategory, type SavTicket, type SavTicketStatus,
} from '@/data/sav';
import { cn } from '@/lib/cn';

/** Badge de statut SAV — toujours icône + texte. */
export function SavStatusBadge({ status }: { status: SavTicketStatus }) {
  const config: Record<SavTicketStatus, { tone: Tone; label: string; icon: ReactNode }> = {
    ouvert: { tone: 'info', label: SAV_STATUS_LABELS.ouvert, icon: <Clock size={12} /> },
    diagnostic: { tone: 'warning', label: SAV_STATUS_LABELS.diagnostic, icon: <AlertTriangle size={12} /> },
    en_reparation: { tone: 'warning', label: SAV_STATUS_LABELS.en_reparation, icon: <Wrench size={12} /> },
    echange: { tone: 'warning', label: SAV_STATUS_LABELS.echange, icon: <CheckCircle2 size={12} /> },
    clos: { tone: 'success', label: SAV_STATUS_LABELS.clos, icon: <CheckCircle2 size={12} /> },
  };
  const { tone, label, icon } = config[status];
  return <Badge tone={tone} icon={icon}>{label}</Badge>;
}

/** Badge de priorité SAV. */
export function SavPriorityBadge({ priority }: { priority: SavTicket['priority'] }) {
  const tone: Record<SavTicket['priority'], Tone> = {
    basse: 'neutral',
    normale: 'info',
    haute: 'warning',
    urgente: 'danger',
  };
  return <Badge tone={tone[priority]}>{SAV_PRIORITY_LABELS[priority]}</Badge>;
}

/** Badge de catégorie SAV. */
export function SavCategoryBadge({ category }: { category: SavCategory }) {
  return <Badge tone="neutral">{SAV_CATEGORY_LABELS[category]}</Badge>;
}

/** Badge d'action SAV. */
export function SavActionBadge({ type }: { type: SavActionType }) {
  const icon: Record<SavActionType, ReactNode> = {
    appel: <Phone size={12} />,
    visite: <MessageSquare size={12} />,
    diagnostic: <AlertTriangle size={12} />,
    reparation: <Wrench size={12} />,
    echange: <CheckCircle2 size={12} />,
    message: <MessageSquare size={12} />,
    creation: <Clock size={12} />,
  };
  return <Badge tone="neutral" icon={icon[type]}>{SAV_ACTION_LABELS[type]}</Badge>;
}

/** Carte de ticket SAV — affichage compact pour listes. */
export function SavTicketCard({ ticket, onClick }: { ticket: SavTicket; onClick?: () => void }) {
  const overdue = isOverdue(ticket);
  const days = daysOpen(ticket);
  
  return (
    <div 
      className={cn(
        'rounded-lg border border-line bg-white p-4 transition-colors',
        onClick && 'cursor-pointer hover:border-action',
        overdue && 'border-warning/50 bg-warning-soft/30'
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-ink-subtle">{ticket.ref}</span>
            <SavStatusBadge status={ticket.status} />
            <SavPriorityBadge priority={ticket.priority} />
          </div>
          <h3 className="mt-1 font-medium text-ink">{ticket.clientName}</h3>
          <p className="mt-1 text-sm text-ink-muted">{ticket.itemName}</p>
          <div className="mt-1 flex items-center gap-2 text-xs text-ink-subtle">
            <span>S/N: {ticket.serialValue}</span>
            <span>·</span>
            <span>{ticket.category}</span>
            {overdue && (
              <>
                <span>·</span>
                <span className="font-medium text-warning-ink">{days}j ouvert</span>
              </>
            )}
          </div>
        </div>
      </div>
      {ticket.description && (
        <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{ticket.description}</p>
      )}
      {ticket.warranty && (
        <div className="mt-2 flex items-center gap-1 text-xs text-success-ink">
          <CheckCircle2 size={12} />
          <span>Sous garantie jusqu'au {ticket.warrantyEnd}</span>
        </div>
      )}
      {!ticket.warranty && (
        <div className="mt-2 flex items-center gap-1 text-xs text-warning-ink">
          <AlertTriangle size={12} />
          <span>Hors garantie</span>
        </div>
      )}
    </div>
  );
}

/** Timeline d'actions SAV. */
export function SavTimeline({ actions }: { actions: SavAction[] }) {
  return (
    <div className="space-y-4">
      {actions.map((action, i) => (
        <div key={action.id} className="flex gap-3">
          <div className="flex flex-col items-center">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted">
              {action.type === 'appel' ? <Phone size={14} /> :
               action.type === 'message' ? <MessageSquare size={14} /> :
               action.type === 'diagnostic' ? <AlertTriangle size={14} /> :
               action.type === 'reparation' ? <Wrench size={14} /> :
               action.type === 'echange' ? <CheckCircle2 size={14} /> :
               <Clock size={14} />}
            </div>
            {i < actions.length - 1 && <div className="mt-1 h-8 w-0.5 bg-line" />}
          </div>
          <div className="min-w-0 flex-1 pb-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">{SAV_ACTION_LABELS[action.type]}</p>
              <span className="text-xs text-ink-subtle">
                {new Date(action.createdAt).toLocaleString('fr-FR', { 
                  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' 
                })}
              </span>
            </div>
            <p className="text-sm text-ink-muted">{action.note}</p>
            <p className="text-xs text-ink-subtle">Par {action.userName}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Formulaire de création de ticket SAV. */
export function SavTicketForm({ 
  onSubmit, 
  serialValue, 
  itemName,
  clientName,
}: { 
  onSubmit: (data: { category: SavCategory; description: string; photos?: string[] }) => void;
  serialValue?: string;
  itemName?: string;
  clientName?: string;
}) {
  const [category, setCategory] = useState<SavCategory>('autre');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ category, description });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {(serialValue || itemName || clientName) && (
        <div className="rounded-lg bg-surface-muted p-3 text-sm">
          {clientName && <p><span className="text-ink-subtle">Client :</span> {clientName}</p>}
          {itemName && <p><span className="text-ink-subtle">Article :</span> {itemName}</p>}
          {serialValue && <p><span className="text-ink-subtle">N° série :</span> <span className="font-mono">{serialValue}</span></p>}
        </div>
      )}
      
      <div>
        <label className="mb-1 block text-sm font-medium">Catégorie du problème</label>
        <select 
          value={category} 
          onChange={(e) => setCategory(e.target.value as SavCategory)}
          className="w-full rounded-lg border border-line px-3 py-2 text-sm"
        >
          {Object.entries(SAV_CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>
      
      <div>
        <label className="mb-1 block text-sm font-medium">Description du problème</label>
        <textarea 
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-line px-3 py-2 text-sm"
          rows={4}
          placeholder="Décrivez le problème en détail..."
          required
        />
      </div>
      
      <div>
        <label className="mb-1 block text-sm font-medium">Photos (optionnel)</label>
        <button 
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line px-4 py-4 text-ink-subtle"
          onClick={() => {
            // TODO: Implémenter la prise de photo
            console.log('Photo upload not implemented');
          }}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Ajouter des photos
        </button>
      </div>
      
      <button 
        type="submit"
        disabled={!description.trim()}
        className="w-full rounded-lg bg-action px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-action-hover disabled:opacity-50"
      >
        Envoyer le ticket
      </button>
    </form>
  );
}

/** Statut de garantie. */
export function WarrantyBadge({ warranty, warrantyEnd }: { warranty: boolean; warrantyEnd?: string }) {
  if (warranty) {
    return (
      <Badge tone="success" icon={<CheckCircle2 size={12} />}>
        Sous garantie{warrantyEnd && ` jusqu'au ${warrantyEnd}`}
      </Badge>
    );
  }
  return <Badge tone="warning" icon={<AlertTriangle size={12} />}>Hors garantie</Badge>;
}

/** Alerte ticket en retard. */
export function SavOverdueAlert({ ticket }: { ticket: SavTicket }) {
  if (!isOverdue(ticket)) return null;
  const days = daysOpen(ticket);
  return (
    <div className="rounded-lg border border-warning/30 bg-warning-soft/50 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning-ink" />
        <div>
          <p className="text-sm font-medium text-warning-ink">Ticket en retard</p>
          <p className="text-sm text-ink-muted">
            Ouvert depuis {days} jours sans résolution. Action requise.
          </p>
        </div>
      </div>
    </div>
  );
}
