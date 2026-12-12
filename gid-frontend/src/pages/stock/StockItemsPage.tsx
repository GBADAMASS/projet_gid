import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, PackageSearch, ScanLine } from 'lucide-react';
import { Badge, Button, Card, PageHeader, Segmented } from '@/components/ui';
import { QtyTriple, StockStateBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import { STOCK_ITEMS, WAREHOUSES, qtyForScope, qtyOf, warehouseById } from '@/data/stock';
import { downloadCsv } from '@/lib/export';
import { fcfa, num } from '@/lib/format';

type StateFilter = 'tous' | 'rupture' | 'seuil' | 'ok';

/** Écran 80 — Articles en stock (module M, assistant 5). */
export default function StockItemsPage() {
  const { scope } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [whId, setWhId] = useState(searchParams.get('wh') ?? '');
  const [state, setState] = useState<StateFilter>('tous');
  const [view, setView] = useState<'liste' | 'matrice'>('liste');

  const categories = useMemo(() => [...new Set(STOCK_ITEMS.filter((i) => scope === 'ALL' || i.country === scope).map((i) => i.category))], [scope]);

  const whCountry = whId ? warehouseById(whId)?.country : undefined;
  const rows = useMemo(() => STOCK_ITEMS
    .filter((i) => (whCountry ?? scope) === 'ALL' || i.country === (whCountry ?? scope))
    .filter((i) => !cat || i.category === cat)
    .filter((i) => {
      const qty = whId ? qtyForScope(i, scope, whId) : qtyForScope(i, scope);
      if (state === 'rupture') return qty.available <= 0;
      if (state === 'seuil') return qty.available > 0 && qty.available <= i.threshold;
      if (state === 'ok') return qty.available > i.threshold;
      return true;
    })
    .filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.sku.toLowerCase().includes(q.toLowerCase()) || i.barcode.includes(q)),
  [scope, whCountry, cat, whId, state, q]);

  const exportCsv = () => downloadCsv(
    `stock-${scope}-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Référence', 'Code-barres', 'Article', 'Catégorie', 'Entrepôt', 'Physique', 'Réservé', 'Disponible', 'Seuil', 'Prix achat', 'Prix vente', 'Valeur stock'],
    rows.map((i) => {
      const qty = whId ? qtyForScope(i, scope, whId) : qtyForScope(i, scope);
      return [i.sku, i.barcode, i.name, i.category, whId || 'Tous', qty.physical, qty.reserved, qty.available, i.threshold, i.costPrice, i.salePrice, qty.physical * i.costPrice];
    }),
  );

  return (
    <>
      <PageHeader
        title="Articles en stock"
        subtitle={`${rows.length} article(s) — ${scope === 'ALL' ? '3 pays' : scope}`}
        actions={<Button variant="secondary" icon={<Download size={16} />} onClick={exportCsv}>Exporter CSV</Button>}
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <ScanLine size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input className="input pl-9" placeholder="Nom, référence — ou scannez le code-barres…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input h-10 w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Toutes catégories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <WarehouseFilter scope={scope} value={whId} onChange={setWhId} />
          <Segmented value={view} onChange={setView} options={[{ value: 'liste', label: 'Liste' }, { value: 'matrice', label: 'Matrice' }]} />
          <Segmented
            value={state}
            onChange={setState}
            options={[
              { value: 'tous', label: 'Tous' },
              { value: 'rupture', label: 'Rupture' },
              { value: 'seuil', label: 'Sous seuil' },
              { value: 'ok', label: 'OK' },
            ]}
          />
        </div>
      </Card>

      {view === 'matrice' ? (
        <Card>
          <p className="border-b border-line px-4 py-3 text-xs text-ink-subtle">Disponible par entrepôt — <span className="text-danger-ink">rouge</span> rupture · <span className="text-warning-ink">ambre</span> sous seuil · cliquer une ligne pour la fiche article</p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="border-b border-line bg-surface">
                <tr>
                  <th className="th text-left">Article</th>
                  {WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope).map((w) => (
                    <th key={w.id} className="th text-right"><span className="inline-block max-w-28 truncate align-bottom">{w.name.replace('Entrepôt central — ', 'Central ').replace('Dépôt ', '')}</span></th>
                  ))}
                  <th className="th text-right">Total dispo.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((i) => {
                  const total = qtyForScope(i, scope).available;
                  return (
                    <tr key={i.id} className="cursor-pointer hover:bg-surface" onClick={() => navigate(`/stock/articles/${i.id}`)}>
                      <td className="td"><p className="font-medium text-ink">{i.name}</p><p className="text-xs text-ink-subtle num">{i.sku}</p></td>
                      {WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope).map((w) => {
                        if (w.country !== i.country) return <td key={w.id} className="td text-right text-ink-subtle/40">·</td>;
                        const q = qtyOf(i, w.id);
                        return (
                          <td key={w.id} className="td text-right num">
                            <span className={q.available <= 0 ? 'font-semibold text-danger-ink' : q.available <= i.threshold ? 'font-medium text-warning-ink' : 'text-ink'}>{num(q.available)}</span>
                            <span className="block text-[10px] text-ink-subtle">P{q.physical}/R{q.reserved}</span>
                          </td>
                        );
                      })}
                      <td className="td text-right"><span className={`num font-semibold ${total <= 0 ? 'text-danger-ink' : total <= i.threshold ? 'text-warning-ink' : 'text-ink'}`}>{num(total)}</span></td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-ink-subtle">
                    <PackageSearch className="mx-auto mb-2 text-ink-subtle" size={28} />Aucun article ne correspond aux filtres
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="border-b border-line bg-surface">
              <tr>
                <th className="th text-left">Article</th>
                <th className="th text-left">Catégorie</th>
                <th className="th text-right">Prix vente</th>
                <th className="th text-left">Quantités</th>
                <th className="th text-right">Valeur (coût)</th>
                <th className="th text-left">État</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((i) => {
                const qty = whId ? qtyForScope(i, scope, whId) : qtyForScope(i, scope);
                return (
                  <tr key={i.id} className="cursor-pointer hover:bg-surface" onClick={() => navigate(`/stock/articles/${i.id}`)}>
                    <td className="td">
                      <p className="font-medium text-ink">{i.name}</p>
                      <p className="text-xs text-ink-subtle num">{i.sku} · {i.barcode}{i.hasSerial && ' · n° série'}{i.hasLots && ' · lots'}</p>
                    </td>
                    <td className="td"><Badge tone="neutral">{i.category}</Badge></td>
                    <td className="td text-right"><span className="num">{fcfa(i.salePrice)}</span></td>
                    <td className="td"><QtyTriple item={i} scope={scope} warehouseId={whId || undefined} /></td>
                    <td className="td text-right"><span className="num">{fcfa(qty.physical * i.costPrice)}</span></td>
                    <td className="td"><StockStateBadge item={i} scope={scope} warehouseId={whId || undefined} /></td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-ink-subtle">
                  <PackageSearch className="mx-auto mb-2 text-ink-subtle" size={28} />Aucun article ne correspond aux filtres
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      )}
    </>
  );
}
