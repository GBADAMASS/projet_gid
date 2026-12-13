/** Modèle de domaine GID — aligné sur le cahier de corrections (sections A à J). */

export type CountryCode = 'TG' | 'NE' | 'ML';
/** « ALL » = vue consolidée, réservée à la direction et à l'administration centrale. */
export type CountryScope = CountryCode | 'ALL';

export interface Country {
  code: CountryCode;
  name: string;
  capital: string;
  dialCode: string;
  currency: 'FCFA';
}

export type Role = 'client' | 'agent' | 'commercial' | 'comptable' | 'superviseur' | 'direction' | 'admin' | 'magasinier' | 'livreur' | 'agent_recouvrement';

export interface User {
  id: string;
  fullName: string;
  phone: string;
  role: Role;
  /** Rôles détaillés du serveur (ex. admin_central), pour les droits de groupe. */
  roles?: string[];
  email?: string | null;
  country: CountryCode;
  agencyId?: string;
}

export interface Agency {
  id: string;
  name: string;
  city: string;
  country: CountryCode;
  managerName: string;
}

export interface Agent {
  id: string;
  fullName: string;
  phone: string;
  agencyId: string;
  country: CountryCode;
  active: boolean;
  lastSeen: string;
  online: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: 'tv' | 'bike' | 'sofa' | 'refrigerator' | 'sun' | 'smartphone';
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  /** Prix propre à chaque pays (section A / I). */
  prices: Partial<Record<CountryCode, number>>;
  active: boolean;
  /** Nombre de manifestations d'intérêt (section B / H). */
  interestCount: number;
}

export interface Purchase {
  id: string;
  productId: string;
  price: number;
  /** Montant payé ET validé par la comptabilité. */
  paidValidated: number;
  /** Montant déclaré sur le terrain, en attente de validation. */
  pending: number;
  startedAt: string;
}

export interface Client {
  id: string;
  /** Numéro de dossier, ex. GID-TG-0142 */
  dossier: string;
  fullName: string;
  phone: string;
  district: string;
  country: CountryCode;
  agencyId: string;
  agentId: string;
  /** true si le client a installé l'app et rattaché son compte (section D). */
  accountLinked: boolean;
  /** Compte utilisateur rattaché (profil client), le cas échéant. */
  userId?: string;
  purchases: Purchase[];
  createdAt: string;
  visitStatus: 'a_visiter' | 'visite' | 'non_visite';
}

export type SyncStatus = 'local' | 'synchronise' | 'echec';
export type ValidationStatus = 'en_attente' | 'valide' | 'rejete';
export type PaymentMethod = 'especes' | 'mobile_money';

/** Opération déclarée par un agent (sections C, E, F). */
export interface Operation {
  id: string;
  receiptNumber: string;
  clientId: string;
  purchaseId: string;
  agentId: string;
  agencyId: string;
  country: CountryCode;
  amount: number;
  method: PaymentMethod;
  capturedAt: string;
  syncedAt?: string;
  sync: SyncStatus;
  validation: ValidationStatus;
  validatedBy?: string;
  validatedAt?: string;
  rejectReason?: string;
}

export interface Visit {
  id: string;
  clientId: string;
  agentId: string;
  date: string;
  done: boolean;
  reason?: string;
}

export type AlertLevel = 'critique' | 'attention' | 'info';

export interface Alert {
  id: string;
  level: AlertLevel;
  title: string;
  detail: string;
  country: CountryCode;
  at: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  role: Role;
  action: string;
  target: string;
  country: CountryCode;
  ip: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  kind: 'validation' | 'rappel' | 'catalogue' | 'recap';
}

// Module M — Gestion de stock avancée (assistant 5)

export type WarehouseKind = 'central' | 'agence' | 'vehicule';

export interface Warehouse {
  id: string;
  country: CountryCode;
  name: string;
  kind: WarehouseKind;
  agencyId?: string;
  address?: string;
  capacity?: number;
  isMobile: boolean;
  agency?: Agency;
  locations?: Location[];
  stockLevels?: StockLevel[];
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
  category?: Category;
  levels?: StockLevel[];
  serialNumbers?: SerialNumber[];
  lots?: Lot[];
  movements?: StockMovement[];
  reservations?: Reservation[];
}

export interface StockLevel {
  id: string;
  stockItemId: string;
  warehouseId: string;
  physical: number;
  reserved: number;
  safety?: number;
  stockItem?: StockItem;
  warehouse?: Warehouse;
  /** Quantité disponible = physique - réservé */
  get available(): number;
}

export interface SerialNumber {
  id: string;
  stockItemId: string;
  warehouseId: string;
  value: string;
  status: 'en_stock' | 'reserve' | 'vendu' | 'sav';
  clientId?: string;
  client?: Client;
}

export interface Lot {
  id: string;
  stockItemId: string;
  code: string;
  expiry?: string;
  qty?: Record<string, number>;
}

export type StockMovementKind =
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
  kind: StockMovementKind;
  qty: number;
  userId?: string;
  motive?: string;
  condition?: 'neuf' | 'bon' | 'usage' | 'rebut';
  attachment?: string;
  transferId?: string;
  purchaseOrderId?: string;
  stockItem?: StockItem;
  warehouse?: Warehouse;
  user?: User;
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
  fromWarehouse?: Warehouse;
  toWarehouse?: Warehouse;
  requestedByUser?: User;
  receivedByUser?: User;
  lines?: StockTransferLine[];
}

export interface StockTransferLine {
  id: string;
  transferId: string;
  stockItemId: string;
  qtyRequested: number;
  qtySent: number;
  qtyReceived: number;
  stockItem?: StockItem;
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
  warehouse?: Warehouse;
  createdByUser?: User;
  validatedByUser?: User;
  lines?: PurchaseOrderLine[];
}

export interface PurchaseOrderLine {
  id: string;
  purchaseOrderId: string;
  stockItemId: string;
  qtyOrdered: number;
  qtyReceived: number;
  unitCost: number;
  stockItem?: StockItem;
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
  warehouse?: Warehouse;
  createdByUser?: User;
  validatedByUser?: User;
  lines?: InventoryCountLine[];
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
  stockItem?: StockItem;
  location?: Location;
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
  stockItem?: StockItem;
  warehouse?: Warehouse;
  client?: Client;
}
