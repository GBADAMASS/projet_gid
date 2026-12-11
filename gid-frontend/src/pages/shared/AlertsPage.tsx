import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { AlertBadge, Button, Card, Flag, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { alertsIn } from '@/data/selectors';
import { dateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Écran 39 — Alertes & incidents (sections G, H). Fusionne AZO supervision_05 + tableaudebord_06 (doublons). */
export default function AlertsPage() {
  const { scope } = useApp();
  const icon = { critique: AlertOctagon, attention: AlertTriangle, info: Info };
  const tone = { critique: 'bg-danger-soft text-danger', attention: 'bg-warning-soft text-warning', info: 'bg-surface-muted text-ink-muted' };
  return (
    <>
      <PageHeader title="Alertes & incidents" subtitle="Synchronisation, reçus, caisse, visites, sécurité" />
      <Card className="divide-y divide-line">
        {alertsIn(scope).map((a) => {
          const I = icon[a.level];
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className={cn('grid h-10 w-10 place-items-center rounded-lg', tone[a.level])}><I size={18} /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><p className="font-medium">{a.title}</p><AlertBadge level={a.level} /></div>
                <p className="text-sm text-ink-muted">{a.detail}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-subtle"><Flag code={a.country} className="h-3 w-[18px]" />{dateTime(a.at)}</p>
              </div>
              <div className="flex gap-2"><Button size="sm" variant="secondary">Assigner</Button><Button size="sm">Traiter</Button></div>
            </div>
          );
        })}
      </Card>
    </>
  );
}
