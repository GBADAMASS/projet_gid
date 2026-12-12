import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Button, Card, Notice } from '@/components/ui';

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />{children}</Link>;
}

export function Loading() {
  return (
    <div role="status" aria-label="Chargement" className="space-y-3">
      {['h-24', 'h-40', 'h-12'].map((h) => <Card key={h} className={`${h} animate-pulse !bg-surface-muted motion-reduce:animate-none`} />)}
    </div>
  );
}

export function LoadError({ message, onRetry, extra }: { message: string; onRetry: () => void; extra?: ReactNode }) {
  return (
    <div role="alert" className="space-y-3">
      <Notice tone="danger" icon={<AlertCircle size={18} />} title="Chargement impossible">{message}</Notice>
      <Button size="lg" block onClick={onRetry}>Réessayer</Button>
      {extra}
    </div>
  );
}
