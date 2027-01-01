/** Types pour le module ENC (Encaissement et preuve de paiement) */

export interface Payment {
  id: string;
  client_id: string;
  sale_id: string | null;
  installment_id: string | null;
  amount: number;
  mode: 'cash' | 'mobile_money' | 'qr';
  status: 'declared' | 'pending_validation' | 'validated' | 'rejected';
  rejection_reason: string | null;
  commercial_id: string;
  device_id: string | null;
  gps_latitude: string | null;
  gps_longitude: string | null;
  receipt_number: string | null;
  country_code: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentCreate {
  client_id: string;
  sale_id?: number;  // contrat de vente VTE (identifiant entier)
  installment_id?: number;  // échéance VTE imputée à l'approbation finale
  amount: number;
  mode: 'cash' | 'mobile_money' | 'qr';
  commercial_id: string;
  device_id?: string;
  gps_latitude?: string;
  gps_longitude?: string;
  country_code: string;
}

export interface PaymentProof {
  id: string;
  payment_id: string;
  proof_type: 'fingerprint' | 'signature';
  hash: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentProofCreate {
  payment_id: string;
  proof_type: 'fingerprint' | 'signature';
  encrypted_file: string;
  hash: string;
}

export interface MobileMoneyTxn {
  id: string;
  payment_id: string;
  operator: string;
  reference: string;
  amount: number;
  status: 'pending' | 'success' | 'failed';
  raw_payload: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface MobileMoneyInitiate {
  payment_id: string;
  operator: string;
  phone: string;
  amount: number;
}

export interface Receipt {
  id: string;
  payment_id: string;
  receipt_number: string;
  qr_code: string;
  is_physical: boolean;
  sent_via: 'SMS' | 'WhatsApp' | 'email' | 'print' | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReceiptCreate {
  payment_id: string;
  is_physical?: boolean;
  sent_via?: 'SMS' | 'WhatsApp' | 'email' | 'print';
}

export interface CommercialQR {
  id: string;
  commercial_id: string;
  qr_code: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommercialQRCreate {
  commercial_id: string;
  expires_hours?: number;
}
