import { useMemo, useState } from 'react';
import { ClipboardList, PackagePlus, Plus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, Progress } from '@/components/ui';
import { PoBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { PURCHASE_ORDERS, itemById, reapproSuggestions, warehouseById } from '@/data/stock';
import { date, fcfa, num } from '@/lib/format';

/** Écran 85 — Bons de commande fournisseur (module M, assistant 5). */
export default function StockPurchaseOrdersPage() {
  const { scope } = useApp();
  const [whId, setWhId] = useState('');
  const [openId, setOpenId] = useState('');

  const pos = useMemo(() => PURCHASE_ORDERS
    .filter((p) => scope === 'ALL' || p.country === scope)
    .filter((p) => !whId || p.warehouseId === whId)
    .sort((a, b) => b.date.localeCompare(a.date)), [scope, whId]);

  const suggestions = useMemo(() => reapproSuggestions(scope).filter((s) => !whId || s.warehouseId === whId), [scope, whId]);

  return (
    <>
      <PageHeader
        title="Bons de commande fournisseur"
        subtitle="Brouillon → envoyé → reçu partiellement → reçu → clôturé"
        actions={<Button icon={<Plus size={16} />}>Nouveau bon</Button>}
      />

      {suggestions.length > 0 && (
        <Card className="mb-6">
          <CardHeader
            title="Propositions de réapprovisionnement"
            subtitle="Articles sous le seuil — commande fournisseur suggérée automatiquement"
            action={<Badge tone="info">{suggestions.length} proposition(s)</Badge>}
          />
          <CardBody className="grid gap-3 md:grid-cols-2">
            {suggestions.slice(0, 6).map((s) => (
              <div key={`${s.item.id}-${s.warehouseId}`} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.item.name}</p>
                  <p className="text-xs text-ink-subtle">{warehouseById(s.warehouseId)?.name} · dispo. {num(s.current)}, seuil {s.item.threshold}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="num text-sm font-semibold text-action">+{num(s.suggested)}</span>
                  <Button size="sm" variant="secondary" icon={<PackagePlus size={14} />}>Brouillon</Button>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <Card className="mb-4 p-4">
        <WarehouseFilter scope={scope} value={whId} onChange={setWhId} />
      </Card>

      <div className="space-y-3">
        {pos.map((po) => {
          const ordered = po.lines.reduce((a, l) => a + l.ordered, 0);
          const received = po.lines.reduce((a, l) => a + l.received, 0);
          const total = po.lines.reduce((a, l) => a + l.ordered * (itemById(l.itemId)?.costPrice ?? 0), 0);
          const pctReceived = ordered ? (received / ordered) * 100 : 0;
          const open = openId === po.id;
          return (
            <Card key={po.id}>
              <button className="w-full text-left" onClick={() => setOpenId(open ? '' : po.id)}>
                <CardBody>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="num font-semibold">{po.ref}</span>
                        <PoBadge status={po.status} />
                        {po.status !== 'cloture' && po.status !== 'recu' && po.expectedAt < new Date().toISOString().slice(0, 10) && <Badge tone="danger">En retard</Badge>}
                      </div>
                      <p className="mt-1 text-sm font-medium">{po.supplier}</p>
                      <p className="mt-0.5 text-xs text-ink-subtle">{warehouseById(po.warehouseId)?.name} · commandé le {date(po.date)} · livraison prévue {date(po.expectedAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="num text-lg font-semibold">{fcfa(total)}</p>
                      <p className="text-xs text-ink-subtle num">{num(received)} / {num(ordered)} unités reçues</p>
                    </div>
                  </div>
                  <div className="mt-3"><Progress value={pctReceived} tone={po.status === 'recu' || po.status === 'cloture' ? 'success' : po.status === 'recu_partiel' ? 'warning' : 'action'} size="sm" /></div>
                </CardBody>
              </button>
              {open && (
                <div className="border-t border-line px-5 py-4">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-ink-subtle"><th className="pb-2">Article</th><th className="pb-2 text-right">Commandé</th><th className="pb-2 text-right">Reçu</th><th className="pb-2 text-right">Écart</th><th className="pb-2 text-right">Montant</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {po.lines.map((l) => {
                        const it = itemById(l.itemId);
                        return (
                          <tr key={l.itemId}>
                            <td className="py-2">{it?.name}<span className="ml-2 text-xs text-ink-subtle num">{it?.sku}</span></td>
                            <td className="py-2 text-right num">{num(l.ordered)}</td>
                            <td className="py-2 text-right num">{num(l.received)}</td>
                            <td className={`py-2 text-right num ${l.received !== l.ordered ? 'font-semibold text-warning-ink' : 'text-ink-subtle'}`}>{l.received - l.ordered > 0 ? `+${num(l.received - l.ordered)}` : num(l.received - l.ordered)}</td>
                            <td className="py-2 text-right num">{fcfa(l.ordered * (it?.costPrice ?? 0))}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        })}
        {pos.length === 0 && <Card><CardBody className="py-12 text-center text-sm text-ink-subtle"><ClipboardList className="mx-auto mb-2" size={28} />Aucun bon de commande</CardBody></Card>}
      </div>
    </>
  );
}
