import type { ScreenDef } from '@/screens';

export const INSTALLMENT_SCREENS: ScreenDef[] = [
  { n: 64, path: '/client/produit/1/paiement', title: 'Choix du mode de paiement', profile: 'Client', section: 'L, M' },
  { n: 65, path: '/client/produit/1/simulateur', title: "Simulateur d'échéancier", profile: 'Client', section: 'L' },
  { n: 66, path: '/client/produit/1/contrat', title: "Contrat d'échéancier", profile: 'Client', section: 'L' },
  { n: 67, path: '/client/echeancier', title: 'Mon échéancier', profile: 'Client', section: 'L' },
];
