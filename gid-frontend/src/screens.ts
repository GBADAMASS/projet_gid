import { PROSPECTION_SCREENS } from '@/modules/prospection/registry';

/**
 * Registre des 49 écrans retenus — sert à l'index /ecrans et à la documentation (docs/SCREENS.md).
 * section = section du cahier de corrections (A à J).
 */
export type Profile = 'Accès' | 'Client' | 'Agent' | 'Commercial' | 'Comptabilité' | 'Supervision' | 'Direction' | 'Administration' | 'Sécurité';

export interface ScreenDef { n: number; path: string; title: string; profile: Profile; section: string }

export const SCREENS: ScreenDef[] = [
  { n: 1, path: '/', title: 'Lancement', profile: 'Accès', section: 'A' },
  { n: 2, path: '/pays', title: 'Choix du pays', profile: 'Accès', section: 'A, B' },
  { n: 3, path: '/inscription', title: 'Inscription — téléphone', profile: 'Accès', section: 'B' },
  { n: 4, path: '/verification', title: 'Vérification SMS / WhatsApp', profile: 'Accès', section: 'B' },
  { n: 5, path: '/rattachement', title: 'Rattachement au dossier existant', profile: 'Accès', section: 'D' },
  { n: 6, path: '/mot-de-passe', title: 'Création du mot de passe', profile: 'Accès', section: 'B, J' },
  { n: 7, path: '/connexion', title: 'Connexion (tous profils)', profile: 'Accès', section: 'B, J' },
  { n: 8, path: '/mot-de-passe-oublie', title: 'Mot de passe oublié', profile: 'Accès', section: 'J' },
  { n: 9, path: '/client/catalogue', title: 'Catalogue du pays', profile: 'Client', section: 'B' },
  { n: 10, path: '/client/produit/1', title: 'Détail article + intérêt', profile: 'Client', section: 'B' },
  { n: 11, path: '/client/portefeuille', title: 'Portefeuille', profile: 'Client', section: 'B' },
  { n: 12, path: '/client/historique', title: 'Historique des paiements', profile: 'Client', section: 'B' },
  { n: 13, path: '/client/recus/6', title: 'Détail du reçu', profile: 'Client', section: 'B, E' },
  { n: 14, path: '/client/notifications', title: 'Notifications', profile: 'Client', section: 'B, F' },
  { n: 15, path: '/client/recapitulatif', title: 'Récapitulatif mensuel', profile: 'Client', section: 'B' },
  { n: 16, path: '/client/profil', title: 'Profil', profile: 'Client', section: 'B' },
  { n: 17, path: '/agent', title: 'Ma journée', profile: 'Agent', section: 'C' },
  { n: 18, path: '/agent/clients', title: 'Mes clients', profile: 'Agent', section: 'C' },
  { n: 19, path: '/agent/clients/1', title: 'Dossier client (terrain)', profile: 'Agent', section: 'C, D' },
  { n: 20, path: '/agent/clients/nouveau', title: 'Nouveau client + doublon', profile: 'Agent', section: 'C, D' },
  { n: 21, path: '/agent/vente/article', title: 'Catégorie puis article', profile: 'Agent', section: 'C' },
  { n: 22, path: '/agent/paiement?client=1', title: 'Paiement + reçu physique', profile: 'Agent', section: 'C, E' },
  { n: 23, path: '/agent/operations', title: 'Mes opérations & synchro', profile: 'Agent', section: 'C, E' },
  { n: 24, path: '/agent/visites', title: 'Visites du jour + motifs', profile: 'Agent', section: 'C, G' },
  { n: 25, path: '/agent/cloture', title: 'Clôture de journée', profile: 'Agent', section: 'G' },
  { n: 26, path: '/compta', title: 'Centre de traitement', profile: 'Comptabilité', section: 'F' },
  { n: 27, path: '/compta/operations/1', title: 'Vérification & décision', profile: 'Comptabilité', section: 'F' },
  { n: 28, path: '/compta/journal', title: 'Journal des validations', profile: 'Comptabilité', section: 'F' },
  { n: 29, path: '/compta/rapprochement', title: 'Rapprochement de caisse', profile: 'Comptabilité', section: 'F' },
  { n: 30, path: '/compta/analyse', title: 'Déclaré vs validé', profile: 'Comptabilité', section: 'F, H' },
  { n: 31, path: '/supervision', title: 'Agents & agences', profile: 'Supervision', section: 'G' },
  { n: 32, path: '/supervision/non-visites', title: 'Clients non visités', profile: 'Supervision', section: 'G' },
  { n: 33, path: '/supervision/activite', title: 'Connexions & activité', profile: 'Supervision', section: 'G' },
  { n: 34, path: '/direction', title: 'Tableau de bord central', profile: 'Direction', section: 'H' },
  { n: 35, path: '/direction/recettes', title: 'Recettes', profile: 'Direction', section: 'H' },
  { n: 36, path: '/direction/performances', title: 'Performances agents & agences', profile: 'Direction', section: 'H' },
  { n: 37, path: '/direction/produits', title: 'Produits les plus demandés', profile: 'Direction', section: 'H' },
  { n: 38, path: '/operations', title: 'Journal des opérations', profile: 'Direction', section: 'E, H' },
  { n: 39, path: '/alertes', title: 'Alertes & incidents', profile: 'Direction', section: 'G, H' },
  { n: 40, path: '/rapports', title: 'Rapports & exports', profile: 'Direction', section: 'H, I' },
  { n: 41, path: '/admin/catalogue', title: 'Catalogue & prix par pays', profile: 'Administration', section: 'I' },
  { n: 42, path: '/admin/clients', title: 'Dossiers clients', profile: 'Administration', section: 'D' },
  { n: 43, path: '/admin/clients/1', title: 'Fiche dossier client', profile: 'Administration', section: 'D, E' },
  { n: 44, path: '/admin/utilisateurs', title: 'Utilisateurs & accès', profile: 'Administration', section: 'I, J' },
  { n: 45, path: '/admin/affectations', title: 'Agences & affectations', profile: 'Administration', section: 'I' },
  { n: 46, path: '/admin/parametres', title: 'Paramètres opérationnels', profile: 'Administration', section: 'I' },
  { n: 47, path: '/securite/audit', title: "Journal d'audit", profile: 'Sécurité', section: 'J' },
  { n: 48, path: '/securite/sauvegardes', title: 'Sauvegardes', profile: 'Sécurité', section: 'J' },
  { n: 49, path: '/securite/compte', title: 'Sécurité du compte', profile: 'Sécurité', section: 'J' },
  ...PROSPECTION_SCREENS.map((s) => ({ ...s, profile: 'Commercial' as Profile })),
];
