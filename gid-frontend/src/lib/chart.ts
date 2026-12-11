/** Réglages communs des graphiques Recharts. */
export const CHART_COLORS = {
  TG: '#1B365D', NE: '#2563EB', ML: '#93C5FD',
  declared: '#CBD5E1', received: '#2563EB', validated: '#0F8442',
};
export const AXIS = { tick: { fontSize: 12, fill: '#64748B' }, axisLine: false, tickLine: false } as const;
export const GRID = { stroke: '#E2E8F0', strokeDasharray: '3 3', vertical: false } as const;
export const millions = (v: number) => `${(v / 1_000_000).toFixed(1).replace('.', ',')} M`;
