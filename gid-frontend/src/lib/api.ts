import type {
  AgingApiRecord,
  ApiPage,
  ClientScoreRecord,
  CollectionCaseRecord,
  CommissionRecord,
  InstallmentContractRecord,
  ModuleLClientRecord,
  PaymentPlanConfig,
} from '@/types/moduleL';
import type { CountryCode } from '@/types/domain';

/**
 * Client HTTP de l'API GID PGI (gid-api, FastAPI, routes /api/v1).
 * Jeton d'accès conservé dans sessionStorage ; l'URL de base vient de VITE_API_URL (Vite relaie /api vers l'API).
 */
const BASE = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/$/, '');
const TOKEN_KEY = 'gid.token';

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t: string) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors: Record<string, string[]> = {}) {
    super(Object.values(errors).flat()[0] ?? message);
  }
  /** Premier message d'erreur de validation pour un champ donné. */
  field(name: string) { return this.errors[name]?.[0]; }
}

/** La connexion demande un code à usage unique (double authentification des rôles sensibles). */
export class TwoFactorChallenge extends Error {
  constructor(public challengeId: string, public country: string, public channel: string, public devCode?: string) {
    super('Code de vérification requis.');
  }
}

/** Appelé quand le serveur répond 401 (jeton expiré ou révoqué). */
let onUnauthorized: () => void = () => {};

/** Session fermée par le serveur (jeton expiré) : l'écran de connexion l'indique une fois. */
const SESSION_EXPIRED_KEY = 'gid.sessionExpired';
export function consumeSessionExpired(): boolean {
  const expired = sessionStorage.getItem(SESSION_EXPIRED_KEY) === '1';
  sessionStorage.removeItem(SESSION_EXPIRED_KEY);
  return expired;
}
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const validationMessage = Object.values(error.errors).flat()[0];
    return validationMessage ?? error.message;
  }
  return 'Une erreur inattendue a empêché la requête.';
}

/** Erreurs par champ : format de l'API (`fields`: {champ: message}) ou ancien format (`errors`: {champ: [messages]}). */
function fieldErrors(data: { fields?: Record<string, string>; errors?: Record<string, string[]> }): Record<string, string[]> {
  if (data.errors) return data.errors;
  return Object.fromEntries(Object.entries(data.fields ?? {}).map(([k, v]) => [k, [v]]));
}

/** Identifiant stable de cet appareil (contrôle des appareils autorisés côté serveur, en-tête X-Device-Id).
 *  getRandomValues fonctionne aussi hors HTTPS (accès par l'adresse du réseau local), contrairement à randomUUID. */
