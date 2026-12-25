import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './Card';

export function Kpi({ label, value, hint, icon, tone = 'default', className }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'brand'; className?: string;
}) {
  const valueTone = { default: 'text-ink', success: 'text-success', warning: 'text-warning', danger: 'text-danger', brand: 'text-white' }[tone];
  const bgGradient = {
    default: 'bg-gradient-to-br from-surface-card to-surface-muted',
    success: 'bg-gradient-to-br from-success-soft to-success',
    warning: 'bg-gradient-to-br from-warning-soft to-warning',
    danger: 'bg-gradient-to-br from-danger-soft to-danger',
    brand: 'bg-gradient-to-br from-brand to-brand-700',
  }[tone];
  return (
    <Card className={cn('p-5 hover:shadow-cardHover transition-all duration-300', bgGradient[tone], tone === 'brand' && 'border-brand/20 !bg-brand', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-xs font-medium uppercase tracking-wide', tone === 'brand' ? 'text-white/70' : 'text-ink-subtle')}>{label}</p>
        {icon && <span className={cn('grid h-10 w-10 place-items-center rounded-xl shadow-sm', tone === 'brand' ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted')}>{icon}</span>}
      </div>
      <p className={cn('mt-3 text-3xl font-bold tracking-tight num', valueTone)}>{value}</p>
      {hint && <p className={cn('mt-2 text-xs', tone === 'brand' ? 'text-white/70' : 'text-ink-subtle')}>{hint}</p>}
    </Card>
  );
}
