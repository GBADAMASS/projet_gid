/**
 * Données de l'application, chargées depuis l'API gid-api (GET /api/v1/bootstrap).
 *
 * Les collections gardent la même forme (et les mêmes noms) que les anciennes données fictives :
 * les écrans les lisent directement. `hydrate()` remplace leur contenu à chaque chargement ;
 * AppContext déclenche ensuite un nouveau rendu.
 * Le serveur ne renvoie que ce que l'utilisateur a le droit de voir (isolation par pays, par agent, par client).
 */
import type {
  Agency, Agent, Alert, AuditEntry, Category, Client, Country, CountryCode,
  Notification, Operation, Product, Visit,
} from '@/types/domain';

/** Référentiel fixe (les trois pays ne changent pas ; le serveur applique le même). */
export const COUNTRIES: Country[] = [
  { code: 'TG', name: 'Togo', capital: 'Lomé', dialCode: '+228', currency: 'FCFA' },
  { code: 'NE', name: 'Niger', capital: 'Niamey', dialCode: '+227', currency: 'FCFA' },
  { code: 'ML', name: 'Mali', capital: 'Bamako', dialCode: '+223', currency: 'FCFA' },
];

export const countryOf = (code: CountryCode) => COUNTRIES.find((c) => c.code === code)!;

export const AGENCIES: Agency[] = [];
export const AGENTS: Agent[] = [];
export const CATEGORIES: Category[] = [];
export const PRODUCTS: Product[] = [];
export const CLIENTS: Client[] = [];
export const OPERATIONS: Operation[] = [];
export const VISITS: Visit[] = [];
export const ALERTS: Alert[] = [];
export const AUDIT: AuditEntry[] = [];
export const NOTIFICATIONS: Notification[] = [];

/** Recettes validées mensuelles par pays (millions FCFA), 6 derniers mois. */
export const MONTHLY_REVENUE: { month: string; TG: number; NE: number; ML: number }[] = [];

/** Synthèse déclaré / reçu / validé par pays pour le mois en cours. */
export const CASH_SUMMARY: Record<CountryCode, { declared: number; received: number; validated: number }> = {
  TG: { declared: 0, received: 0, validated: 0 },
  NE: { declared: 0, received: 0, validated: 0 },
  ML: { declared: 0, received: 0, validated: 0 },
};

const UNKNOWN_PRODUCT: Product = { id: '', name: 'Article inconnu', categoryId: '', description: '', prices: {}, active: false, interestCount: 0 };

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id) ?? UNKNOWN_PRODUCT;
export const clientById = (id: string) => CLIENTS.find((c) => c.id === id);

export interface Catalog { categories: Category[]; products: Product[] }

export interface Bootstrap extends Catalog {
  agencies: Agency[];
  agents: Agent[];
  clients: Client[];
  operations: Operation[];
  visits: Visit[];
  alerts: Alert[];
  audit: AuditEntry[];
  notifications: Notification[];
  monthlyRevenue: typeof MONTHLY_REVENUE;
  cashSummary: typeof CASH_SUMMARY;
}

const replace = <T,>(target: T[], items: T[] | undefined) => { target.splice(0, target.length, ...(items ?? [])); };

export function hydrateCatalog(c: Catalog) {
  replace(CATEGORIES, c.categories);
  replace(PRODUCTS, c.products);
}

export function hydrate(b: Bootstrap) {
  hydrateCatalog(b);
  replace(AGENCIES, b.agencies);
  replace(AGENTS, b.agents);
  replace(CLIENTS, b.clients);
  replace(OPERATIONS, b.operations);
  replace(VISITS, b.visits);
  replace(ALERTS, b.alerts);
  replace(AUDIT, b.audit);
  replace(NOTIFICATIONS, b.notifications);
  replace(MONTHLY_REVENUE, b.monthlyRevenue);
  Object.assign(CASH_SUMMARY, b.cashSummary);
}

/** Vue consolidée : assemble les données de chaque pays (une base par pays côté serveur). */
export function mergeBootstraps(parts: [CountryCode, Bootstrap][]): Bootstrap {
  const all = <K extends keyof Bootstrap>(k: K) => parts.flatMap(([, b]) => (b[k] as unknown[]) ?? []) as Bootstrap[K];
  const months = new Map<string, { month: string; TG: number; NE: number; ML: number }>();
  parts.forEach(([code, b]) => (b.monthlyRevenue ?? []).forEach((m) => {
    const row = months.get(m.month) ?? { month: m.month, TG: 0, NE: 0, ML: 0 };
    row[code] = m[code];
    months.set(m.month, row);
  }));
  const cash = { ...CASH_SUMMARY };
  parts.forEach(([code, b]) => { if (b.cashSummary?.[code]) cash[code] = b.cashSummary[code]; });
  return {
    categories: parts[0]?.[1].categories ?? [], products: parts[0]?.[1].products ?? [],
    agencies: all('agencies'), agents: all('agents'), clients: all('clients'), operations: all('operations'),
    visits: all('visits'), alerts: all('alerts'), audit: all('audit'), notifications: all('notifications'),
    monthlyRevenue: [...months.values()], cashSummary: cash,
  };
}

/** Vide toutes les données privées (déconnexion). Le catalogue reste. */
export function clearPrivate() {
  [AGENCIES, AGENTS, CLIENTS, OPERATIONS, VISITS, ALERTS, AUDIT, NOTIFICATIONS, MONTHLY_REVENUE].forEach((a) => a.splice(0));
}
