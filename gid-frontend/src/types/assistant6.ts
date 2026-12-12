/**
 * Types de domaine étendus pour l'assistant 6 (livraison, SAV, stock terrain).
 * Inspiré des patterns Odoo : entités avec métadonnées, états, audit trail.
 */

import type { CountryCode, Role } from './domain';

// ---------------------------------------------------------------- Base Entity

/** Entité de base avec métadonnées Odoo-like */
export interface BaseEntity {
  id: string;
  countryCode: CountryCode;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
  syncStatus: 'local' | 'synchronise' | 'echec';
}

/** Entité avec audit trail complet */
export interface AuditableEntity extends BaseEntity {
  auditLog: AuditEntry[];
}

// Type utilitaire pour les lignes (plus flexible)
export interface LineEntity {
  id: string;
  createdAt: string;
  countryCode: CountryCode;
  createdBy: string;
  [key: string]: any; // Allow additional properties
}

// ---------------------------------------------------------------- Audit Trail

export interface AuditEntry {
  id: string;
  entityId: string;
  entityType: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: 'create' | 'update' | 'delete' | 'status_change' | 'assign' | 'comment';
  field?: string;
  oldValue?: any;
  newValue?: any;
  reason?: string; // Obligatoire pour actions sensibles
}

// ---------------------------------------------------------------- Livraison

export type DeliveryStatus = 'a_livrer' | 'en_route' | 'livre' | 'echec';
export type DeliveryFailureReason = 'absent' | 'adresse' | 'refus' | 'article' | 'autre';

export interface Delivery extends AuditableEntity {
  ref: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  serialNumberId?: string;
  serialValue?: string;
  itemId?: string;
  itemName?: string;
  driverId?: string;
  driverName?: string;
  status: DeliveryStatus;
  address: string;
  district?: string;
  latitude?: number;
  longitude?: number;
  signature?: string;
  photo?: string;
  failureReason?: DeliveryFailureReason;
  failureNote?: string;
  scheduledAt: string;
  startedAt?: string;
  completedAt?: string;
  routeId?: string;
  country?: string; // Alias pour compatibilité
}

export interface DeliveryRoute extends AuditableEntity {
  driverId: string;
  driverName: string;
  date: string;
  deliveries: string[]; // IDs des livraisons
  status: 'planifiee' | 'en_cours' | 'terminee';
  startLocation?: { lat: number; lng: number };
  endLocation?: { lat: number; lng: number };
}

// ---------------------------------------------------------------- SAV

export type SavTicketStatus = 'ouvert' | 'diagnostic' | 'en_reparation' | 'echange' | 'clos';
export type SavCategory = 'ecran' | 'batterie' | 'audio' | 'charge' | 'reseau' | 'autre';
export type SavActionType = 'appel' | 'visite' | 'diagnostic' | 'reparation' | 'echange' | 'message' | 'creation';
export type SavPriority = 'basse' | 'normale' | 'haute' | 'urgente';

export interface SavTicket extends AuditableEntity {
  ref: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  serialNumberId: string;
  serialValue: string;
  itemId: string;
  itemName: string;
  status: SavTicketStatus;
  category: SavCategory;
  description: string;
  photos?: string[];
  diagnosis?: string;
  resolution?: string;
  assignedTo?: string;
  assignedToName?: string;
  warranty: boolean;
  warrantyEnd?: string;
  openedAt: string;
  diagnosedAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  priority: SavPriority;
  slaDeadline?: string; // Date limite de résolution
  country?: string; // Alias pour compatibilité
}

export interface SavAction extends LineEntity {
  ticketId: string;
  type: SavActionType;
  userId?: string;
  userName: string;
  note: string;
  attachments?: string[];
  isInternal?: boolean; // Note interne vs visible client
}

// ---------------------------------------------------------------- Inventaire

