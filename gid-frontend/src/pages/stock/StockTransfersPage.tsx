import { useMemo, useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader, Select, Textarea } from '@/components/ui';
import { TransferBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { STOCK_ITEMS, TRANSFERS, WAREHOUSES, itemById, qtyOf, serialsOf, warehouseById, type Transfer } from '@/data/stock';
import { date, num } from '@/lib/format';
import { cn } from '@/lib/cn';

const STEPS = ['Demandé', 'En transit', 'Reçu', 'Écart'];

/** Écran 84 — Transferts inter-entrepôts (module M, assistant 5). */
export default function StockTransfersPage() {
  const { scope } = useApp();
  const [whFilter, setWhFilter] = useState('');
  const [created, setCreated] = useState<Transfer[]>([]);
  const [creating, setCreating] = useState(false);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [motive, setMotive] = useState('');
  const [lines, setLines] = useState<{ itemId: string; qty: number; serials: string }[]>([{ itemId: '', qty: 1, serials: '' }]);

  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  const items = useMemo(() => STOCK_ITEMS.filter((i) => scope === 'ALL' || i.country === scope), [scope]);
  const rows = [...created, ...TRANSFERS].filter((t) => scope === 'ALL' || t.country === scope)
    .filter((t) => !whFilter || t.fromId === whFilter || t.toId === whFilter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const crossCountry = fromId && toId && warehouseById(fromId)?.country !== warehouseById(toId)?.country;
  const fromWh = warehouseById(fromId);
  const fromItems = fromWh ? items.filter((i) => i.country === fromWh.country) : [];

  const valid = fromId && toId && fromId !== toId && !crossCountry && motive.trim().length >= 5
    && lines.every((l) => l.itemId && l.qty > 0
      && (!itemById(l.itemId)?.hasSerial || l.serials.split(',').map((s) => s.trim()).filter(Boolean).length === l.qty));

  const stepIndex = (t: Transfer) => ({ demande: 0, en_transit: 1, recu: 2, ecart: 3 })[t.status];

  return (
    <>
      <PageHeader
        title="Transferts inter-entrepôts"
        subtitle="Demandé → en transit → reçu (ou écart). Transfert entre pays : validation de la direction requise."
        actions={<Button icon={<Plus size={16} />} onClick={() => setCreating((v) => !v)}>Nouveau transfert</Button>}
      />

      {crossCountry && (
        <Notice tone="danger" icon={<ShieldAlert size={18} />} title="Transfert entre pays bloqué" className="mb-4">
          Le départ et l'arrivée sont dans deux pays différents : ce mouvement exige une <b>validation de la direction</b> (isolation des données, section A). Choisissez deux entrepôts du même pays ou soumettez la demande à la direction.
        </Notice>
      )}

      {creating && (
        <Card className="mb-6">
          <CardHeader title="Créer un transfert" subtitle="Le stock « en transit » n'est ni disponible au départ ni reçu à l'arrivée" />
          <CardBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Entrepôt de départ" required>
                <Select value={fromId} onChange={(e) => { setFromId(e.target.value); setLines([{ itemId: '', qty: 1, serials: '' }]); }}>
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
                      {item?.hasSerial && (
                        <Field label="Numéros de série" className="min-w-52 flex-1" hint={`${l.serials.split(',').filter((s) => s.trim()).length}/${l.qty} saisi(s)`}>
                          <Input
                            list={`sn-list-${l.itemId}`}
                            value={l.serials}
                            onChange={(e) => setLines(lines.map((x, j) => j === i ? { ...x, serials: e.target.value } : x))}
                            placeholder="SN…, séparés par des virgules"
                          />
                          <datalist id={`sn-list-${l.itemId}`}>
                            {serialsOf(l.itemId).filter((s) => s.warehouseId === fromId && s.status !== 'vendu').map((s) => <option key={s.id} value={s.value} />)}
                          </datalist>
                        </Field>
                      )}
                      {lines.length > 1 && <Button variant="ghost" size="sm" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Retirer</Button>}
                    </div>
                  );
                })}
                <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => setLines([...lines, { itemId: '', qty: 1, serials: '' }])}>Ajouter une ligne</Button>
              </div>
            )}

            <Field label="Motif" required hint="Obligatoire — entre au journal d'audit">
              <Textarea value={motive} onChange={(e) => setMotive(e.target.value)} placeholder="Ex. Réapprovisionnement agence Kara avant fêtes" />
            </Field>

            <div className="flex gap-2">
              <Button
                disabled={!valid}
                title={crossCountry ? 'Validation de la direction requise pour un transfert inter-pays' : undefined}
                onClick={() => {
                  const wh = warehouseById(fromId)!;
                  setCreated((prev) => [{
                    id: `tr-new-${prev.length + 1}`, ref: `TRF-2026-${String(100 + prev.length + 1)}`,
                    country: wh.country, fromId, toId, status: 'demande',
                    requestedBy: 'Magasinier', date: new Date().toISOString().slice(0, 10), motive: motive.trim(),
                    lines: lines.map((l) => ({
                      itemId: l.itemId, qty: l.qty,
                      serials: l.serials.split(',').map((s) => s.trim()).filter(Boolean),
                    })),
                  }, ...prev]);
                  setCreating(false); setFromId(''); setToId(''); setMotive(''); setLines([{ itemId: '', qty: 1, serials: '' }]);
                }}
              >Créer le transfert</Button>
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
                  <span key={i} className="rounded-md bg-surface-muted px-2 py-1 num">
                    {itemById(l.itemId)?.name} × {num(l.qty)}
                    {l.serials && l.serials.length > 0 && <span className="ml-1 text-ink-subtle">· SN {l.serials.join(', ')}</span>}
                  </span>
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