export function deviceId(): string {
  const KEY = 'gid.deviceId';
  let id = localStorage.getItem(KEY);
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    id = `web-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    localStorage.setItem(KEY, id);
  }
  return id;
}

/** Pays dont un compte de groupe (administrateur central, direction) consulte les données (en-tête X-Country).
 *  null : pays du compte. Le serveur refuse tout autre pays aux comptes rattachés à un seul pays. */
let countryOverride: string | null = null;
export function setCountryOverride(code: string | null) { countryOverride = code; }

export async function api<T>(path: string, init: { method?: string; body?: unknown; country?: string } = {}): Promise<T> {
  const targetCountry = init.country ?? countryOverride;
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        'X-Device-Id': deviceId(),
        ...(targetCountry ? { 'X-Country': targetCountry } : {}),
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Serveur injoignable. Vérifiez votre connexion.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { tokenStore.clear(); sessionStorage.setItem(SESSION_EXPIRED_KEY, '1'); onUnauthorized(); }
    throw new ApiError(res.status, data.detail ?? data.message ?? `Erreur ${res.status}`, fieldErrors(data));
  }
  return data as T;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

function camelizeModuleLResponse(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelizeModuleLResponse);
  if (value !== null && typeof value === 'object') {
    const mapped: Record<string, unknown> = {};
    Object.entries(value).forEach(([key, nestedValue]) => {
      const camelKey = key.replace(/_([a-z0-9])/g, (_, character: string) => character.toUpperCase());
      mapped[camelKey] = camelizeModuleLResponse(nestedValue);
    });
    return mapped;
  }
  return value;
}

function moduleLRequest<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  return api<unknown>(path, init).then((response) => camelizeModuleLResponse(response) as T);
}

async function allPages<T>(path: string, params: Record<string, string | number | boolean | undefined>): Promise<ApiPage<T>> {
  const data: T[] = [];
  let page = 1;
  let lastPage = 1;
  let total = 0;
  do {
    const response = await moduleLRequest<ApiPage<T>>(`${path}${queryString({ ...params, perPage: 100, page })}`);
    data.push(...response.data);
    lastPage = response.meta.lastPage;
    total = response.meta.total;
    page += 1;
  } while (page <= lastPage);

  return { data, meta: { currentPage: 1, lastPage: 1, total } };
}

export const moduleLApi = {
  paymentPlans(params: { countryCode?: CountryCode; isActive?: boolean } = {}) {
    return allPages<PaymentPlanConfig>('/payment-plans', params);
  },
  createPaymentPlan(body: {
    name: string;
    installmentCount: number;
    feePercent: number;
    frequency: string;
    countryCode: CountryCode;
  }) {
    return moduleLRequest<{ data: PaymentPlanConfig }>('/payment-plans', { body });
  },
  updatePaymentPlan(id: string | number, body: Partial<{
    name: string;
    installmentCount: number;
    feePercent: number;
    frequency: string;
    isActive: boolean;
  }>) {
    return moduleLRequest<{ data: PaymentPlanConfig }>(`/payment-plans/${id}`, { method: 'PATCH', body });
  },
  installmentContracts(params: {
    countryCode?: CountryCode;
    status?: string;
    overdue?: boolean;
  } = {}) {
    return allPages<InstallmentContractRecord>('/installment-contracts', params);
  },
  installmentContract(id: string | number) {
    return moduleLRequest<{ data: InstallmentContractRecord }>(`/installment-contracts/${id}`);
  },
  recordInstallmentPayment(id: string | number, amount: number) {
    return moduleLRequest<{ data: InstallmentContractRecord }>(`/installment-contracts/${id}/payments`, { body: { amount } });
  },
  rescheduleInstallmentContract(id: string | number, body: {
    reason: string;
    installmentCount: number;
    frequency: string;
  }) {
    return moduleLRequest<{ data: InstallmentContractRecord }>(`/installment-contracts/${id}/reschedule`, { body });
  },
  aging(params: { countryCode?: CountryCode } = {}) {
    return allPages<AgingApiRecord>('/installment-aging', params);
  },
  clientScore(clientId: string | number) {
    return moduleLRequest<{ data: ClientScoreRecord | null }>(`/clients/${clientId}/score`);
  },
  recalculateClientScore(clientId: string | number) {
    return moduleLRequest<{ data: ClientScoreRecord }>(`/clients/${clientId}/score/recalculate`, { body: {} });
  },
  collectionCases(params: { countryCode?: CountryCode; status?: string } = {}) {
    return allPages<CollectionCaseRecord>('/collection-cases', params);
  },
  collectionCase(id: string | number) {
    return moduleLRequest<{ data: CollectionCaseRecord }>(`/collection-cases/${id}`);
  },
  client(clientId: string | number) {
    return moduleLRequest<{ data: ModuleLClientRecord }>(`/clients/${clientId}`);
  },
  transitionCollectionCase(id: string | number, body: {
    status: string;
    promiseDate?: string;
    promiseAmount?: number;
    notes?: string;
  }) {
    return moduleLRequest<{ data: CollectionCaseRecord }>(`/collection-cases/${id}/transition`, { body });
  },
  commissions(params: { countryCode?: CountryCode; status?: string } = {}) {
    return allPages<CommissionRecord>('/commissions', params);
  },
  calculateCommissions(body: {
    periodStart: string;
    periodEnd: string;
    countryCode?: CountryCode;
    commissionRate?: number;
  }) {
    return moduleLRequest<{ data: CommissionRecord[] }>('/commissions/calculate', { body });
  },
  validateCommission(id: string | number) {
    return moduleLRequest<{ data: CommissionRecord }>(`/commissions/${id}/validate`, { body: {} });
  },
  payCommission(id: string | number) {
    return moduleLRequest<{ data: CommissionRecord }>(`/commissions/${id}/pay`, { body: {} });
  },
};

/** Télécharge un fichier protégé (export CSV…) avec le jeton de session. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const token = tokenStore.get();
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'X-Device-Id': deviceId(), ...(countryOverride ? { 'X-Country': countryOverride } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  }).catch(() => { throw new ApiError(0, 'Serveur injoignable. Vérifiez votre connexion.'); });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.detail ?? data.message ?? `Erreur ${res.status}`, fieldErrors(data));
  }
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Motif obligatoire des actions sensibles (journalisé avec l'action). Vide ou annulé : undefined. */
export function askReason(question: string): string | undefined {
  return window.prompt(`${question}\n\nMotif (obligatoire, conservé dans le journal d'audit) :`)?.trim() || undefined;
}
