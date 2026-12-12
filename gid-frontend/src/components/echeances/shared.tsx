import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button, Card, Notice, SyncBadge, ValidationBadge } from '@/components/ui';
import type { Payment } from '@/data/services/echeanceService';
import { dateTime, fcfa } from '@/lib/format';

export function useLoad<T>(loader: () => Promise<T>, key: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const ref = useRef(loader);
  ref.current = loader;
  const reload = useCallback(() => {
    setError(undefined); setData(undefined);
    ref.current().then(setData).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(reload, [reload, key]);
  return { data, error, reload };
}

export function LoadState({ error, retry }: { error?: string; retry: () => void }) {
  if (error) return <Notice tone="danger" action={<Button size="sm" variant="secondary" onClick={retry}>Réessayer</Button>}>{error}</Notice>;
  return <p role="status" className="py-10 text-center text-sm text-ink-subtle">Chargement…</p>;
}

export function DemoReceipt({ payment, children }: { payment: Payment; children: ReactNode }) {
  const rows = [['Reçu de démonstration', payment.receipt], ['Client', payment.clientName], ['Mode', payment.method], ['Date', dateTime(payment.at)]];
  return (
    <div className="mx-auto max-w-md space-y-4" role="status">
      <Card className="p-5">
        <div className="text-center">
          <CheckCircle2 size={36} className="mx-auto text-success" />
          <h1 className="mt-2 text-lg font-semibold">{payment.sync === 'local' ? "Enregistré sur l'appareil" : 'Paiement enregistré'}</h1>
          <p className="mt-1 text-3xl font-semibold num">{fcfa(payment.amount)}</p>
          <div className="mt-2 flex justify-center gap-2"><SyncBadge status={payment.sync} /><ValidationBadge status="en_attente" /></div>
        </div>
        <dl className="mt-4 divide-y divide-line">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-subtle">{k}</dt><dd className="text-right font-medium num">{v}</dd></div>)}
        </dl>
        <p className="text-xs text-ink-subtle">L'échéancier sera mis à jour après validation comptable.</p>
      </Card>
      {children}
    </div>
  );
}
