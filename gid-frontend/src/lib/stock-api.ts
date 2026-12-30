/** API client pour le module Stock (module M, assistant 5). */

import { api } from './api';
import type {
  InventoryCount,
  Location,
  Lot,
  Reservation,
  SerialNumber,
  StockItem,
  StockLevel,
  StockMovement,
  StockTransfer,
} from '@/types/stock';

export interface StockDashboardResponse {
  warehouses: any[];
  kpi: {
    stock_value: number;
    ruptures: number;
    sous_seuil: number;
    transfers_in_transit: number;
    reservations_pending: number;
  };
  to_treat: {
    expired_reservations: Reservation[];
    expiring_reservations: Reservation[];
    transfers: StockTransfer[];
    inventories: InventoryCount[];
  };
  movements: StockMovement[];
}

export interface StockItemsResponse {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  category?: string;
  country: string;
  cost_price: number;
  sale_price: number;
  threshold: number;
  has_serial: boolean;
  has_lots: boolean;
  track_expiry: boolean;
  active: boolean;
  levels?: StockLevel[];
}

export interface StockItemDetailResponse {
  item: StockItem;
  levels: StockLevel[];
  serials: SerialNumber[];
  lots: Lot[];
  movements: StockMovement[];
  reservations: Reservation[];
  locations: Location[];
}

export interface StockWarehousesResponse {
  id: string;
  name: string;
  kind: string;
  country: string;
  address?: string;
  capacity?: number;
  units: number;
  occupancy: number;
  is_mobile: boolean;
  agency?: any;
  locations: Location[];
  stock_value: number;
}

const qs = (params: Record<string, any>) => {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
  }
  const qstr = query.toString();
  return qstr ? `?${qstr}` : '';
};

export const stockApi = {
  /** Écran 79 — Tableau de bord stock */
  dashboard: (params: { scope?: string; warehouse_id?: string }) =>
    api<StockDashboardResponse>(`/stock/dashboard${qs(params)}`),

  /** Écran 80 — Articles en stock */
  items: (params: { scope?: string; warehouse_id?: string; state?: string; q?: string }) =>
    api<StockItemsResponse[]>(`/stock/items${qs(params)}`),

  /** Écran 81 — Fiche article stock */
  itemDetail: (id: string, params: { warehouse_id?: string }) =>
    api<StockItemDetailResponse>(`/stock/items/${id}${qs(params)}`),

  /** Écran 82 — Entrepôts & emplacements */
  warehouses: (params: { scope?: string }) =>
    api<StockWarehousesResponse[]>(`/stock/warehouses${qs(params)}`),

  /** Écran 83 — Journal des mouvements */
  movements: (params: { scope?: string; warehouse_id?: string; type?: string; item_id?: string; period?: string }) =>
    api<any>(`/stock/movements${qs(params)}`),

  /** Écran 84 — Transferts inter-entrepôts */
  transfers: (params: { scope?: string }) =>
    api<any>(`/stock/transfers${qs(params)}`),

  /** Créer un transfert */
  createTransfer: (data: { from_warehouse_id: string; to_warehouse_id: string; lines: Array<{ stock_item_id: string; qty: number }> }) =>
    api<StockTransfer>('/stock/transfers', { method: 'POST', body: data }),

  /** Écran 85 — Bons de commande fournisseur */
  purchaseOrders: (params: { scope?: string; warehouse_id?: string; status?: string }) =>
    api<any>(`/stock/purchase-orders${qs(params)}`),

  /** Écran 86 — Inventaires */
  inventories: (params: { scope?: string; warehouse_id?: string }) =>
    api<any>(`/stock/inventories${qs(params)}`),

  /** Créer une campagne d'inventaire */
  createInventory: (data: { warehouse_id: string; type: 'complet' | 'tournant' }) =>
    api<InventoryCount>('/stock/inventories', { method: 'POST', body: data }),

  /** Routes /api/v1/stock/* (module STK FastAPI) */
  v1: {
    warehouses: () => api<Array<{ id: string; code: string; name: string; kind: string; agencyId: string; capacity?: number; address?: string }>>('/stock/warehouses'),
    locations: (warehouseId: string) => api<Array<{ id: string; code: string; kind: string; qrCode?: string }>>(`/stock/warehouses/${warehouseId}/locations`),
    quants: (params?: { article_id?: string; warehouse_id?: string }) =>
      api<Array<{ id: string; articleId: string; lotId: string | null; locationId: string; qtyPhysical: string; qtyReserved: string; qtyAvailable: string }>>(`/stock/quants${qs(params ?? {})}`),
    moves: () => api<{ items: Array<{ id: string; kind: string; articleId: string; quantity: string; occurredAt: string }> }>('/stock/moves'),
    transfers: () => api<Array<{ id: string; number: string; kind: string; status: string }>>('/stock/transfers'),
    inventories: () => api<Array<{ id: string; warehouseId: string; kind: string; status: string }>>('/stock/inventories'),
    valuation: () => api<Array<{ articleId: string; code: string; name: string; quantity: string; unitCost: number; totalValue: number }>>('/stock/valuation'),
  },
};
