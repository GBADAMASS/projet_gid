import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Package, PackageCheck, PackageX, Warehouse } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress } from '@/components/ui';
import { QtyTriple, StockStateBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import {
  STOCK_ITEMS, WAREHOUSES, dormantItems, occupancy, reapproSuggestions, reservationsPending,
  ruptures, stockValue, sousSeuil, topMovers, transfersInTransit, unitsIn, valueAtRetail, warehouseById,
} from '@/data/stock';
import { AXIS, CHART_COLORS, GRID, millions } from '@/lib/chart';
import { fcfa, num, pct } from '@/lib/format';
import { useState } from 'react';

/** Écran 79 — Tableau de bord stock (module M, assistant 5). */
export default function StockDashboardPage() {
  const { scope } = useApp();
  const navigate = useNavigate();
  const [whId, setWhId] = useState('');
  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  const rupt = ruptures(scope);
  const seuil = sousSeuil(scope);
  const transit = transfersInTransit(scope);
  const dormant = dormantItems(scope);
  const top = topMovers(scope);
  const reappro = reapproSuggestions(scope);
  const value = stockValue(scope, whId || undefined);
  const retail = valueAtRetail(scope, whId || undefined);

  const perWarehouse = whs.map((w) => ({
    name: w.name.replace('Entrepôt central — ', 'Central ').replace('Dépôt ', ''),
    valeur: stockValue(w.country, w.id),
    unités: unitsIn(w.id),
  }));

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle="Pilotage multi-entrepôts — valeur, ruptures, réservations et réapprovisionnement"
        actions={<WarehouseFilter scope={scope} value={whId} onChange={setWhId} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Valeur du stock (coût)" value={fcfa(value)} hint="Valorisation coût moyen pondéré" icon={<Warehouse size={16} />} />
        <Kpi label="Valeur au prix de vente" value={fcfa(retail)} hint={`${pct((value / retail) * 100, 0)} du potentiel de marge`} icon={<Package size={16} />} />
        <Kpi label="Ruptures" value={rupt.length} tone={rupt.length ? 'danger' : 'success'} hint="Disponible nul, physique restant" icon={<PackageX size={16} />} />
        <Kpi label="Sous le seuil" value={seuil.length} tone={seuil.length ? 'warning' : 'default'} hint="Réapprovisionnement conseillé" icon={<AlertTriangle size={16} />} />
        <Kpi label="Unités réservées" value={num(reservationsPending(scope))} hint="Échéanciers en cours" icon={<PackageCheck size={16} />} />
        <Kpi label="Transferts en transit" value={transit.length} tone={transit.length ? 'warning' : 'default'} hint="Entre entrepôts" icon={<ArrowLeftRight size={16} />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Valeur du stock par entrepôt" subtitle="Coût d'achat, FCFA" />
          <CardBody className="h-64">
            <ResponsiveContainer>
              <BarChart data={perWarehouse} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid {...GRID} />
                <XAxis type="number" {...AXIS} tickFormatter={millions} />
                <YAxis type="category" dataKey="name" {...AXIS} width={130} />
                <Tooltip formatter={(v: number) => fcfa(v)} />
                <Bar dataKey="valeur" name="Valeur" fill={CHART_COLORS.received} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Occupation des entrepôts" subtitle="Unités / capacité" />
          <CardBody className="space-y-3">
            {whs.filter((w) => !w.isMobile).map((w) => (
              <div key={w.id}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-ink">{w.name.replace('Entrepôt central — ', 'Central ').replace('Dépôt ', '')}</span>
                  <span className="num text-ink-subtle">{num(unitsIn(w.id))} / {num(w.capacity ?? 0)} · {pct(occupancy(w))}</span>
                </div>
                <Progress value={occupancy(w)} tone={occupancy(w) > 90 ? 'danger' : occupancy(w) > 70 ? 'warning' : 'action'} size="sm" />
              </div>
            ))}
            <Link to="/stock/entrepots" className="mt-2 inline-block text-xs font-medium text-action hover:underline">Gérer les entrepôts →</Link>
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top articles demandés" subtitle="Sorties des 30 derniers jours" />
          <CardBody className="space-y-3">
            {top.map(({ item, qty }, i) => (
              <div key={item.id} className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand num">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-ink-subtle">{item.category} · {item.unit}</p>
                </div>
                <span className="num text-sm font-semibold">−{num(qty)}</span>
              </div>
            ))}
            {top.length === 0 && <p className="py-6 text-center text-sm text-ink-subtle">Pas de sortie récente</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Réapprovisionnement conseillé" subtitle="Disponible sous le seuil d'alerte" action={<Button size="sm" variant="secondary" onClick={() => navigate('/stock/commandes')}>Bons de commande</Button>} />
          <CardBody className="p-0">
            <DataTable
              rows={reappro}
              rowKey={(r) => `${r.item.id}-${r.warehouseId}`}
              empty="Aucun article sous le seuil"
              columns={[
                { key: 'a', header: 'Article', render: (r) => <div><p className="font-medium">{r.item.name}</p><p className="text-xs text-ink-subtle">{warehouseById(r.warehouseId)?.name}</p></div> },
                { key: 'c', header: 'Disponible', align: 'right', render: (r) => <span className="num text-warning-ink">{num(r.current)}</span> },
                { key: 's', header: 'Suggéré', align: 'right', render: (r) => <span className="num font-semibold">+{num(r.suggested)}</span> },
                { key: 't', header: 'Source', render: (r) => <Badge tone={r.source === 'transfert' ? 'info' : 'neutral'}>{r.source === 'transfert' ? 'Transfert central' : 'Commande fournisseur'}</Badge> },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Alertes de stock" subtitle={`${rupt.length} rupture(s) · ${seuil.length} sous seuil`} />
          <CardBody className="p-0">
            <DataTable
              rows={rupt.concat(seuil).slice(0, 8)}
              rowKey={(a) => `${a.item.id}-${a.warehouseId}`}
              columns={[
                { key: 'n', header: 'Article', render: (a) => <span className="font-medium">{a.item.name}</span> },
                { key: 'w', header: 'Entrepôt', render: (a) => <span className="text-xs text-ink-muted">{warehouseById(a.warehouseId)?.name}</span> },
                { key: 'q', header: 'Qtés', render: (a) => <QtyTriple item={a.item} scope={scope} warehouseId={a.warehouseId} compact /> },
                { key: 's', header: 'État', render: (a) => <StockStateBadge item={a.item} scope={scope} warehouseId={a.warehouseId} /> },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Articles dormants" subtitle="Aucune sortie depuis plus de 90 jours" />
          <CardBody className="space-y-2">
            {dormant.map((i) => (
              <div key={i.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{i.name}</p>
                  <p className="text-xs text-ink-subtle">{num(qtyForDisplay(i, scope))} unité(s) en stock</p>
                </div>
                <Badge tone="warning">Dormant</Badge>
              </div>
            ))}
            {dormant.length === 0 && <p className="py-6 text-center text-sm text-ink-subtle">Aucun article dormant</p>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function qtyForDisplay(item: (typeof STOCK_ITEMS)[number], scope: 'TG' | 'NE' | 'ML' | 'ALL') {
  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  return whs.reduce((a, w) => a + (item.levels[w.id]?.physical ?? 0), 0);
}
