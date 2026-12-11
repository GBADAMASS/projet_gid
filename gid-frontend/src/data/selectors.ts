/** Filtrage strict par pays (section A : isolation des données). */
import type { CountryScope, Purchase } from '@/types/domain';
import { AGENCIES, AGENTS, ALERTS, AUDIT, CLIENTS, OPERATIONS } from './store';

const inScope = (scope: CountryScope) => (x: { country: string }) => scope === 'ALL' || x.country === scope;

export const clientsIn = (s: CountryScope) => CLIENTS.filter(inScope(s));
export const operationsIn = (s: CountryScope) => OPERATIONS.filter(inScope(s));
export const agentsIn = (s: CountryScope) => AGENTS.filter(inScope(s));
export const agenciesIn = (s: CountryScope) => AGENCIES.filter(inScope(s));
export const alertsIn = (s: CountryScope) => ALERTS.filter(inScope(s));
export const auditIn = (s: CountryScope) => AUDIT.filter(inScope(s));

export const agentById = (id: string) => AGENTS.find((a) => a.id === id);
export const agencyById = (id: string) => AGENCIES.find((a) => a.id === id);

export const remaining = (p: Purchase) => p.price - p.paidValidated;
export const progress = (p: Purchase) => Math.round((p.paidValidated / p.price) * 100);
