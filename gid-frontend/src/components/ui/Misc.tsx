import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const s = { sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs', lg: 'h-12 w-12 text-sm' }[size];
  return <span className={cn('grid shrink-0 place-items-center rounded-full bg-brand-50 font-semibold text-brand', s, className)}>{initials(name)}</span>;
}

export function PageHeader({ title, subtitle, breadcrumb, actions }: {
  title: ReactNode; subtitle?: ReactNode; breadcrumb?: string[]; actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {breadcrumb && <p className="mb-1 text-xs text-ink-subtle">{breadcrumb.join(' / ')}</p>}
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', icon, title, children, action, className }: {
  tone?: 'info' | 'warning' | 'danger' | 'success' | 'offline'; icon?: ReactNode; title?: ReactNode;
  children?: ReactNode; action?: ReactNode; className?: string;
}) {
  const t = {
    info: 'border-action-border bg-action-soft text-ink',
    warning: 'border-warning/30 bg-warning-soft text-warning-ink',
    danger: 'border-danger/30 bg-danger-soft text-danger-ink',
    success: 'border-success/30 bg-success-soft text-success-ink',
    offline: 'border-line-strong bg-offline-soft text-ink',
  }[tone];
  return (
    <div className={cn('flex items-start gap-3 rounded-card border px-4 py-3 text-sm', t, className)}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'text-[13px] opacity-90')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs text-ink-subtle">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-ink num">{value}</p>
    </div>
  );
}

export function Stepper({ step, total, className }: { step: number; total: number; className?: string }) {
  return (
    <div className={cn('flex items-center gap-1.5', className)} aria-label={`Étape ${step} sur ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < step ? 'bg-action' : 'bg-line')} />
      ))}
    </div>
  );
}
