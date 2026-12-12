import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, TimerOff } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, Notice, PageHeader, Stat } from '@/components/ui';
import { AttachmentTag, ConditionBadge, MovementBadge, QtyTriple, ReservationExpiryBadge, SerialBadge, SignedQty, WarehouseFilter } from '@/components/stock';
import {
  LOTS, LOCATIONS, STOCK_ITEMS, WAREHOUSES, itemById, lotsExpiring, movementsOf, qtyForScope, qtyOf,
  reservationsOf, serialsOf, warehouseById,
} from '@/data/stock';
import { dateTime, fcfa, num } from '@/lib/format';
import { useState } from 'react';

/** Écran 81 — Fiche article stock (module M, assistant 5). */
export default function StockItemDetailPage() {
  const { id } = useParams();
  const [whId, setWhId] = useState('');
  const item = itemById(id ?? '') ?? STOCK_ITEMS[0];

  const whs = useMemo(() => WAREHOUSES.filter((w) => w.country === item.country && (!whId || w.id === whId)), [item.country, whId]);
  const lots = useMemo(() => LOTS.filter((l) => l.itemId === item.id)
    .sort((a, b) => a.expiry.localeCompare(b.expiry)), [item.id]); // FEFO : premier expiré d'abord
  const serials = useMemo(() => serialsOf(item.id).filter((s) => !whId || s.warehouseId === whId), [item.id, whId]);
  const movements = useMemo(() => movementsOf(item.id).filter((m) => !whId || m.warehouseId === whId).slice(0, 20), [item.id, whId]);
  const reservations = useMemo(() => reservationsOf(item.id).filter((r) => !whId || r.warehouseId === whId), [item.id, whId]);
  const expiringLots = useMemo(() => lotsExpiring(item.country, 60).filter((l) => l.itemId === item.id), [item.id, item.country]);

  const total = qtyForScope(item, item.country);
  const locations = LOCATIONS.filter((l) => whs.some((w) => w.id === l.warehouseId));
  const value = total.physical * item.costPrice;

  return (
    <>
      <PageHeader
        title={item.name}
        subtitle={<span className="num">{item.sku} · code-barres {item.barcode} · {item.category}</span>}
        breadcrumb={['Stock', 'Articles', item.name]}
        actions={<WarehouseFilter scope={item.country} value={whId} onChange={setWhId} includeAll={false} />}
      />

      {expiringLots.length > 0 && (
        <Notice tone="warning" className="mt-4" icon={<TimerOff size={16} />} title="Péremption proche — sortie FEFO obligatoire">
          {expiringLots.map((l) => `Lot ${l.code} expire le ${l.expiry}`).join(' · ')}. Vendez en priorité les lots les plus anciens.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Disponible" value={num(total.available)} tone={total.available <= 0 ? 'danger' : total.available <= item.threshold ? 'warning' : 'success'} hint={`seuil : ${item.threshold}`} />
        <Kpi label="Physique" value={num(total.physical)} />
        <Kpi label="Réservé" value={num(total.reserved)} hint="Échéanciers en cours" />
        <Kpi label="Valeur (coût)" value={fcfa(value)} hint={`Prix vente ${fcfa(item.salePrice)} / ${item.unit}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Quantités par entrepôt" subtitle="Physique · réservé · disponible = physique − réservé" />
          <CardBody className="p-0">
            <DataTable
              rows={whs}
              rowKey={(w) => w.id}
              columns={[
                { key: 'w', header: 'Entrepôt', render: (w) => <div><p className="font-medium">{w.name}</p><p className="text-xs text-ink-subtle">{w.kind === 'central' ? 'Central' : w.kind === 'agence' ? `Agence ${w.agency}` : 'Véhicule'}</p></div> },
                { key: 'q', header: 'Quantités', render: (w) => <QtyTriple item={item} scope={item.country} warehouseId={w.id} /> },
                { key: 'l', header: 'Emplacements', render: (w) => {
                  const ls = LOCATIONS.filter((l) => l.warehouseId === w.id);
                  return ls.length ? <span className="text-xs num text-ink-muted">{ls.map((l) => l.code).join(', ')}</span> : <span className="text-xs text-ink-subtle">—</span>;
                } },
                { key: 'sf', header: 'Stock sécurité', align: 'right', render: (w) => {
                  const s = item.levels[w.id]?.safety;
                  if (!s) return <span className="text-xs text-ink-subtle">—</span>;
                  const avail = qtyOf(item, w.id).available;
                  return <span className={`num text-xs font-medium ${avail <= s ? 'text-warning-ink' : 'text-ink-muted'}`}>{num(s)}{avail <= s ? ' ⚠' : ''}</span>;
                } },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Caractéristiques" />
          <CardBody className="space-y-2">
            <Stat label="Unité" value={item.unit} />
            <Stat label="Prix d'achat" value={fcfa(item.costPrice)} />
            <Stat label="Prix de vente" value={fcfa(item.salePrice)} />
            <Stat label="Seuil d'alerte" value={num(item.threshold)} />
            <div className="flex flex-wrap gap-1.5 pt-2">
              {item.hasSerial && <Badge tone="info">Numéros de série / IMEI</Badge>}
              {item.hasLots && <Badge tone="info">Lots & dates</Badge>}
              {item.trackExpiry && <Badge tone="warning">Péritable — FEFO</Badge>}
            </div>
          </CardBody>
        </Card>
      </div>

      {reservations.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Réservations" subtitle="Contrats échéanciers — libération automatique à expiration" />
          <CardBody className="p-0">
            <DataTable
              rows={reservations}
              rowKey={(r) => r.id}
              columns={[
                { key: 'c', header: 'Contrat', render: (r) => <span className="num font-medium">{r.contract}</span> },
                { key: 'cl', header: 'Client', render: (r) => <span className="text-sm">{r.client}</span> },
                { key: 'q', header: 'Qté', align: 'right', render: (r) => <span className="num font-semibold">{num(r.qty)}</span> },
                { key: 'w', header: 'Entrepôt', render: (r) => <span className="text-xs text-ink-muted">{warehouseById(r.warehouseId)?.name}</span> },
                { key: 'e', header: 'Expiration', render: (r) => <span className="num text-xs">{dateTime(r.expiresAt)}</span> },
                { key: 's', header: 'État', render: (r) => <ReservationExpiryBadge reservation={r} /> },
              ]}
            />
          </CardBody>
        </Card>
      )}

      {item.hasSerial && (
        <Card className="mt-6">
          <CardHeader title="Numéros de série / IMEI" subtitle={`${serials.length} unité(s) suivie(s)`} />
          <CardBody className="p-0">
            <DataTable
              rows={serials.slice(0, 30)}
              rowKey={(s) => s.id}
              empty="Aucun numéro de série pour cet article"
              columns={[
                { key: 'v', header: 'Numéro', render: (s) => <span className="num font-medium">{s.value}</span> },
                { key: 'w', header: 'Entrepôt', render: (s) => <span className="text-xs">{warehouseById(s.warehouseId)?.name}</span> },
                { key: 's', header: 'Statut', render: (s) => <SerialBadge status={s.status} /> },
                { key: 'c', header: 'Client', render: (s) => <span className="text-xs text-ink-muted">{s.clientName ?? '—'}</span> },
              ]}
            />
          </CardBody>
        </Card>
      )}

      {item.hasLots && lots.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Lots & péremption" subtitle="Sortie FEFO — premier expiré, premier sorti" />
          <CardBody className="p-0">
            <DataTable
              rows={lots}
              rowKey={(l) => l.id}
              columns={[
                { key: 'c', header: 'Lot', render: (l) => <span className="num font-medium">{l.code}</span> },
                { key: 'e', header: 'Expiration', render: (l) => <span className="num">{dateTime(l.expiry + 'T00:00:00').split('·')[0]}</span> },
                { key: 'f', header: 'Urgence', render: (l) => {
                  const days = Math.ceil((new Date(l.expiry).getTime() - Date.now()) / 86_400_000);
                  return days < 90 ? <Badge tone={days < 30 ? 'danger' : 'warning'}>FEFO · {days} j</Badge> : <Badge tone="success">OK</Badge>;
                } },
                { key: 'q', header: 'Quantités par entrepôt', render: (l) => <span className="text-xs num text-ink-muted">{Object.entries(l.qty).filter(([, n]) => n > 0).map(([w, n]) => `${warehouseById(w)?.name.split('—')[0].trim()} : ${num(n)}`).join(' · ') || '—'}</span> },
              ]}
            />
          </CardBody>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Historique des mouvements" subtitle="Réceptions, réservations, livraisons, ajustements…" />
        <CardBody className="p-0">
          <DataTable
            rows={movements}
            rowKey={(m) => m.id}
            empty="Aucun mouvement enregistré"
            columns={[
              { key: 'd', header: 'Date', render: (m) => <span className="num text-xs">{dateTime(m.date)}</span> },
              { key: 'k', header: 'Type', render: (m) => <MovementBadge kind={m.kind} /> },
              { key: 'w', header: 'Entrepôt', render: (m) => <span className="text-xs">{warehouseById(m.warehouseId)?.name}</span> },
              { key: 'q', header: 'Qté', align: 'right', render: (m) => <SignedQty qty={m.qty} /> },
              { key: 'u', header: 'Par', render: (m) => <span className="text-xs">{m.user}</span> },
              { key: 'm', header: 'Motif', render: (m) => (
                <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                  {m.motive ?? '—'}
                  {m.condition && <ConditionBadge condition={m.condition} />}
                  {m.attachment && <AttachmentTag name={m.attachment} />}
                </span>
              ) },
            ]}
          />
        </CardBody>
      </Card>

      {locations.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Emplacements" />
          <CardBody>
            <div className="flex flex-wrap gap-2">
              {locations.map((l) => (
                <span key={l.id} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs">
                  <MapPin size={12} className="text-ink-subtle" /><b className="num">{l.code}</b>
                  <span className="text-ink-subtle">{warehouseById(l.warehouseId)?.name}</span>
                </span>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </>
  );
}
