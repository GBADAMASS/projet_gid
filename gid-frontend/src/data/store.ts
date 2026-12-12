/**
 * Données de l'application, chargées depuis l'API Laravel (GET /api/bootstrap).
 *
 * Les collections gardent la même forme (et les mêmes noms) que les anciennes données fictives :
 * les écrans les lisent directement. `hydrate()` remplace leur contenu à chaque chargement ;
 * AppContext déclenche ensuite un nouveau rendu.
 * Le serveur ne renvoie que ce que l'utilisateur a le droit de voir (isolation par pays, par agent, par client).
 */
import type {
  Agency, Agent, Alert, AuditEntry, Category, Client, Country, CountryCode,
  FieldCheckIn, Notification, Operation, Product, Prospect, ProspectActivity,
  SalesTarget, Visit, WorkDay, Zone,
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

// Module K — prospection (chargé via GET /prospection).
export const PROSPECTS: Prospect[] = [];
export const PROSPECT_ACTIVITIES: ProspectActivity[] = [];
export const FIELD_CHECKINS: FieldCheckIn[] = [];
export const WORK_DAYS: WorkDay[] = [];
export const ZONES: Zone[] = [];
export const SALES_TARGETS: SalesTarget[] = [];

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

export interface ProspectionData {
  prospects: Prospect[];
  prospectActivities: ProspectActivity[];
  checkIns: FieldCheckIn[];
  workDays: WorkDay[];
  zones: Zone[];
  salesTargets: SalesTarget[];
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

export function hydrateProspection(p: ProspectionData) {
  replace(PROSPECTS, p.prospects);
  replace(PROSPECT_ACTIVITIES, p.prospectActivities);
  replace(FIELD_CHECKINS, p.checkIns);
  replace(WORK_DAYS, p.workDays);
  replace(ZONES, p.zones);
  replace(SALES_TARGETS, p.salesTargets);
}

/** Vide toutes les données privées (déconnexion). Le catalogue reste. */
export function clearPrivate() {
  [AGENCIES, AGENTS, CLIENTS, OPERATIONS, VISITS, ALERTS, AUDIT, NOTIFICATIONS, MONTHLY_REVENUE,
    PROSPECTS, PROSPECT_ACTIVITIES, FIELD_CHECKINS, WORK_DAYS, ZONES, SALES_TARGETS].forEach((a) => a.splice(0));
}
