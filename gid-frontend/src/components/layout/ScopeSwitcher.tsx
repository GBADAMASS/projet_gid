import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe2, Lock } from 'lucide-react';
import { Flag } from '@/components/ui';
import { canSwitchCountry, useApp } from '@/context/AppContext';
import { COUNTRIES } from '@/data/store';
import { cn } from '@/lib/cn';
import type { CountryScope } from '@/types/domain';

/**
 * Sélecteur de périmètre du back-office.
 * Administrateur central / direction : Togo, Niger, Mali ou Consolidé — les données sont rechargées depuis
 * la base du pays choisi. Autres profils (dont l'administrateur d'un pays) : pays verrouillé.
 */
export function ScopeSwitcher() {
  const { user, scope, setScope } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const allowed = canSwitchCountry(user);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const label = (s: CountryScope) => (s === 'ALL' ? 'Consolidé (3 pays)' : COUNTRIES.find((c) => c.code === s)!.name);

  if (!allowed) {
    return (
      <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink" title="Compte rattaché à ce pays : seul un administrateur central ou la direction peut consulter les autres pays">
        {scope !== 'ALL' && <Flag code={scope} />}{label(scope)}<Lock size={12} className="text-ink-subtle" />
      </span>
    );
  }

  const options: CountryScope[] = ['ALL', 'TG', 'NE', 'ML'];
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink hover:bg-surface-muted">
        {scope === 'ALL' ? <Globe2 size={15} className="text-action" /> : <Flag code={scope} />}
        {label(scope)}
        <ChevronDown size={14} className="text-ink-subtle" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-60 rounded-card border border-line bg-white p-1 shadow-pop">
          <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">Périmètre des données</p>
          {options.map((o) => (
            <button key={o} onClick={() => { setScope(o); setOpen(false); }}
              className={cn('flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm hover:bg-surface', scope === o && 'bg-action-soft')}>
              {o === 'ALL' ? <Globe2 size={16} className="text-action" /> : <Flag code={o} />}
              <span className="flex-1">{label(o)}</span>
              {scope === o && <Check size={15} className="text-action" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
