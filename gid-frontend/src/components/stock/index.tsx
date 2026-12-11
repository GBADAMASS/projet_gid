import type { ReactNode } from 'react';
import { AlertTriangle, Archive, ArrowLeftRight, Ban, CalendarClock, CheckCircle2, ClipboardList, PackageCheck, PackageMinus, PackageOpen, PackagePlus, PackageSearch, PackageX, Paperclip, PenLine, Send, TimerOff, Truck, Undo2, Warehouse as WarehouseIcon } from 'lucide-react';
import { Badge, type Tone } from '@/components/ui';
import type { CountryCode } from '@/types/domain';
import {
  MOVEMENT_LABEL, PO_STATUS_LABEL, RETURN_CONDITION_LABEL, SERIAL_STATUS_LABEL, TRANSFER_STATUS_LABEL, WAREHOUSES,
  daysLeft, isExpired, qtyForScope, qtyOf,
  type MovementKind, type PoStatus, type Qty, type ReturnCondition, type SerialStatus, type StockItem,
  type StockReservation, type TransferStatus,
} from '@/data/stock';
import { cn } from '@/lib/cn';
import { num } from '@/lib/format';

/** Triple quantité — la règle d'or du module : Disponible = Physique − Réservé. */
export function QtyTriple({ item, scope, warehouseId, compact }: {
  item: StockItem; scope: CountryCode | 'ALL'; warehouseId?: string; compact?: boolean;
}) {
  const q = warehouseId ? qtyOf(item, warehouseId) : qtyForScope(item, scope, warehouseId);
  if (compact) {
    return (
      <span className="num text-sm">
        <span className="font-medium">{num(q.available)}</span>
        <span className="text-ink-subtle"> / {num(q.physical)}</span>
      </span>
    );
  }
  return (
    <div className="flex items-center gap-3 text-xs num">
      <span title="Physique"><span className="text-ink-subtle">Phys. </span><b>{num(q.physical)}</b></span>
      <span title="Réservé"><span className="text-ink-subtle">Rés. </span><b className="text-warning-ink">{num(q.reserved)}</b></span>
      <span title="Disponible = Physique − Réservé" className={cn('rounded-md px-1.5 py-0.5 font-semibold', q.available <= 0 ? 'bg-danger-soft text-danger-ink' : q.available <= item.threshold ? 'bg-warning-soft text-warning-ink' : 'bg-success-soft text-success-ink')}>
        Dispo. {num(q.available)}
      </span>
    </div>
  );
}

/** État de stock d'un article : rupture / sous seuil / OK. */
export function StockStateBadge({ item, scope, warehouseId }: { item: StockItem; scope: CountryCode | 'ALL'; warehouseId?: string }) {
  const q = warehouseId ? qtyOf(item, warehouseId) : qtyForScope(item, scope, warehouseId);
  if (q.available <= 0) return <Badge tone="danger" icon={<PackageX size={12} />}>Rupture</Badge>;
  if (q.available <= item.threshold) return <Badge tone="warning" icon={<PackageSearch size={12} />}>Sous seuil</Badge>;
  return <Badge tone="success" icon={<PackageCheck size={12} />}>Disponible</Badge>;
}

const MOVEMENT_TONE: Record<MovementKind, Tone> = {
  reception: 'success', reservation: 'info', liberation: 'neutral', livraison: 'neutral',
  transfert: 'info', retour: 'warning', ajustement: 'warning', perte: 'danger',
};
const MOVEMENT_ICON: Record<MovementKind, ReactNode> = {
  reception: <PackagePlus size={12} />, reservation: <PackageSearch size={12} />,
  liberation: <TimerOff size={12} />, livraison: <PackageMinus size={12} />,
  transfert: <ArrowLeftRight size={12} />, retour: <Undo2 size={12} />,
  ajustement: <ClipboardList size={12} />, perte: <Ban size={12} />,
};

export function MovementBadge({ kind }: { kind: MovementKind }) {
  return <Badge tone={MOVEMENT_TONE[kind]} icon={MOVEMENT_ICON[kind]}>{MOVEMENT_LABEL[kind]}</Badge>;
}

