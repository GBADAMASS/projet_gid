/** Types pour le module REC (Relances et recouvrement) */

export interface ReminderRule {
  id: string;
  name: string;
  days_overdue: number;
  channel: 'SMS' | 'WhatsApp' | 'email' | 'call';
  template: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReminderRuleCreate {
  name: string;
  days_overdue: number;
  channel: 'SMS' | 'WhatsApp' | 'email' | 'call';
  template: string;
  is_active?: boolean;
}

export interface OverdueCase {
  id: string;
  client_id: string;
  installment_id: number;  // échéance VTE
  sale_id: number;  // contrat VTE
  amount_due: number;
  days_overdue: number;
  status: 'open' | 'in_progress' | 'resolved' | 'escalated';
  last_reminder_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentPromise {
  id: string;
  overdue_case_id: string;
  promised_amount: number;
  promised_date: string;
  is_fulfilled: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentPromiseCreate {
  overdue_case_id: string;
  promised_amount: number;
  promised_date: string;
  notes?: string;
}

export interface Penalty {
  id: string;
  overdue_case_id: string;
  amount: number;
  reason: string;
  applied_at: string;
  is_waived: boolean;
  waived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Claim {
  id: string;
  client_id: string;
  type: 'product_defect' | 'delivery_issue' | 'billing_error' | 'other';
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'rejected';
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  updated_at: string;
}

export interface ClaimCreate {
  client_id: string;
  type: 'product_defect' | 'delivery_issue' | 'billing_error' | 'other';
  description: string;
  priority?: 'low' | 'medium' | 'high';
}

export interface ClaimEvent {
  id: string;
  claim_id: string;
  event_type: string;
  description: string;
  created_by: string;
  created_at: string;
}