export type InventoryType = 'complet' | 'tournant' | 'zone';
export type InventoryLineStatus = 'en_attente' | 'compte' | 'valide' | 'ecart';

export interface InventoryCount extends AuditableEntity {
  warehouseId: string;
  warehouseName: string;
  type: InventoryType;
  status: 'planifie' | 'en_cours' | 'en_validation' | 'valide' | 'annule';
  startedAt?: string;
  completedAt?: string;
  validatedBy?: string;
  validatedAt?: string;
  lines: InventoryLine[];
  totalExpected: number;
  totalCounted: number;
  totalVariance: number;
  varianceValue?: number; // Valorisation des écarts
}

export interface InventoryLine extends LineEntity {
  inventoryId: string;
  stockItemId: string;
  itemName: string;
  sku?: string;
  barcode?: string;
  location?: string; // Emplacement dans l'entrepôt
  expectedQty: number; // Ne jamais afficher au compteur (comptage à l'aveugle)
  countedQty?: number;
  status: InventoryLineStatus;
  variance?: number; // countedQty - expectedQty
  countedBy?: string;
  countedAt?: string;
  validatedBy?: string;
  validatedAt?: string;
}

// ---------------------------------------------------------------- Réception

export type PurchaseOrderStatus = 'brouillon' | 'envoye' | 'recu_partiellement' | 'recu' | 'clos';
export type ReceptionStatus = 'en_attente' | 'en_cours' | 'valide' | 'rejete';

export interface PurchaseOrder extends AuditableEntity {
  ref: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  status: PurchaseOrderStatus;
  expectedDate: string;
  receivedDate?: string;
  lines: PurchaseOrderLine[];
  totalAmount: number;
  currency: string;
}

export interface PurchaseOrderLine extends LineEntity {
  orderId: string;
  stockItemId: string;
  itemName: string;
  sku?: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
  hasSerial: boolean;
  hasLots: boolean;
  trackExpiry: boolean;
}

export interface Reception extends AuditableEntity {
  orderId: string;
  orderRef: string;
  warehouseId: string;
  status: ReceptionStatus;
  receivedAt: string;
  receivedBy: string;
  lines: ReceptionLine[];
  damagePhotos?: string[];
  notes?: string;
}

export interface ReceptionLine extends LineEntity {
  receptionId: string;
  orderLineId: string;
  stockItemId: string;
  itemName: string;
  quantityExpected: number;
  quantityReceived: number;
  serialNumbers?: string[]; // Pour articles avec numéros de série
  lotNumber?: string;
  expiryDate?: string;
  condition: 'ok' | 'endommage' | 'rejete';
  damagePhoto?: string;
  damageNote?: string;
}

// ---------------------------------------------------------------- Notifications

export type NotificationType = 'echeance' | 'livraison' | 'sav' | 'parrainage' | 'stock' | 'autre';
export type NotificationChannel = 'in_app' | 'sms' | 'whatsapp' | 'email';
export type NotificationStatus = 'non_lue' | 'lue' | 'archivee';

export interface Notification extends BaseEntity {
  userId: string;
  userName: string;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  message: string;
  status: NotificationStatus;
  readAt?: string;
  actionUrl?: string; // Lien vers l'écran concerné
  priority: 'basse' | 'normale' | 'haute' | 'urgente';
  scheduledAt?: string;
  sentAt?: string;
  deliveredAt?: string;
}

// ---------------------------------------------------------------- Permissions

export interface Permission {
  resource: string;
  action: 'read' | 'create' | 'update' | 'delete' | 'validate' | 'assign';
  roles: Role[];
}

// ---------------------------------------------------------------- États de synchronisation

export type SyncStatus = 'local' | 'synchronise' | 'echec' | 'en_cours';

export interface SyncOperation {
  id: string;
  entityType: string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: any;
  status: SyncStatus;
  attempts: number;
  lastAttemptAt?: string;
  error?: string;
  createdAt: string;
  syncedAt?: string;
}
