/**
 * Registre des écrans du module K — Prospection mobile (écrans 50 à 56).
 * À fusionner dans src/screens.ts : ajouter 'Commercial' à l'union Profile
 * et insérer `...PROSPECTION_SCREENS` dans SCREENS.
 */
export interface ProspectionScreenDef {
  n: number;
  path: string;
  title: string;
  profile: 'Commercial';
  section: string;
}

export const PROSPECTION_SCREENS: ProspectionScreenDef[] = [
  { n: 50, path: '/prospection/tournee', title: 'Démarrer ma tournée', profile: 'Commercial', section: 'K' },
  { n: 51, path: '/prospection', title: 'Accueil commercial', profile: 'Commercial', section: 'K' },
  { n: 52, path: '/prospection/prospects/nouveau', title: 'Nouveau prospect (3 étapes)', profile: 'Commercial', section: 'K' },
  { n: 53, path: '/prospection/doublon', title: 'Alerte doublon', profile: 'Commercial', section: 'K' },
  { n: 54, path: '/prospection/prospects', title: 'Mes prospects', profile: 'Commercial', section: 'K' },
  { n: 55, path: '/prospection/prospects/p1', title: 'Fiche prospect', profile: 'Commercial', section: 'K' },
  { n: 56, path: '/prospection/prospects/p1/visite', title: 'Enregistrer une visite', profile: 'Commercial', section: 'K' },
];
