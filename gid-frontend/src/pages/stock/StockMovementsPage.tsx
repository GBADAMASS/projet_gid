import { useMemo, useState } from 'react';
import { Download, Paperclip, ScrollText } from 'lucide-react';
import { Button, Card, PageHeader, Segmented } from '@/components/ui';
import { MovementBadge, SignedQty, WarehouseFilter, ConditionBadge } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { MOVEMENT_LABEL, STOCK_ITEMS, itemById, movementsOf, warehouseById, type MovementKind } from '@/data/stock';
import { downloadCsv } from '@/lib/export';
import { dateTime, num } from '@/lib/format';

const PERIODS = [
  { value: '7', label: '7 j' }, { value: '30', label: '30 j' }, { value: '90', label: '90 j' }, { value: '0', label: 'Tout' },
] as const;

/** Écran 83 — Journal des mouvements (module M, assistant 5). */
export default function StockMovementsPage() {
  const { scope } = useApp();
  const [kind, setKind] = useState<MovementKind | ''>('');
  const [itemId, setItemId] = useState('');
  const [whId, setWhId] = useState('');
  const [days, setDays] = useState<string>('30');

  const items = useMemo(() => STOCK_ITEMS.filter((i) => scope === 'ALL' || i.country === scope), [scope]);
  const rows = useMemo(() => {
    const limit = days === '0' ? 0 : Date.now() - Number(days) * 86_400_000;
    return movementsOf(itemId || undefined, whId || undefined)
      .filter((m) => scope === 'ALL' || m.country === scope)
      .filter((m) => !kind || m.kind === kind)
      .filter((m) => !itemId || m.itemId === itemId)
      .filter((m) => limit === 0 || new Date(m.date).getTime() >= limit);
  }, [kind, itemId, whId, days, scope]);

  const exportCsv = () => downloadCsv(
    `mouvements-stock-${scope}-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Date', 'Type', 'Article', 'Entrepôt', 'Quantité', 'Motif', 'État retour', 'Par', 'Pièce jointe'],
    rows.map((m) => [dateTime(m.date), MOVEMENT_LABEL[m.kind], itemById(m.itemId)?.name ?? m.itemId, warehouseById(m.warehouseId)?.name ?? '', m.qty, m.motive ?? '', m.condition ?? '', m.user, m.attachment ?? '']),
  );

  return (
    <>
      <PageHeader
        title="Journal des mouvements"
        subtitle="Traçabilité complète — réception, réservation, libération, livraison, transfert, retour, ajustement, perte"
        actions={<Button variant="secondary" icon={<Download size={16} />} onClick={exportCsv}>Exporter CSV</Button>}
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select className="input h-10 w-auto" value={kind} onChange={(e) => setKind(e.target.value as MovementKind | '')}>
            <option value="">Tous les types</option>
            {(Object.keys(MOVEMENT_LABEL) as MovementKind[]).map((k) => <option key={k} value={k}>{MOVEMENT_LABEL[k]}</option>)}
          </select>
          <select className="input h-10 min-w-56 flex-1" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Tous les articles</option>
            {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <WarehouseFilter scope={scope} value={whId} onChange={setWhId} />
          <Segmented value={days} onChange={setDays} options={PERIODS.map((p) => ({ value: p.value as string, label: p.label }))} />
        </div>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="border-b border-line bg-surface">
              <tr>
                <th className="th text-left">Date</th>
                <th className="th text-left">Type</th>
                <th className="th text-left">Article</th>
                <th className="th text-left">Entrepôt</th>
                <th className="th text-right">Quantité</th>
                <th className="th text-left">Motif / référence</th>
                <th className="th text-left">Par</th>
                <th className="th text-left">Pièce</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={m.id} className="hover:bg-surface">
                  <td className="td whitespace-nowrap"><span className="num text-xs">{dateTime(m.date)}</span></td>
                  <td className="td"><MovementBadge kind={m.kind} /></td>
                  <td className="td">
                    <p className="font-medium">{itemById(m.itemId)?.name ?? '—'}</p>
                    <p className="text-xs text-ink-subtle num">{itemById(m.itemId)?.sku}</p>
                  </td>
                  <td className="td"><span className="text-xs">{warehouseById(m.warehouseId)?.name}</span></td>
                  <td className="td text-right"><SignedQty qty={m.qty} /></td>
                  <td className="td max-w-56"><span className="flex items-center gap-1.5 text-xs text-ink-muted"><span className="truncate" title={m.motive}>{m.motive ?? '—'}</span>{m.condition && <ConditionBadge condition={m.condition} />}</span></td>
                  <td className="td"><span className="text-xs">{m.user}</span></td>
                  <td className="td">{m.attachment ? <span className="inline-flex items-center gap-1 text-xs text-action"><Paperclip size={12} />{m.attachment}</span> : <span className="text-xs text-ink-subtle">—</span>}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-ink-subtle">
                  <ScrollText className="mx-auto mb-2" size={28} />Aucun mouvement pour ces filtres
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-2 text-xs text-ink-subtle num">{num(rows.length)} mouvement(s) affiché(s)</p>
      </Card>
    </>
  );
}
