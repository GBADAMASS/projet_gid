/**
 * Types du module REC (Relances et recouvrement) : miroir de `gid-api/app/modules/rec/schemas.py`.
 * L'API renvoie du camelCase ; les montants sont des entiers FCFA, les dates `YYYY-MM-DD`.
 * Les échéances et contrats sont ceux de VTE (identifiants entiers).
 */

/** Page renvoyée par les routes de liste (`app/core/pagination.py`). */
export interface RecPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface RecPageQuery {
  page?: number;
  size?: number;
}

// ── Règles de relance ─────────────────────────────────────────────────────────

export type ReminderChannel = 'sms' | 'whatsapp' | 'email';

export interface ReminderRule {
  id: string;
  nom: string;
  decalageJours: number;
  canal: ReminderChannel;
  templateId: string | null;
  actif: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderRuleCreate {
  nom: string;
  decalageJours: number;
  canal: ReminderChannel;
  templateId?: string | null;
  actif?: boolean;
}

export type ReminderRuleUpdate = Partial<ReminderRuleCreate>;

export interface ReminderLog {
  id: string;
  installmentId: number;
  ruleId: string;
  envoyeLe: string;
  canal: string | null;
  statut: string | null;
  createdAt: string;
}

// ── Dossiers de retard ────────────────────────────────────────────────────────

export type OverdueCaseStatus = 'ouvert' | 'promesse' | 'reechelonne' | 'solde' | 'contentieux';

export interface OverdueCase {
  id: string;
  installmentId: number; // échéance VTE
  saleId: number; // contrat VTE
  clientId: string;
  joursRetard: number;
  statut: OverdueCaseStatus;
  agentId: string | null;
  ouvertLe: string;
  createdAt: string;
  updatedAt: string;
}

export interface OverdueCaseCreate {
  installmentId: number;
  saleId: number;
  clientId: string;
  joursRetard: number;
  agentId?: string | null;
}

export interface OverdueCaseUpdate {
  statut?: OverdueCaseStatus;
  agentId?: string | null;
}

export interface OverdueCaseQuery extends RecPageQuery {
  clientId?: string;
  statut?: OverdueCaseStatus;
}

/** Réponse de `POST /rec/integrations/detect-overdue` sans échéance précise. */
export interface DetectOverdueReport {
  echeances_en_retard: number;
  dossiers_ouverts: number;
  dossiers_mis_a_jour: number;
}

// ── Promesses de paiement ─────────────────────────────────────────────────────

export type PaymentPromiseStatus = 'en_attente' | 'tenue' | 'non_tenue';

export interface PaymentPromise {
  id: string;
  caseId: string;
  datePromise: string;
  montant: number | null;
  statut: PaymentPromiseStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentPromiseCreate {
  caseId: string;
  datePromise: string;
  montant?: number | null;
  note?: string | null;
}

export interface PaymentPromiseUpdate {
  statut?: PaymentPromiseStatus;
  note?: string | null;
}

export interface PaymentPromiseQuery extends RecPageQuery {
  caseId?: string;
  statut?: PaymentPromiseStatus;
}

// ── Pénalités ─────────────────────────────────────────────────────────────────

export interface Penalty {
  id: string;
  installmentId: number;
  periode: string;
  regle: Record<string, unknown> | null;
  montant: number;
  appliqueeLe: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PenaltyCreate {
  installmentId: number;
  periode: string;
  regle?: Record<string, unknown> | null;
  montant: number;
}

export interface PenaltyQuery extends RecPageQuery {
  installmentId?: number;
}

// ── Réclamations ──────────────────────────────────────────────────────────────

export type ClaimStatus = 'ouverte' | 'en_cours' | 'repondue' | 'close';

export interface Claim {
  id: string;
  clientId: string;
  saleId: number | null; // contrat VTE
  objet: string;
  statut: ClaimStatus;
  canal: string | null;
  ouverteLe: string;
  delaiReponse: string | null;
  responsableId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimCreate {
  clientId: string;
  saleId?: number | null;
  objet: string;
  canal?: string | null;
  delaiReponse?: string | null;
  responsableId?: string | null;
}

export interface ClaimUpdate {
  statut?: ClaimStatus;
  responsableId?: string | null;
  delaiReponse?: string | null;
}

export interface ClaimQuery extends RecPageQuery {
  clientId?: string;
  statut?: ClaimStatus;
}

export type ClaimEventType = 'commentaire' | 'action' | 'decision';

export interface ClaimEvent {
  id: string;
  claimId: string;
  auteurId: string | null;
  type: ClaimEventType;
  texte: string | null;
  createdAt: string;
}

export interface ClaimEventCreate {
  claimId: string;
  auteurId?: string | null;
  type: ClaimEventType;
  texte?: string | null;
}
