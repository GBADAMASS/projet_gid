import { cn } from '@/lib/cn';

/** Emblème GID : « G » sur la couleur de marque, anneau d'accent (jaune) et point de signature (rouge). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('h-9 w-9 shrink-0', className)} role="img" aria-label="GID">
      <circle cx="24" cy="24" r="23" className="fill-accent" />
      <circle cx="24" cy="24" r="19" className="fill-brand" />
      <path d="M31.5 17.2A10 10 0 1 0 34 24h-9.5" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="36.5" cy="11.5" r="4.5" className="fill-signal stroke-white" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ inverted, subtitle, className }: { inverted?: boolean; subtitle?: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <div className="leading-tight">
        <p className={cn('text-base font-bold tracking-tight', inverted ? 'text-white' : 'text-brand')}>GID</p>
        {subtitle && <p className={cn('text-[11px]', inverted ? 'text-white/60' : 'text-ink-subtle')}>{subtitle}</p>}
      </div>
    </div>
  );
}
