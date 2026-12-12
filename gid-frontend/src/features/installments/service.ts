/**
 * Service du paiement échelonné — VERSION FICTIVE (aucun appel réseau).
 * Les écrans ne connaissent que ces fonctions asynchrones : pour brancher l'API,
 * remplacer leur contenu. Les contrats de démo sont gardés dans localStorage, par utilisateur.
 */
import { PRODUCTS, productById } from '@/data/store';
import { today } from '@/lib/format';
import type { CountryCode, Product } from '@/types/domain';
import { addDays, buildQuote, plansFor, toView } from './engine';
import {
  DEFAULT_PLAN, DEFAULT_STOCK, DEMO_CONTRACT_PRODUCT, DEMO_OTP, DEMO_SCORE, PENALTY, PLANS, SCORE_PROFILES, STOCK,
} from './mockData';
import type { Availability, Contract, ContractView, PaymentPlan, PlanId, Quote, ScoreProfile, SignatureMethod } from './types';

export class InstallmentError extends Error {}

const DELAY = 350;
const wait = () => new Promise<void>((r) => setTimeout(r, DELAY));

/** En développement, `?erreur=1` dans l'adresse fait échouer les appels (démo de l'état d'erreur). */
async function call<T>(fn: () => T): Promise<T> {
  await wait();
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('erreur')) {
    throw new InstallmentError('Erreur simulée : le service est indisponible.');
  }
  return fn();
}

const availabilityOf = (p: Product): Availability => STOCK[p.name] ?? DEFAULT_STOCK;

function sellable(productId: string, country: CountryCode) {
  const product = productById(productId);
  const price = product.prices[country];
  if (!product.id || !product.active || price === undefined) {
    throw new InstallmentError("Cet article n'est pas proposé dans votre pays.");
  }
  return { product, price, availability: availabilityOf(product) };
}

export interface Offer {
  product: Product;
  price: number;
  availability: Availability;
  /** Plus petite mensualité, avec l'apport minimum. */
  monthlyFrom?: { amount: number; downPayment: number };
}

export const getOffer = (productId: string, country: CountryCode) => call<Offer>(() => {
  const s = sellable(productId, country);
  const profile = SCORE_PROFILES[DEMO_SCORE];
  const quotes = plansFor(profile).filter((p) => p.frequency === 'mensuelle')
    .map((p) => buildQuote(s.price, p, profile, today()))
    .sort((a, b) => a.lines[0].amount - b.lines[0].amount);
  const best = quotes[0];
  return { ...s, monthlyFrom: best && { amount: best.lines[0].amount, downPayment: best.downPayment } };
});

export interface SimulationContext {
  product: Product;
  price: number;
  availability: Availability;
  profile: ScoreProfile;
  plans: PaymentPlan[];
  penalty: typeof PENALTY;
}

export const getSimulationContext = (productId: string, country: CountryCode) => call<SimulationContext>(() => {
  const profile = SCORE_PROFILES[DEMO_SCORE];
  return { ...sellable(productId, country), profile, plans: plansFor(profile), penalty: PENALTY };
});

/** Synchrone pour que le curseur réagisse immédiatement (avec l'API : appel temporisé). */
export function simulate(ctx: SimulationContext, planId?: string | null, downPayment?: number): Quote {
  const plan = ctx.plans.find((p) => p.id === planId) ?? ctx.plans.find((p) => p.id === DEFAULT_PLAN) ?? ctx.plans[0];
  return buildQuote(ctx.price, plan, ctx.profile, today(), downPayment);
}

/* ---------- Contrats ---------- */

const key = (userId: string) => `gid.mock.installments.${userId}`;

function seed(country: CountryCode): Contract[] {
  const priced = PRODUCTS.filter((p) => p.active && p.prices[country] !== undefined);
  const product = priced.find((p) => p.name === DEMO_CONTRACT_PRODUCT) ?? priced[0];
  if (!product) return [];
  const plan = PLANS.find((p) => p.id === '12s')!;
  const start = addDays(today(), -28);
  const q = buildQuote(product.prices[country]!, plan, SCORE_PROFILES[DEMO_SCORE], start);
  // Échéance 1 payée, 2 partielle, 3 en retard, 4 due aujourd'hui, les suivantes à venir.
  const paid = (n: number, amount: number) => (n === 1 ? amount : n === 2 ? Math.floor(amount / 2 / 5) * 5 : 0);
  return [{
    id: `demo-${country}`, country, productId: product.id, productName: product.name,
    planId: plan.id, planName: plan.name, price: q.price, fees: q.fees, totalCost: q.totalCost,
    downPayment: { amount: q.downPayment, paid: q.downPayment },
    installments: q.lines.map((l) => ({ ...l, paid: paid(l.n, l.amount) })),
    penalty: PENALTY, signedAt: start, signatureMethod: 'otp',
  }];
}

function load(userId: string, country: CountryCode): Contract[] {
  let all: Contract[] = [];
  const raw = localStorage.getItem(key(userId));
  if (raw) {
    try { all = JSON.parse(raw); } catch { all = [null as unknown as Contract]; }
    if (!Array.isArray(all) || !all.every((c) => c && Array.isArray(c.installments))) {
      throw new InstallmentError('Les données de démonstration enregistrées sont illisibles.');
    }
  }
  if (!all.some((c) => c.id === `demo-${country}`)) {
    all = [...all, ...seed(country)];
    localStorage.setItem(key(userId), JSON.stringify(all));
  }
  return all;
}

export const resetDemo = (userId: string) => localStorage.removeItem(key(userId));

/** Contrats du pays, le plus récent d'abord. */
export const listContracts = (userId: string, country: CountryCode) => call<ContractView[]>(() =>
  load(userId, country).filter((c) => c.country === country)
    .sort((a, b) => b.signedAt.localeCompare(a.signedAt))
    .map((c) => toView(c, today())));

export const requestOtp = (phone: string) => call(() => ({ phone, demoCode: DEMO_OTP }));

export interface SignRequest {
  userId: string;
  country: CountryCode;
  productId: string;
  planId: PlanId;
  downPayment: number;
  method: SignatureMethod;
  otp?: string;
}

export const signContract = (r: SignRequest) => call<ContractView>(() => {
  if (r.method === 'otp' && r.otp !== DEMO_OTP) throw new InstallmentError('Code incorrect. Vérifiez le SMS reçu.');
  const { product, price, availability } = sellable(r.productId, r.country);
  if (availability.status === 'rupture') throw new InstallmentError("Cet article n'est plus en stock.");
  const profile = SCORE_PROFILES[DEMO_SCORE];
  const plan = plansFor(profile).find((p) => p.id === r.planId);
  if (!plan) throw new InstallmentError("Ce plan n'est pas autorisé pour votre score.");
  const q = buildQuote(price, plan, profile, today(), r.downPayment);
  const contract: Contract = {
    id: `ct-${Date.now()}`, country: r.country, productId: product.id, productName: product.name,
    planId: plan.id, planName: plan.name, price, fees: q.fees, totalCost: q.totalCost,
    downPayment: { amount: q.downPayment, paid: 0 },
    installments: q.lines.map((l) => ({ ...l, paid: 0 })),
    penalty: PENALTY, signedAt: new Date().toISOString(), signatureMethod: r.method,
  };
  localStorage.setItem(key(r.userId), JSON.stringify([...load(r.userId, r.country), contract]));
  return toView(contract, today());
});
