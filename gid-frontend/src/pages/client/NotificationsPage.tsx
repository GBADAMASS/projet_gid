import { BellRing, CalendarRange, CheckCircle2, Package } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { NOTIFICATIONS } from '@/data/store';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const ICON = { validation: CheckCircle2, rappel: BellRing, catalogue: Package, recap: CalendarRange };
const TONE = { validation: 'bg-success-soft text-success', rappel: 'bg-warning-soft text-warning', catalogue: 'bg-action-soft text-action', recap: 'bg-brand-50 text-brand' };

/** Écran 14 — Notifications (après validation comptable, rappels, récap). Source : AZO client_11. */
export default function NotificationsPage() {
  const { refresh } = useApp();
  const unread = NOTIFICATIONS.some((n) => !n.read);
  const readAll = () => api('/notifications/read', { method: 'POST' }).then(refresh).catch(() => {});
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="ghost" size="sm" disabled={!unread} onClick={readAll}>Tout marquer comme lu</Button>} />
      <Card className="divide-y divide-line">
        {NOTIFICATIONS.map((n) => {
          const I = ICON[n.kind];
          return (
            <div key={n.id} className={cn('flex gap-3 px-5 py-4', !n.read && 'bg-action-soft/40')}>
              <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', TONE[n.kind])}><I size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="text-sm text-ink-muted">{n.body}</p>
                <p className="mt-1 text-xs text-ink-subtle">{dateTime(n.at)}</p>
              </div>
              {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-action" aria-label="Non lu" />}
            </div>
          );
        })}
      </Card>
    </>
  );
}
