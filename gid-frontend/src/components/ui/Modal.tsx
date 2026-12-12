import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Fenêtre modale centrée (maquettes Stitch écrans 57–63). */
export function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-6" role="dialog" aria-modal="true" onClick={onClose}>
      <div className={cn('flex max-h-[90vh] w-full flex-col gap-5 overflow-y-auto rounded-card border border-line bg-surface-card p-6 shadow-pop', wide ? 'max-w-[640px]' : 'max-w-[480px]')}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line pb-4">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
          <button type="button" aria-label="Fermer" onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded text-ink-subtle hover:bg-surface-muted hover:text-ink">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Corps de formulaire de modale : champs + pied d'actions aligné à droite. */
export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-3 border-t border-line pt-4">{children}</div>;
}
