import type { CountryCode } from '@/types/domain';

export type ProspectStage = 'nouveau' | 'contacte' | 'interesse' | 'negociation' | 'converti' | 'perdu';
export type Heat = 'froid' | 'tiede' | 'chaud';

export interface Prospect {
  id: string; name: string; phone: string; district: string; city: string; country: CountryCode;
  agent: string; agency: string; stage: ProspectStage; heat: Heat; source: string; product: string;
  estimatedAmount: number; action: string; actionDate: string; daysWithoutAction: number; zone: string;
}

const data: Prospect[] = [
  { id: 'p1', name: 'Kossi Amegbor', phone: '+22890112233', district: 'Bè', city: 'Lomé', country: 'TG', agent: 'Afi Mensah', agency: 'Agence Bè', stage: 'negociation', heat: 'chaud', source: 'Porte-à-porte', product: 'Réfrigérateur', estimatedAmount: 145000, action: 'Relancer après le devis', actionDate: '2026-12-11', daysWithoutAction: 1, zone: 'Centre' },
  { id: 'p2', name: 'Aïssata Traoré', phone: '+22377001234', district: 'Hamdallaye', city: 'Bamako', country: 'ML', agent: 'Moussa Keïta', agency: 'Agence Hamdallaye', stage: 'interesse', heat: 'chaud', source: 'Recommandation client', product: 'Télévision', estimatedAmount: 85000, action: 'Envoyer l’échéancier', actionDate: '2026-12-12', daysWithoutAction: 0, zone: 'Nord' },
  { id: 'p3', name: 'Moussa Issoufou', phone: '+22790001122', district: 'Plateau', city: 'Niamey', country: 'NE', agent: 'Fatou Ibrahim', agency: 'Agence Plateau', stage: 'contacte', heat: 'tiede', source: 'Marché', product: 'Moto', estimatedAmount: 425000, action: 'Premier échange', actionDate: '2026-12-13', daysWithoutAction: 2, zone: 'Centre' },
  { id: 'p4', name: 'Kossiwa Agbeko', phone: '+22890223344', district: 'Tokoin', city: 'Lomé', country: 'TG', agent: 'Afi Mensah', agency: 'Agence Tokoin', stage: 'nouveau', heat: 'froid', source: 'Événement', product: 'Climatiseur', estimatedAmount: 110000, action: 'Prise de contact', actionDate: '2026-12-14', daysWithoutAction: 0, zone: 'Ouest' },
  { id: 'p5', name: 'Bintou Diallo', phone: '+22376002233', district: 'Hamdallaye II', city: 'Bamako', country: 'ML', agent: 'Amadou Camara', agency: 'Agence Hamdallaye', stage: 'perdu', heat: 'froid', source: 'Appel entrant', product: 'Sofa', estimatedAmount: 65000, action: 'Motif : prix', actionDate: '2026-12-10', daysWithoutAction: 0, zone: 'Est' },
];

export const prospects = (country: CountryCode | 'ALL') => data.filter((p) => country === 'ALL' || p.country === country);

export const STAGE_META: Record<ProspectStage, { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }> = {
  nouveau: { label: 'Nouveau', tone: 'info' },
  contacte: { label: 'Contacté', tone: 'warning' },
  interesse: { label: 'Intéressé', tone: 'warning' },
  negociation: { label: 'Négociation', tone: 'info' },
  converti: { label: 'Converti', tone: 'success' },
  perdu: { label: 'Perdu', tone: 'danger' },
};

export const HEAT_META: Record<Heat, { label: string; tone: 'danger' | 'warning' | 'neutral' }> = {
  chaud: { label: 'Chaud', tone: 'danger' }, tiede: { label: 'Tiède', tone: 'warning' }, froid: { label: 'Froid', tone: 'neutral' },
};

export const prospectAgents = [...new Set(data.map((p) => `${p.agent} · ${p.agency}`))].sort();
