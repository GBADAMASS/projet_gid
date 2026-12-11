import { cn } from '@/lib/cn';

export function Logo({ inverted, subtitle, className }: { inverted?: boolean; subtitle?: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className={cn('grid h-9 w-9 place-items-center rounded-lg text-sm font-bold', inverted ? 'bg-white text-brand' : 'bg-brand text-white')}>G</span>
      <div className="leading-tight">
        <p className={cn('text-base font-bold tracking-tight', inverted ? 'text-white' : 'text-brand')}>GID</p>
        {subtitle && <p className={cn('text-[11px]', inverted ? 'text-white/60' : 'text-ink-subtle')}>{subtitle}</p>}
      </div>
    </div>
  );
}
