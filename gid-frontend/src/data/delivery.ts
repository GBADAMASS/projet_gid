/**
 * Module Livraison — Couche de données (assistant 6).
 * Utilise les repositories et services pour l'accès aux données.
 */

import { deliveryRepository, deliveryRouteRepository } from '@/repositories';
import { DeliveryService } from '@/services';
import type { Delivery, DeliveryRoute, DeliveryStatus, DeliveryFailureReason } from '@/types/assistant6';

// ---------------------------------------------------------------- Types réexportés pour compatibilité

export type { Delivery, DeliveryRoute, DeliveryStatus, DeliveryFailureReason };

// ---------------------------------------------------------------- Mock data initial (sera migré vers DB)

const MOCK_DELIVERIES: Delivery[] = [
  {
    id: 'del-1', ref: 'LIV-2026-001', countryCode: 'TG',
    clientId: 'cl-1', clientName: 'Kossi Amegbor', clientPhone: '+228 90 11 22 33',
    serialNumberId: 'sn-it-tg-phone-0', serialValue: 'SN3567000001',
    itemId: 'it-tg-phone', itemName: 'Samsung Galaxy A15 128 Go',
    driverId: 'drv-1', driverName: 'Kwame Agbo',
    status: 'a_livrer',
    address: 'Bè, Rue 42, à côté de la pharmacie', district: 'Bè',
    latitude: 6.1725, longitude: 1.2356,
    scheduledAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    createdBy: 'system', syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'del-2', ref: 'LIV-2026-002', countryCode: 'TG',
    clientId: 'cl-4', clientName: 'Fatima Bamba', clientPhone: '+228 91 22 33 44',
    serialNumberId: 'sn-it-tg-frigo-2', serialValue: 'FR26TO000003',
    itemId: 'it-tg-frigo', itemName: 'Réfrigérateur 300 L double porte',
    driverId: 'drv-1', driverName: 'Kwame Agbo',
    status: 'en_route',
    address: 'Kodjoviakopé, Rue des Déportés', district: 'Kodjoviakopé',
    latitude: 6.1456, longitude: 1.2456,
    scheduledAt: new Date().toISOString(), startedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    createdBy: 'system', syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'del-3', ref: 'LIV-2026-003', countryCode: 'TG',
    clientId: 'cl-5', clientName: 'Yao Mensah', clientPhone: '+228 92 33 44 55',
    serialNumberId: 'sn-it-tg-moto-1', serialValue: 'MOTO26000002',
    itemId: 'it-tg-moto', itemName: 'Moto TVS Apache RTR 160',
    driverId: 'drv-2', driverName: 'Koffi Mensah',
    status: 'livre',
    address: 'Agoè, Quartier 3', district: 'Agoè',
    latitude: 6.1987, longitude: 1.1987,
    signature: 'data:image/png;base64,mock-signature',
    photo: 'photo-livraison-003.jpg',
    scheduledAt: new Date().toISOString(), startedAt: new Date().toISOString(), completedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    createdBy: 'system', syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'del-4', ref: 'LIV-2026-004', countryCode: 'TG',
    clientId: 'cl-4', clientName: 'Fatima Bamba', clientPhone: '+228 91 22 33 44',
    serialNumberId: 'sn-it-tg-tv-0', serialValue: 'TV43HD000001',
    itemId: 'it-tg-tv', itemName: 'TV LED 43" Full HD',
    driverId: 'drv-2', driverName: 'Koffi Mensah',
    status: 'echec',
    address: 'Kodjoviakopé, Rue des Déportés', district: 'Kodjoviakopé',
    latitude: 6.1456, longitude: 1.2456,
    failureReason: 'absent', failureNote: 'Client absent, voisin dit qu\'il revient à 15h',
    scheduledAt: new Date().toISOString(), startedAt: new Date().toISOString(), completedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    createdBy: 'system', syncStatus: 'synchronise', auditLog: [],
  },
];

const MOCK_ROUTES: DeliveryRoute[] = [
  {
    id: 'route-1', driverId: 'drv-1', driverName: 'Kwame Agbo', date: new Date().toISOString().split('T')[0],
    deliveries: ['del-1', 'del-2'], status: 'en_cours',
    countryCode: 'TG', createdBy: 'system', createdAt: new Date().toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'route-2', driverId: 'drv-2', driverName: 'Koffi Mensah', date: new Date().toISOString().split('T')[0],
    deliveries: ['del-3', 'del-4'], status: 'en_cours',
    countryCode: 'TG', createdBy: 'system', createdAt: new Date().toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
];

// Initialiser les repositories avec les données mock
(deliveryRepository as any).data = MOCK_DELIVERIES;
(deliveryRouteRepository as any).data = MOCK_ROUTES;

// ---------------------------------------------------------------- Fonctions utilitaires (compatibilité)

export const deliveryById = (id: string) => deliveryRepository.findById(id);
export const deliveriesOfDriver = (driverId: string) => deliveryRepository.findByDriver(driverId);
export const deliveriesOfRoute = (routeId: string) => {
  const route = deliveryRouteRepository.findById(routeId);
  return route?.deliveries.map(id => deliveryRepository.findById(id)).filter(Boolean) as Delivery[];
};

export const deliveriesByStatus = (status: DeliveryStatus) => deliveryRepository.findByStatus(status);
export const pendingDeliveries = () => deliveryRepository.findPending();
export const completedToday = () => deliveryRepository.findCompleted();

export const deliveryStats = (driverId?: string) => DeliveryService.getStats(driverId);

// ---------------------------------------------------------------- Labels

export const DELIVERY_FAILURE_LABELS: Record<DeliveryFailureReason, string> = {
  absent: 'Client absent',
  adresse: 'Adresse introuvable',
  refus: 'Client refuse la livraison',
  article: 'Article non conforme',
  autre: 'Autre',
};

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  a_livrer: 'À livrer',
  en_route: 'En route',
  livre: 'Livré',
  echec: 'Échec',
};

// ---------------------------------------------------------------- Actions (utilisent les services)

export const updateDeliveryStatus = (id: string, status: DeliveryStatus, extra?: Partial<Delivery>) => {
  // TODO: Router vers le service approprié selon le statut
  return deliveryRepository.update(id, { status, ...extra });
};

export const startDelivery = (id: string, driverId: string) => {
  return DeliveryService.startDelivery(id, driverId);
};

export const completeDelivery = (id: string, data: { signature: string; photo?: string; latitude?: number; longitude?: number }) => {
  return DeliveryService.completeDelivery(id, data);
};

export const failDelivery = (id: string, data: { reason: string; note?: string; photo?: string; latitude?: number; longitude?: number }) => {
  return DeliveryService.failDelivery(id, data);
};

// ---------------------------------------------------------------- Calcul distance (mock)

export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};
