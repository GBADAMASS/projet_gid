/** API terrain du magasinier (assistant 6) : inventaires à l'aveugle (écran 87) et réception fournisseur (écran 88). */
import { api } from '@/lib/api';
import type { InventoryCount, InventoryLine, PurchaseOrder, Reception, ReceptionLine } from '@/types/assistant6';

export type InventoryWithProgress = InventoryCount & { ref: string; linesCount: number; linesCounted: number };
export type InventoryLineView = Omit<InventoryLine, 'expectedQty'> & { expectedQty: number | null; motive?: string | null };
export type ReceptionView = Reception & { order: PurchaseOrder | null; warehouseName?: string };

export const inventoryApi = {
  list: (status?: string) =>
    api<{ inventories: InventoryWithProgress[] }>(`/inventories${status ? `?status=${status}` : ''}`).then((r) => r.inventories),
  show: (id: string) => api<InventoryWithProgress & { lines: InventoryLineView[] }>(`/inventories/${id}`),
  start: (id: string) => api<InventoryWithProgress>(`/inventories/${id}/start`, { method: 'POST' }),
  count: (id: string, lineId: string, countedQty: number, motive?: string) =>
    api<InventoryLineView>(`/inventories/${id}/count`, { body: { line_id: lineId, counted_qty: countedQty, motive } }),
  submit: (id: string) => api<InventoryWithProgress>(`/inventories/${id}/submit`, { method: 'POST' }),
};

export const receptionApi = {
  orders: () => api<{ orders: PurchaseOrder[] }>('/purchase-orders').then((r) => r.orders),
  start: (orderId: string) => api<ReceptionView>(`/purchase-orders/${orderId}/receptions`, { method: 'POST' }),
  show: (id: string) => api<ReceptionView>(`/receptions/${id}`),
  recordLine: (id: string, body: {
    purchase_order_line_id: string; qty_received: number; condition: 'ok' | 'endommage' | 'rejete';
    serial_numbers?: string[]; lot_number?: string; expiry_date?: string; damage_photo?: string; damage_note?: string;
  }) => api<ReceptionLine>(`/receptions/${id}/lines`, { body }),
  complete: (id: string) => api<ReceptionView>(`/receptions/${id}/complete`, { method: 'POST' }),
};
