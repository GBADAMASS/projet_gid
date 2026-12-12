/**
 * Module K — Prospection mobile (écrans 50 à 56).
 * Types propres au module : le backend n'expose pas encore d'API prospects,
 * tout est mocké dans mocks.ts et stocké dans store.ts jusqu'au branchement.
 */
import type { CountryCode, SyncStatus } from '@/types/domain';

export type Etape = 'nouveau' | 'contacte' | 'interesse' | 'negociation' | 'converti' | 'perdu';
export type Score = 'froid' | 'tiede' | 'chaud';
export type Source = 'porte_a_porte' | 'recommandation' | 'marche' | 'evenement' | 'appel';
export type ExchangeType = 'visite' | 'appel' | 'whatsapp';
export type PaymentMode = 'comptant' | 'echelonne';

export interface ProspectEvent {
  id: string;
  /** ISO date-heure. */
  at: string;
  kind: ExchangeType | 'note' | 'creation';
  label: string;
  detail?: string;
}

/** Prochaine action planifiée (date ISO AAAA-MM-JJ). */
export interface NextAction {
  label: string;
  at: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  /** Précision GPS en mètres. */
  accuracy: number;
  /** Libellé du lieu (quartier / adresse approximative). */
  label: string;
}

export interface Prospect {
  id: string;
  fullName: string;
  /** Numéro national sans indicatif (8 chiffres). */
  phone: string;
  country: CountryCode;
  district: string;
  etape: Etape;
  score: Score;
  source: Source;
  category?: string;
  productInterest?: string;
  budget?: number;
  payment?: PaymentMode;
  nextAction?: NextAction;
  /** Dernier échange (appel, WhatsApp, visite). null = jamais contacté. */
  lastContactAt: string | null;
  createdAt: string;
  sync: SyncStatus;
  position: GeoPoint;
  events: ProspectEvent[];
  lostReason?: string;
  /** Horodatage du consentement à être recontacté (écran 52, étape 3). */
  consentAt?: string;
  /** Data URL de la photo optionnelle du point de vente. */
  photo?: string;
}

/** Réponse de GET /prospection/prospects/check et payload `duplicate` d'un 422. */
export interface DuplicateCheck {
  type: 'prospect' | 'client';
  id: string;
  fullName: string;
  phone: string;
  etape?: string;
  dossier?: string;
  district?: string;
}

export interface Tournee {
  id: string;
  startedAt: string;
  position: GeoPoint;
  selfie?: string;
  endedAt?: string;
  /** Commentaire de clôture (traçabilité K3). */
  comment?: string;
  /** Bilan figé par le serveur à la clôture. */
  summary?: { prospects: number; chauds: number; echanges: number; km: number; duree_min: number; points_gps: number };
}

/** Opération du module en attente ou envoyée (badges Local / Synchronisé / Échec). */
export interface ModuleOp {
  id: string;
  label: string;
  at: string;
  sync: SyncStatus;
}

/** Objectifs mensuels affichés en anneaux sur l'accueil commercial (écran 51). */
export interface MonthlyObjective {
  id: string;
  label: string;
  current: number;
  target: number;
  /** 'fcfa' affiche les montants en FCFA, sinon un compteur simple. */
  unit?: 'fcfa';
}
