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

export type Role = 'client' | 'agent' | 'comptable' | 'superviseur' | 'direction' | 'admin' | 'magasinier' | 'livreur';

export interface User {
  id: string;
  fullName: string;
  phone: string;
  role: Role;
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
