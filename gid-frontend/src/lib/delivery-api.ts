/** API client pour le module Livraison (assistant 6, écrans 89-90). */

import { api } from './api';
import type { Delivery, DeliveryRoute, DeliveryStatus } from '@/data/delivery';

export interface DeliveryDashboardResponse {
  kpi: {
    a_livrer: number;
    en_route: number;
    livre: number;
    echec: number;
    total: number;
  };
  deliveries: Delivery[];
  routes: DeliveryRoute[];
}

export interface DeliveryListResponse {
  deliveries: Delivery[];
  pagination?: {
    page: number;
    total: number;
  };
}

const qs = (params: Record<string, any>) => {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
  }
  const qstr = query.toString();
  return qstr ? `?${qstr}` : '';
};

export const deliveryApi = {
  /** Écran 89 — Tournée de livraison livreur */
  routeDashboard: (params: { driver_id?: string; date?: string }) =>
    api<DeliveryDashboardResponse>(`/delivery/route${qs(params)}`),

  /** Liste des livraisons */
  deliveries: (params: { status?: DeliveryStatus; driver_id?: string; country?: string; date?: string }) =>
    api<DeliveryListResponse>(`/delivery/deliveries${qs(params)}`),

  /** Détail d'une livraison */
  deliveryDetail: (id: string) =>
    api<Delivery>(`/delivery/deliveries/${id}`),

  /** Démarrer une livraison */
  startDelivery: (id: string) =>
    api<Delivery>(`/delivery/deliveries/${id}/start`, { method: 'POST' }),

  /** Confirmer une livraison réussie */
  completeDelivery: (id: string, data: { signature?: string; photo?: string; latitude?: number; longitude?: number }) =>
    api<Delivery>(`/delivery/deliveries/${id}/complete`, { method: 'POST', body: data }),

  /** Déclarer un échec de livraison */
  failDelivery: (id: string, data: { reason: string; note?: string; photo?: string; latitude?: number; longitude?: number }) =>
    api<Delivery>(`/delivery/deliveries/${id}/fail`, { method: 'POST', body: data }),

  /** Tournées livreur */
  routes: (params: { driver_id?: string; date?: string }) =>
    api<DeliveryRoute[]>(`/delivery/routes${qs(params)}`),

  /** Créer une tournée */
  createRoute: (data: { driver_id: string; date: string; deliveries: string[] }) =>
    api<DeliveryRoute>('/delivery/routes', { method: 'POST', body: data }),
};
