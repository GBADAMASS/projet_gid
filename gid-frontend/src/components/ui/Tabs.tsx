import { cn } from '@/lib/cn';

export function Segmented<T extends string>({ options, value, onChange, className }: {
  options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={cn('inline-flex rounded-lg border border-line bg-surface-muted p-0.5', className)} role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
            value === o.value ? 'bg-white text-ink shadow-card' : 'text-ink-muted hover:text-ink')}>
          {o.label}
          {o.count !== undefined && <span className="rounded-full bg-surface-muted px-1.5 text-[10px] num">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
