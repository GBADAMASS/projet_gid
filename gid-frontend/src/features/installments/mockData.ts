/**
 * DONNÉES DE DÉMONSTRATION — à remplacer par les paramètres de l'API
 * (plans par pays, score client, stock par entrepôt).
 */
import type { Availability, PaymentPlan, PenaltyRule, PlanId, Score, ScoreProfile } from './types';

export const PLANS: PaymentPlan[] = [
  { id: '3m', name: '3 mois', count: 3, frequency: 'mensuelle', feeRate: 0.02, minDownRate: 0.2 },
  { id: '6m', name: '6 mois mensuel', count: 6, frequency: 'mensuelle', feeRate: 0.05, minDownRate: 0.2 },
  { id: '12s', name: '12 semaines', count: 12, frequency: 'hebdomadaire', feeRate: 0.04, minDownRate: 0.2 },
];
export const DEFAULT_PLAN: PlanId = '6m';

export const SCORE_PROFILES: Record<Score, ScoreProfile> = {
  A: { score: 'A', ceiling: 1_000_000, maxInstallments: 24 },
  B: { score: 'B', ceiling: 400_000, maxInstallments: 12 },
  C: { score: 'C', ceiling: 200_000, maxInstallments: 6 },
};
export const DEMO_SCORE: Score = 'B';

export const PENALTY: PenaltyRule = { amount: 1000, graceDays: 5 };

/** Stock fictif par nom d'article ; les autres articles sont en stock. */
export const STOCK: Record<string, Availability> = {
  'Congélateur coffre 200 L': { status: 'rupture', quantity: 0 },
  'Canapé 3 places': { status: 'limite', quantity: 2 },
};
export const DEFAULT_STOCK: Availability = { status: 'en_stock', quantity: 8 };

export const DEMO_OTP = '482913';
/** Article utilisé pour l'échéancier d'exemple (à défaut : le premier du catalogue). */
export const DEMO_CONTRACT_PRODUCT = 'Téléviseur LED 43"';
