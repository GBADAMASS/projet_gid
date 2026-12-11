import { useCallback, useEffect, useState } from 'react';
import { Loader2, LocateFixed, MapPin } from 'lucide-react';
import { Button, Card, CardBody, Notice } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { getPosition } from './geo';
import type { GeoPoint } from './types';

/**
 * Carte de position GPS partagée (écrans 50, 52, 56).
 * Affiche la position fictive du pays puis tente le vrai GPS via « Actualiser ».
 */
export function GpsCard({ onPoint, compact, bare }: { onPoint?: (p: GeoPoint, real: boolean) => void; compact?: boolean; bare?: boolean }) {
  const { country } = useApp();
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [real, setReal] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const r = await getPosition(country);
    setPoint(r.point);
    setReal(r.real);
    onPoint?.(r.point, r.real);
    setLoading(false);
  }, [country, onPoint]);

  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const body = (
    <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-action-soft text-action"><MapPin size={18} /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Position GPS</p>
              {point ? (
                <>
                  <p className="num text-xs text-ink-muted">{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</p>
                  <p className="text-xs text-ink-subtle">Précision ± {point.accuracy} m · {point.label}</p>
                  {!real && <p className="mt-0.5 text-[11px] text-warning-ink">Position fictive — GPS non autorisé ou indisponible.</p>}
                </>
              ) : (
                <p className="flex items-center gap-1.5 text-xs text-ink-subtle"><Loader2 size={12} className="animate-spin" /> Localisation…</p>
              )}
            </div>
          </div>
          <Button size="sm" variant="secondary" className="h-11" icon={loading ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} onClick={refresh} disabled={loading}>
            Actualiser
          </Button>
        </div>
        {!compact && point && (
          <Notice tone="info" className="mt-3" icon={<LocateFixed size={16} />}>
            Votre position n'est suivie que pendant la tournée.
          </Notice>
        )}
    </div>
  );

  return bare ? body : <Card><CardBody className={compact ? 'p-4' : undefined}>{body}</CardBody></Card>;
}
