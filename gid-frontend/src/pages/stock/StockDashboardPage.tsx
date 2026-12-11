import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, BellRing, CalendarClock, ClipboardCheck, Package, PackageCheck, PackageX, TimerOff, TriangleAlert, Warehouse } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader, Progress } from '@/components/ui';
import { QtyTriple, ReservationExpiryBadge, StockStateBadge, WarehouseFilter } from '@/components/stock';
import { useApp } from '@/context/AppContext';
import {
  STOCK_ITEMS, WAREHOUSES, activeReservations, dormantItems, dormantValue, daysOfCoverage, expiredReservations, itemById,
  expiringReservations, flowSeries, inventoriesInProgress, lotsExpiring, occupancy, overduePurchaseOrders,
  reapproSuggestions, reservationsPending, ruptures, safetyStockAlerts, stockValue, sousSeuil, topMovers,
  transfersInTransit, unitsIn, valueAtRetail, warehouseById,
} from '@/data/stock';
import { AXIS, CHART_COLORS, GRID, millions } from '@/lib/chart';
import { fcfa, num, pct } from '@/lib/format';
import { useState } from 'react';
import type { CountryCode } from '@/types/domain';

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
  const coverage = daysOfCoverage(scope);
  const dormantVal = dormantValue(scope);
  const expiredRes = expiredReservations(scope);
  const expiringRes = expiringReservations(scope, 7);
  const expiringLots = lotsExpiring(scope);
  const safety = safetyStockAlerts(scope);
  const pendingInv = inventoriesInProgress(scope);
  const overduePO = overduePurchaseOrders(scope);
  const flow = flowSeries(scope);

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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Valeur du stock (coût)" value={fcfa(value)} hint="Valorisation coût moyen pondéré" icon={<Warehouse size={16} />} />
        <Kpi label="Valeur au prix de vente" value={fcfa(retail)} hint={`${pct((value / retail) * 100, 0)} du potentiel de marge`} icon={<Package size={16} />} />
        <Kpi label="Ruptures" value={rupt.length} tone={rupt.length ? 'danger' : 'success'} hint="Disponible nul, physique restant" icon={<PackageX size={16} />} />
        <Kpi label="Sous le seuil" value={seuil.length} tone={seuil.length ? 'warning' : 'default'} hint={`${safety.length} sous stock de sécurité`} icon={<AlertTriangle size={16} />} />
        <Kpi label="Unités réservées" value={num(reservationsPending(scope))} hint={`${expiringRes.length} échéance(s) sous 7 j`} icon={<PackageCheck size={16} />} />
        <Kpi label="Transferts en transit" value={transit.length} tone={transit.length ? 'warning' : 'default'} hint="Entre entrepôts" icon={<ArrowLeftRight size={16} />} />
        <Kpi label="Couverture de stock" value={coverage === null ? '—' : `${coverage} j`} hint="Disponible ÷ sortie moy. 30 j" icon={<ClipboardCheck size={16} />} />
        <Kpi label="Valeur dormante" value={fcfa(dormantVal)} tone={dormantVal > 0 ? 'warning' : 'default'} hint={`${dormant.length} article(s) sans sortie > 90 j`} icon={<TriangleAlert size={16} />} />
      </div>

      {/* File « À traiter » — centre de commandement */}
      <Card className="mt-6">
        <CardHeader title={<span className="flex items-center gap-2"><BellRing size={16} className="text-action" />À traiter</span>}
          subtitle="Réservations, péremptions, transferts, inventaires et commandes en attente d'action" />
        <CardBody className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {expiredRes.map((r) => (
            <button key={r.id} onClick={() => navigate(`/stock/articles/${r.itemId}`)} className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger-soft/40 px-3 py-2.5 text-left hover:border-danger">
              <TimerOff size={16} className="mt-0.5 shrink-0 text-danger" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">{r.qty} × {itemName(r.itemId)} — réservation {r.contract} expirée</span>
              <span className="text-xs text-ink-muted">Libération automatique du disponible</span></span>
            </button>
          ))}
          {expiringRes.filter((r) => !expiredRes.includes(r)).map((r) => (
            <button key={r.id} onClick={() => navigate(`/stock/articles/${r.itemId}`)} className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/40 px-3 py-2.5 text-left hover:border-warning">
              <CalendarClock size={16} className="mt-0.5 shrink-0 text-warning-ink" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">{r.qty} × {itemName(r.itemId)} — {r.contract}</span>
              <span className="text-xs text-ink-muted">Expire dans {Math.max(0, Math.ceil((new Date(r.expiresAt).getTime() - Date.now()) / 86_400_000))} j</span></span>
            </button>
          ))}
          {expiringLots.slice(0, 2).map((l) => (
            <button key={l.id} onClick={() => navigate(`/stock/articles/${l.itemId}`)} className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/40 px-3 py-2.5 text-left hover:border-warning">
              <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warning-ink" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">Lot {l.code} — {itemName(l.itemId)}</span>
              <span className="text-xs text-ink-muted">Péremption {l.expiry} — sortie FEFO</span></span>
            </button>
          ))}
          {transit.map((t) => (
            <Link key={t.id} to="/stock/transferts" className="flex items-start gap-2.5 rounded-lg border border-info/30 bg-action-soft/40 px-3 py-2.5 hover:border-action">
              <ArrowLeftRight size={16} className="mt-0.5 shrink-0 text-action" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">{t.ref} en transit</span>
              <span className="text-xs text-ink-muted">{warehouseById(t.fromId)?.name} → {warehouseById(t.toId)?.name}</span></span>
            </Link>
          ))}
          {pendingInv.map((c) => (
            <Link key={c.id} to="/stock/inventaires" className="flex items-start gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 hover:border-action">
              <ClipboardCheck size={16} className="mt-0.5 shrink-0 text-ink-muted" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">Inventaire {c.ref} en cours</span>
              <span className="text-xs text-ink-muted">{warehouseById(c.warehouseId)?.name} · {c.type}</span></span>
            </Link>
          ))}
          {overduePO.map((p) => (
            <Link key={p.id} to="/stock/commandes" className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/40 px-3 py-2.5 hover:border-warning">
              <PackageX size={16} className="mt-0.5 shrink-0 text-warning-ink" />
              <span className="min-w-0"><span className="block text-sm font-medium text-ink">{p.ref} en retard — {p.supplier}</span>
              <span className="text-xs text-ink-muted">Attendue le {p.expectedAt}</span></span>
            </Link>
          ))}
          {expiredRes.length + expiringRes.filter((r) => !expiredRes.includes(r)).length + expiringLots.length + transit.length + pendingInv.length + overduePO.length === 0 && (
            <p className="col-span-full py-4 text-center text-sm text-ink-subtle">Rien à traiter — stock sous contrôle.</p>
          )}
        </CardBody>
      </Card>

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

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Flux de stock" subtitle="Entrées vs sorties — 6 dernières semaines" />
          <CardBody className="h-56">
            <ResponsiveContainer>
              <BarChart data={flow}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} />
                <YAxis {...AXIS} tickFormatter={millions} />
                <Tooltip formatter={(v: number) => num(v)} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="entrees" name="Entrées" fill={CHART_COLORS.validated} radius={[4, 4, 0, 0]} />
                <Bar dataKey="sorties" name="Sorties" fill={CHART_COLORS.received} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Réservations à échéance" subtitle="Libération automatique si non suivie de versement" action={<Button size="sm" variant="secondary" onClick={() => navigate('/stock/mouvements')}>Journal</Button>} />
          <CardBody className="space-y-2">
            {expiringReservations(scope, 30).slice(0, 6).map((r) => {
              const item = itemById(r.itemId)!;
              return (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.qty} × {item.name}</p>
                    <p className="text-xs text-ink-subtle num">{r.contract} · {r.client} · {warehouseById(r.warehouseId)?.name.split('—')[0].trim()}</p>
                  </div>
                  <ReservationExpiryBadge reservation={r} />
                </div>
              );
            })}
            {expiringReservations(scope, 30).length === 0 && <p className="py-6 text-center text-sm text-ink-subtle">Aucune échéance à venir</p>}
            <p className="pt-1 text-xs text-ink-subtle">{num(reservationsPending(scope))} unité(s) réservée(s) au total — {num(activeReservations(scope).length)} contrat(s) actif(s).</p>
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
          <CardHeader title="Articles dormants" subtitle={`Aucune sortie depuis plus de 90 jours — ${fcfa(dormantVal)} immobilisés`} />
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

function qtyForDisplay(item: (typeof STOCK_ITEMS)[number], scope: CountryCode | 'ALL') {
  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  return whs.reduce((a, w) => a + (item.levels[w.id]?.physical ?? 0), 0);
}

function itemName(id: string) { return itemById(id)?.name ?? id; }
