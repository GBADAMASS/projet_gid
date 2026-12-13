/** Réglages communs des graphiques Recharts. */
import { currentTheme } from './theme';

/** Couleurs lues au rendu : les graphiques suivent le thème choisi dans Paramètres › Apparence. */
export const CHART_COLORS = {
  get TG() { return currentTheme().brand; },
  get NE() { return currentTheme().action; },
  get ML() { return currentTheme().accent; },
  declared: '#CBD5E1',
  get received() { return currentTheme().action; },
  validated: '#0F8442',
};
export const AXIS = { tick: { fontSize: 12, fill: '#64748B' }, axisLine: false, tickLine: false } as const;
export const GRID = { stroke: '#E2E8F0', strokeDasharray: '3 3', vertical: false } as const;
export const millions = (v: number) => `${(v / 1_000_000).toFixed(1).replace('.', ',')} M`;
