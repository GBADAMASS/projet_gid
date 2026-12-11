import { useMemo, useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader, Select, Textarea } from '@/components/ui';
import { TransferBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { STOCK_ITEMS, TRANSFERS, WAREHOUSES, itemById, qtyOf, warehouseById, type Transfer } from '@/data/stock';
import { date, num } from '@/lib/format';
import { cn } from '@/lib/cn';

const STEPS = ['Demandé', 'En transit', 'Reçu', 'Écart'];

/** Écran 84 — Transferts inter-entrepôts (module M, assistant 5). */
export default function StockTransfersPage() {
  const { scope } = useApp();
  const [whFilter, setWhFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [motive, setMotive] = useState('');
  const [lines, setLines] = useState<{ itemId: string; qty: number }[]>([{ itemId: '', qty: 1 }]);

  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  const items = useMemo(() => STOCK_ITEMS.filter((i) => scope === 'ALL' || i.country === scope), [scope]);
  const rows = TRANSFERS.filter((t) => scope === 'ALL' || t.country === scope)
    .filter((t) => !whFilter || t.fromId === whFilter || t.toId === whFilter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const crossCountry = fromId && toId && warehouseById(fromId)?.country !== warehouseById(toId)?.country;
  const fromWh = warehouseById(fromId);
  const fromItems = fromWh ? items.filter((i) => i.country === fromWh.country) : [];

  const valid = fromId && toId && fromId !== toId && motive.trim().length >= 5 && lines.every((l) => l.itemId && l.qty > 0);

  const stepIndex = (t: Transfer) => ({ demande: 0, en_transit: 1, recu: 2, ecart: 3 })[t.status];

  return (
    <>
      <PageHeader
        title="Transferts inter-entrepôts"
        subtitle="Demandé → en transit → reçu (ou écart). Transfert entre pays : validation de la direction requise."
        actions={<Button icon={<Plus size={16} />} onClick={() => setCreating((v) => !v)}>Nouveau transfert</Button>}
      />

      {crossCountry && (
        <Notice tone="warning" icon={<ShieldAlert size={18} />} title="Transfert entre pays" className="mb-4">
          Le départ et l'arrivée sont dans deux pays différents — la direction doit valider ce mouvement (isolation des données).
        </Notice>
      )}

      {creating && (
        <Card className="mb-6">
          <CardHeader title="Créer un transfert" subtitle="Le stock « en transit » n'est ni disponible au départ ni reçu à l'arrivée" />
          <CardBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Entrepôt de départ" required>
                <Select value={fromId} onChange={(e) => { setFromId(e.target.value); setLines([{ itemId: '', qty: 1 }]); }}>
                  <option value="">Choisir…</option>
                  {whs.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </Select>
              </Field>
              <Field label="Entrepôt d'arrivée" required>
                <Select value={toId} onChange={(e) => setToId(e.target.value)}>
                  <option value="">Choisir…</option>
                  {whs.filter((w) => w.id !== fromId).map((w) => <option key={w.id} value={w.id}>{w.name}{w.country !== fromWh?.country && fromWh ? ' (autre pays)' : ''}</option>)}
                </Select>
              </Field>
            </div>

            {fromId && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-ink-subtle">Articles & quantités (disponible au départ)</p>
                {lines.map((l, i) => {
                  const item = itemById(l.itemId);
                  const avail = item && fromId ? qtyOf(item, fromId).available : 0;
                  return (
                    <div key={i} className="flex flex-wrap items-end gap-3">
                      <Field label="Article" className="min-w-56 flex-1">
                        <Select value={l.itemId} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, itemId: e.target.value } : x))}>
                          <option value="">Choisir…</option>
                          {fromItems.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
                        </Select>
                      </Field>
                      <Field label={`Quantité (dispo. ${num(avail)})`} className="w-40">
                        <Input type="number" min={1} max={avail || undefined} value={l.qty || ''} onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, qty: Number(e.target.value) } : x))} />
                      </Field>
                      {lines.length > 1 && <Button variant="ghost" size="sm" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Retirer</Button>}
                    </div>
                  );
                })}
                <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => setLines([...lines, { itemId: '', qty: 1 }])}>Ajouter une ligne</Button>
              </div>
            )}

            <Field label="Motif" required hint="Obligatoire — entre au journal d'audit">
              <Textarea value={motive} onChange={(e) => setMotive(e.target.value)} placeholder="Ex. Réapprovisionnement agence Kara avant fêtes" />
            </Field>

            <div className="flex gap-2">
              <Button disabled={!valid} onClick={() => { setCreating(false); setFromId(''); setToId(''); setMotive(''); setLines([{ itemId: '', qty: 1 }]); }}>Créer le transfert</Button>
              <Button variant="ghost" onClick={() => setCreating(false)}>Annuler</Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card className="mb-4 p-4">
        <WarehouseFilter scope={scope} value={whFilter} onChange={setWhFilter} />
      </Card>

      <div className="space-y-3">
        {rows.map((t) => (
          <Card key={t.id}>
            <CardBody>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num font-semibold">{t.ref}</span>
                    <TransferBadge status={t.status} />
                    {warehouseById(t.fromId)?.country !== warehouseById(t.toId)?.country && <Badge tone="warning" icon={<ShieldAlert size={11} />}>Inter-pays · direction</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {warehouseById(t.fromId)?.name} → {warehouseById(t.toId)?.name}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-subtle">{t.motive} · demandé par {t.requestedBy} le {date(t.date)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {t.lines.map((l, i) => (
                  <span key={i} className="rounded-md bg-surface-muted px-2 py-1 num">{itemById(l.itemId)?.name} × {num(l.qty)}</span>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-1">
                {STEPS.map((s, i) => (
                  <div key={s} className="flex flex-1 items-center gap-1">
                    <span className={cn('h-1.5 flex-1 rounded-full', i <= stepIndex(t) ? (t.status === 'ecart' && i === 3 ? 'bg-danger' : 'bg-action') : 'bg-line')} />
                    <span className={cn('w-16 text-[10px]', i <= stepIndex(t) ? 'font-medium text-ink' : 'text-ink-subtle')}>{s}</span>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        ))}
        {rows.length === 0 && <Card><CardBody className="py-12 text-center text-sm text-ink-subtle">Aucun transfert</CardBody></Card>}
      </div>
    </>
  );
}
