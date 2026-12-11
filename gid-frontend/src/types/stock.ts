/** Types pour le module M — Gestion de stock avancée (assistant 5). */

import type { CountryCode } from './domain';

export type WarehouseKind = 'central' | 'agence' | 'vehicule';

export interface Warehouse {
  id: string;
  name: string;
  kind: WarehouseKind;
  country: CountryCode;
  agencyId?: string;
  address?: string;
  capacity?: number;
  isMobile: boolean;
}

export interface Location {
  id: string;
  warehouseId: string;
  code: string;
  label?: string;
}

export interface StockItem {
  id: string;
  country: CountryCode;
  sku: string;
  barcode?: string;
  categoryId?: string;
  name: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  threshold: number;
  safetyStock: number;
  hasSerial: boolean;
  hasLots: boolean;
  trackExpiry: boolean;
  active: boolean;
}

export interface StockLevel {
  id: string;
  stockItemId: string;
  warehouseId: string;
  physical: number;
  reserved: number;
  safety?: number;
  /** Disponible = physique - réservé */
  available: number;
}

export interface SerialNumber {
  id: string;
  stockItemId: string;
  warehouseId: string;
  value: string;
  status: 'en_stock' | 'reserve' | 'vendu' | 'sav';
  clientName?: string;
}

export interface Lot {
  id: string;
  stockItemId: string;
  code: string;
  expiry?: string;
  qty: Record<string, number>;
}

export type MovementKind =
  | 'reception'
  | 'reservation'
  | 'livraison'
  | 'transfert_depart'
  | 'transfert_arrivee'
  | 'retour'
  | 'ajustement'
  | 'perte';

export interface StockMovement {
  id: string;
  stockItemId: string;
  warehouseId: string;
  kind: MovementKind;
  qty: number;
  userId?: string;
  motive?: string;
  condition?: string;
  attachment?: string;
  transferId?: string;
  purchaseOrderId?: string;
  date: string;
}

export type TransferStatus = 'demande' | 'en_transit' | 'recu' | 'ecart';

export interface StockTransfer {
  id: string;
  ref: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  status: TransferStatus;
  requestedBy: string;
  receivedBy?: string;
  requestedAt: string;
  shippedAt?: string;
  receivedAt?: string;
  rejectReason?: string;
}

export interface StockTransferLine {
  id: string;
  transferId: string;
  stockItemId: string;
  qtyRequested: number;
  qtySent: number;
  qtyReceived: number;
}

export type PurchaseOrderStatus = 'brouillon' | 'envoye' | 'recu_partiel' | 'recu' | 'cloture';

export interface PurchaseOrder {
  id: string;
  ref: string;
  warehouseId: string;
  supplier: string;
  status: PurchaseOrderStatus;
  expectedAt?: string;
  createdBy: string;
  validatedBy?: string;
}

export interface PurchaseOrderLine {
  id: string;
  purchaseOrderId: string;
  stockItemId: string;
  qtyOrdered: number;
  qtyReceived: number;
  unitCost: number;
}

export type InventoryType = 'complet' | 'tournant';
export type InventoryStatus = 'en_cours' | 'valide' | 'cloture';

export interface InventoryCount {
  id: string;
  ref: string;
  warehouseId: string;
  type: InventoryType;
  status: InventoryStatus;
  createdBy: string;
  validatedBy?: string;
  startedAt: string;
  validatedAt?: string;
}

export interface InventoryCountLine {
  id: string;
  inventoryCountId: string;
  stockItemId: string;
  locationId?: string;
  qtyExpected?: number;
  qtyCounted: number;
  variance?: number;
  motive?: string;
}

export type ReservationStatus = 'active' | 'libere' | 'solde';

export interface Reservation {
  id: string;
  stockItemId: string;
  warehouseId: string;
  contractRef: string;
  clientId?: string;
  qty: number;
  expiresAt: string;
  status: ReservationStatus;
}
