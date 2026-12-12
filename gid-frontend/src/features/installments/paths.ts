import type { PlanId } from './types';

const query = (planId?: PlanId, downPayment?: number) =>
  planId ? `?plan=${planId}${downPayment === undefined ? '' : `&apport=${downPayment}`}` : '';

export const paths = {
  choice: (productId: string) => `/client/produit/${productId}/paiement`,
  simulator: (productId: string, planId?: PlanId, down?: number) => `/client/produit/${productId}/simulateur${query(planId, down)}`,
  contract: (productId: string, planId?: PlanId, down?: number) => `/client/produit/${productId}/contrat${query(planId, down)}`,
  schedule: (contractId?: string) => `/client/echeancier${contractId ? `/${contractId}` : ''}`,
  /** Écran 68 — paiement Mobile Money (route /client/echeances/payer). */
  pay: (contractId: string) => `/client/echeances/payer?contrat=${encodeURIComponent(contractId)}`,
};

/** Passer à `true` quand la route de l'écran 68 (`paths.pay`) sera enregistrée. */
export const PAYMENT_SCREEN_READY: boolean = true;
