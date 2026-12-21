/* Module REC - Relances et recouvrement - Types TypeScript */

export interface ReminderRule {
  id: string;
  code: string;
  nom: string;
  delai_jours: number;
  canal: string;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReminderLog {
  id: string;
  rule_id: string;
  client_id: string;
  installment_id: string | null;
  envoye_le: string;
  canal: string;
  statut: string;
  created_at: string;
}

export interface OverdueCase {
  id: string;
  client_id: string;
  sale_id: string;
  installment_id: string;
  montant_du: number;
  jours_retard: number;
  date_echeance: string;
  statut: string;
  note: string | null;
  resolu_le: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentPromise {
  id: string;
  overdue_case_id: string;
  montant_promis: number;
  date_promisee: string;
  statut: string;
  respectee_le: string | null;
  created_at: string;
  updated_at: string;
}

export interface Penalty {
  id: string;
  installment_id: string;
  type: string;
  montant: number;
  taux_pct: number;
  calculee_le: string;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface Claim {
  id: string;
  client_id: string;
  sale_id: string | null;
  type: string;
  description: string;
  statut: string;
  priorite: string;
  resolu_par: string | null;
  resolu_le: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClaimEvent {
  id: string;
  claim_id: string;
  type: string;
  description: string;
  cree_par: string;
  created_at: string;
}

// Schémas de création
export interface ReminderRuleCreate {
  code: string;
  nom: string;
  delai_jours: number;
  canal: string;
  actif?: boolean;
}

export interface ReminderRuleUpdate {
  nom?: string;
  delai_jours?: number;
  canal?: string;
  actif?: boolean;
}

export interface OverdueCaseCreate {
  client_id: string;
  sale_id: string;
  installment_id: string;
  montant_du: number;
  jours_retard: number;
  date_echeance: string;
  note?: string;
}

export interface OverdueCaseUpdate {
  statut?: string;
  note?: string;
}

export interface PaymentPromiseCreate {
  overdue_case_id: string;
  montant_promis: number;
  date_promisee: string;
}

export interface PaymentPromiseUpdate {
  statut?: string;
  respectee_le?: string;
}

export interface PenaltyCreate {
  installment_id: string;
  type: string;
  montant: number;
  taux_pct: number;
}

export interface ClaimCreate {
  client_id: string;
  sale_id?: string;
  type: string;
  description: string;
  priorite?: string;
}

export interface ClaimUpdate {
  statut?: string;
  description?: string;
  priorite?: string;
}

export interface ClaimEventCreate {
  claim_id: string;
  type: string;
  description: string;
}
