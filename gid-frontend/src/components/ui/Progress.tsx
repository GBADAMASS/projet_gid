import { cn } from '@/lib/cn';

export function Progress({ value, tone = 'action', className, size = 'md' }: {
  value: number; tone?: 'action' | 'success' | 'warning' | 'danger' | 'white'; className?: string; size?: 'sm' | 'md';
}) {
  const bar = { action: 'bg-action', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', white: 'bg-white' }[tone];
  return (
    <div className={cn('w-full overflow-hidden rounded-full', tone === 'white' ? 'bg-white/20' : 'bg-surface-muted', size === 'sm' ? 'h-1.5' : 'h-2', className)}
      role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-all', bar)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
