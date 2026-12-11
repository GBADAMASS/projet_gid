/**
 * État du parcours par code SMS, d'un écran à l'autre (écrans 03 à 06 et 08).
 * Gardé dans sessionStorage : il survit à un rechargement de page, pas à la fermeture de l'onglet.
 */
import { api } from '@/lib/api';
import type { CountryCode } from '@/types/domain';

export type OtpPurpose = 'register' | 'reset';

export interface DossierSummary {
  dossier: string;
  agency: string | null;
  /** Nom masqué (« K*** M*****ʼ) avant le contrôle d'identité, en clair après. */
  name: string;
  purchases: number;
  /** Faux si le dossier n'a encore aucun paiement : le n° de reçu n'est alors pas demandé. */
  needsReceipt: boolean;
}

export interface OtpFlow {
  purpose: OtpPurpose;
  /** Numéro au format international sans espace, ex. +22890123456. */
  phone: string;
  /** Numéro lisible, ex. +228 90 12 34 56. */
  displayPhone: string;
  country: CountryCode;
  /** Horodatage (ms) à partir duquel un nouveau code peut être demandé. */
  resendAt: number;
  /** Développement uniquement : code renvoyé par l'API (pilote SMS « log »). */
  devCode?: string;
  verificationToken?: string;
  dossier?: DossierSummary | null;
  linked?: boolean;
}

const KEY = 'gid.otpFlow';

export const otpFlow = {
  get: (): OtpFlow | null => JSON.parse(sessionStorage.getItem(KEY) ?? 'null'),
  set: (f: OtpFlow) => sessionStorage.setItem(KEY, JSON.stringify(f)),
  patch(p: Partial<OtpFlow>) { const f = this.get(); if (f) this.set({ ...f, ...p }); },
  clear: () => sessionStorage.removeItem(KEY),
};

interface SentResponse { phone: string; expiresIn: number; resendIn: number; devCode?: string }

/** Demande un code (inscription ou mot de passe oublié) et démarre / relance le parcours. */
export async function requestCode(purpose: OtpPurpose, phone: string, country: CountryCode): Promise<OtpFlow> {
  const url = purpose === 'register' ? '/auth/register/otp' : '/auth/password/otp';
  const r = await api<SentResponse>(url, { body: purpose === 'register' ? { phone, country } : { phone } });
  const previous = otpFlow.get();
  const flow: OtpFlow = {
    ...(previous?.purpose === purpose && previous.phone === phone ? previous : {}),
    purpose, phone, country, displayPhone: r.phone, resendAt: Date.now() + r.resendIn * 1000, devCode: r.devCode,
    verificationToken: undefined,
  };
  otpFlow.set(flow);
  return flow;
}