/** État contrôlé d'un retour client (M2) : revendable / SAV / rebut. */
export function ConditionBadge({ condition }: { condition: ReturnCondition }) {
  const tone: Record<ReturnCondition, Tone> = { revendable: 'success', sav: 'warning', rebut: 'danger' };
  return <Badge tone={tone[condition]}>{RETURN_CONDITION_LABEL[condition]}</Badge>;
}

/** Pièce jointe d'un mouvement (photo, PDF de justificatif). */
export function AttachmentTag({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-subtle" title={name}>
      <Paperclip size={12} />{name}
    </span>
  );
}

/** Échéance d'une réservation : compte à rebours ou « expirée — libération auto » (critère §11). */
export function ReservationExpiryBadge({ reservation }: { reservation: StockReservation }) {
  if (reservation.status !== 'active') {
    return <Badge tone={reservation.status === 'consumed' ? 'info' : 'neutral'}>{reservation.status === 'consumed' ? 'Consommée' : 'Libérée'}</Badge>;
  }
  if (isExpired(reservation)) return <Badge tone="danger" icon={<TimerOff size={12} />}>Expirée — libération auto</Badge>;
  const d = daysLeft(reservation);
  return d <= 3
    ? <Badge tone="danger" icon={<CalendarClock size={12} />}>Expire dans {d} j</Badge>
    : <Badge tone="warning" icon={<CalendarClock size={12} />}>Expire dans {d} j</Badge>;
}

const TRANSFER_META: Record<TransferStatus, { tone: Tone; label: string; icon: ReactNode }> = {
  demande: { tone: 'warning', label: TRANSFER_STATUS_LABEL.demande, icon: <PenLine size={12} /> },
  en_transit: { tone: 'info', label: TRANSFER_STATUS_LABEL.en_transit, icon: <Truck size={12} /> },
  recu: { tone: 'success', label: TRANSFER_STATUS_LABEL.recu, icon: <CheckCircle2 size={12} /> },
  ecart: { tone: 'danger', label: TRANSFER_STATUS_LABEL.ecart, icon: <AlertTriangle size={12} /> },
};
export function TransferBadge({ status }: { status: TransferStatus }) {
  const m = TRANSFER_META[status];
  return <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>;
}

const PO_META: Record<PoStatus, { tone: Tone; label: string; icon: ReactNode }> = {
  brouillon: { tone: 'neutral', label: PO_STATUS_LABEL.brouillon, icon: <PenLine size={12} /> },
  envoye: { tone: 'info', label: PO_STATUS_LABEL.envoye, icon: <Send size={12} /> },
  recu_partiel: { tone: 'warning', label: PO_STATUS_LABEL.recu_partiel, icon: <PackageOpen size={12} /> },
  recu: { tone: 'success', label: PO_STATUS_LABEL.recu, icon: <PackageCheck size={12} /> },
  cloture: { tone: 'neutral', label: PO_STATUS_LABEL.cloture, icon: <Archive size={12} /> },
};
export function PoBadge({ status }: { status: PoStatus }) {
  const m = PO_META[status];
  return <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>;
}

const SERIAL_TONE: Record<SerialStatus, Tone> = {
  en_stock: 'success', reserve: 'warning', vendu: 'info', sav: 'danger',
};
export function SerialBadge({ status }: { status: SerialStatus }) {
  return <Badge tone={SERIAL_TONE[status]}>{SERIAL_STATUS_LABEL[status]}</Badge>;
}

/** Quantité signée d'un mouvement (+ entrée / − sortie). */
export function SignedQty({ qty }: { qty: number }) {
  return <span className={cn('num font-medium', qty > 0 ? 'text-success-ink' : 'text-danger-ink')}>
    {qty > 0 ? `+${num(qty)}` : num(qty)}
  </span>;
}

/** Sélecteur d'entrepôt — « Tous les entrepôts du pays » ou un entrepôt précis. */
export function WarehouseFilter({ scope, value, onChange, includeAll = true }: {
  scope: CountryCode | 'ALL'; value: string; onChange: (v: string) => void; includeAll?: boolean;
}) {
  const whs = WAREHOUSES.filter((w) => scope === 'ALL' || w.country === scope);
  return (
    <label className="flex items-center gap-2 text-sm text-ink-muted">
      <WarehouseIcon size={16} className="text-ink-subtle" />
      <select className="input h-9 w-auto py-0 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
        {includeAll && <option value="">Tous les entrepôts</option>}
        {whs.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
  );
}

export type { Qty };
