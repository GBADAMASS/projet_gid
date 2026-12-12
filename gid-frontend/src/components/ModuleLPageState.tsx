import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Card, CardBody } from '@/components/ui';

export function ModuleLPageState({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error?: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <Card aria-busy="true" aria-label="Chargement des données">
        <CardBody className="space-y-5">
          <div className="h-5 w-56 animate-pulse rounded bg-surface-muted" />
          <div className="grid gap-3 md:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-20 animate-pulse rounded-lg bg-surface-muted" />)}
          </div>
          <div className="space-y-3">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-11 animate-pulse rounded bg-surface-muted" />)}
          </div>
        </CardBody>
      </Card>
    );
  }

  if (error) {
    return (
      <Card role="alert">
        <CardBody className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-danger">{error}</p>
          <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={onRetry}>Réessayer</Button>
        </CardBody>
      </Card>
    );
  }

  return children;
}
