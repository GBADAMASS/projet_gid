import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './Card';

export function Kpi({ label, value, hint, icon, tone = 'default', className }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'brand'; className?: string;
}) {
  const valueTone = { default: 'text-ink', success: 'text-success', warning: 'text-warning', danger: 'text-danger', brand: 'text-white' }[tone];
  return (
    <Card className={cn('p-4', tone === 'brand' && 'border-brand !bg-brand', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-xs font-medium', tone === 'brand' ? 'text-white/70' : 'text-ink-subtle')}>{label}</p>
        {icon && <span className={cn('grid h-8 w-8 place-items-center rounded-lg', tone === 'brand' ? 'bg-white/10 text-white' : 'bg-surface-muted text-ink-muted')}>{icon}</span>}
      </div>
      <p className={cn('mt-2 text-2xl font-semibold tracking-tight num', valueTone)}>{value}</p>
      {hint && <p className={cn('mt-1 text-xs', tone === 'brand' ? 'text-white/70' : 'text-ink-subtle')}>{hint}</p>}
    </Card>
  );
}
