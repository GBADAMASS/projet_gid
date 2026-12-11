import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Bell, CalendarClock, PackageX, TimerOff } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  expiredReservations, lotsExpiring, ruptures, safetyStockAlerts, sousSeuil, transfersInTransit, itemById, warehouseById,
} from '@/data/stock';
import { cn } from '@/lib/cn';

type AlertItem = { key: string; tone: 'danger' | 'warning' | 'info'; icon: typeof AlertTriangle; text: string; to: string };

/** Cloche de notifications back-office — alertes stock calculées en direct (ruptures, seuils, péremptions, échéances, transferts). */
export function StockAlertsBell() {
  const { scope } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const items = useMemo<AlertItem[]>(() => {
    const out: AlertItem[] = [];
    for (const a of ruptures(scope))
      out.push({ key: `r-${a.item.id}-${a.warehouseId}`, tone: 'danger', icon: PackageX, to: `/stock/articles/${a.item.id}`, text: `Rupture — ${a.item.name} (${warehouseById(a.warehouseId)?.name})` });
    for (const a of sousSeuil(scope))
      out.push({ key: `s-${a.item.id}-${a.warehouseId}`, tone: 'warning', icon: AlertTriangle, to: `/stock/articles/${a.item.id}`, text: `Sous seuil — ${a.item.name} : ${a.qty.available} dispo.` });
    for (const a of safetyStockAlerts(scope))
      out.push({ key: `sf-${a.item.id}-${a.warehouseId}`, tone: 'warning', icon: AlertTriangle, to: `/stock/articles/${a.item.id}`, text: `Stock de sécurité — ${a.item.name} sous ${warehouseById(a.warehouseId)?.name}` });
    for (const l of lotsExpiring(scope, 30).slice(0, 3))
      out.push({ key: `l-${l.id}`, tone: 'warning', icon: CalendarClock, to: `/stock/articles/${l.itemId}`, text: `Lot ${l.code} (${itemById(l.itemId)?.name}) expire le ${l.expiry}` });
    for (const r of expiredReservations(scope))
      out.push({ key: `rs-${r.id}`, tone: 'danger', icon: TimerOff, to: `/stock/articles/${r.itemId}`, text: `Réservation ${r.contract} expirée — libération auto (${r.qty} × ${itemById(r.itemId)?.name})` });
    for (const t of transfersInTransit(scope))
      out.push({ key: `t-${t.id}`, tone: 'info', icon: ArrowLeftRight, to: '/stock/transferts', text: `${t.ref} en transit — à réceptionner` });
    return out.slice(0, 15);
  }, [scope]);

  const danger = items.filter((i) => i.tone === 'danger').length;

  return (
    <div ref={ref} className="relative" onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button onClick={() => setOpen((o) => !o)} className="relative grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted" aria-label="Notifications stock">
        <Bell size={18} />
        {items.length > 0 && <span className={cn('absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-0.5 text-[9px] font-bold text-white', danger ? 'bg-danger' : 'bg-warning')}>{items.length > 9 ? '9+' : items.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-96 max-w-[90vw] overflow-hidden rounded-xl border border-line bg-white shadow-card">
          <p className="border-b border-line bg-surface px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-subtle">Alertes stock — {scope === 'ALL' ? 'consolidé' : scope}</p>
          <ul className="max-h-96 overflow-y-auto py-1">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-subtle">Aucune alerte — stock sous contrôle.</li>}
            {items.map((a) => (
              <li key={a.key}>
                <Link to={a.to} onClick={() => setOpen(false)} className="flex items-start gap-2.5 px-4 py-2.5 hover:bg-surface">
                  <span className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg',
                    a.tone === 'danger' ? 'bg-danger-soft text-danger-ink' : a.tone === 'warning' ? 'bg-warning-soft text-warning-ink' : 'bg-action-soft text-action')}>
                    <a.icon size={14} />
                  </span>
                  <span className="text-[13px] leading-snug text-ink">{a.text}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/stock" onClick={() => setOpen(false)} className="block border-t border-line bg-surface px-4 py-2 text-center text-xs font-medium text-action hover:underline">Ouvrir le tableau de bord stock →</Link>
        </div>
      )}
    </div>
  );
}
