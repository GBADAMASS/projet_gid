import {
  AlertTriangle, BarChart3, Bell, BookOpen, Building2, CalendarCheck, ClipboardCheck, ClipboardList, DatabaseBackup,
  FileBarChart, FileClock, Home, LayoutDashboard, ListChecks, MapPinned, Package, Receipt, Scale, ScrollText, Settings,
  ShieldCheck, ShoppingBag, TrendingUp, UserCog, UserPlus, Users, Wallet, Activity, Trophy, type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/types/domain';

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }
export interface NavGroup { title?: string; items: NavItem[] }

export const CLIENT_NAV: NavItem[] = [
  { to: '/client/catalogue', label: 'Catalogue', icon: ShoppingBag },
  { to: '/client/portefeuille', label: 'Portefeuille', icon: Wallet },
  { to: '/client/historique', label: 'Historique', icon: Receipt },
  { to: '/client/notifications', label: 'Notifications', icon: Bell },
];

export const AGENT_NAV: NavItem[] = [
  { to: '/agent', label: 'Ma journée', icon: Home, end: true },
  { to: '/agent/clients', label: 'Clients', icon: Users },
  { to: '/agent/clients/nouveau', label: 'Nouveau', icon: UserPlus },
  { to: '/agent/visites', label: 'Visites', icon: MapPinned },
  { to: '/agent/operations', label: 'Opérations', icon: ListChecks },
];

export const MAGASINIER_NAV: NavItem[] = [
  { to: '/magasinier/inventaire', label: 'Inventaire', icon: ClipboardCheck, end: true },
  { to: '/magasinier/reception', label: 'Réception', icon: Package },
  { to: '/magasinier/operations', label: 'Opérations', icon: ListChecks },
];

export const LIVREUR_NAV: NavItem[] = [
  { to: '/livreur/tournee', label: 'Ma tournée', icon: MapPinned, end: true },
  { to: '/livreur/operations', label: 'Opérations', icon: ListChecks },
];

const shared = {
  operations: { to: '/operations', label: 'Journal des opérations', icon: ScrollText },
  rapports: { to: '/rapports', label: 'Rapports', icon: FileBarChart },
  alertes: { to: '/alertes', label: 'Alertes & incidents', icon: AlertTriangle },
};

export const BACKOFFICE_NAV: Record<Exclude<Role, 'client' | 'agent' | 'magasinier' | 'livreur'>, NavGroup[]> = {
  comptable: [
    { title: 'Comptabilité', items: [
      { to: '/compta', label: 'Centre de traitement', icon: ClipboardCheck, end: true },
      { to: '/compta/journal', label: 'Journal des validations', icon: FileClock },
      { to: '/compta/rapprochement', label: 'Rapprochement de caisse', icon: Scale },
      { to: '/compta/analyse', label: 'Déclaré vs validé', icon: BarChart3 },
    ] },
    { title: 'Suivi', items: [shared.operations, shared.rapports] },
  ],
  superviseur: [
    { title: 'Supervision', items: [
      { to: '/supervision', label: 'Agents & agences', icon: Users, end: true },
      { to: '/supervision/non-visites', label: 'Clients non visités', icon: CalendarCheck },
      { to: '/supervision/activite', label: 'Connexions & activité', icon: Activity },
    ] },
    { title: 'Suivi', items: [shared.alertes, shared.operations] },
  ],
  direction: [
    { title: 'Pilotage', items: [
      { to: '/direction', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/direction/recettes', label: 'Recettes', icon: TrendingUp },
      { to: '/direction/performances', label: 'Performances', icon: Trophy },
      { to: '/direction/produits', label: 'Produits demandés', icon: Package },
    ] },
    { title: 'Suivi', items: [shared.alertes, shared.operations, shared.rapports,
      { to: '/supervision', label: 'Supervision terrain', icon: Users }] },
  ],
  admin: [
    { title: 'Pilotage', items: [{ to: '/direction', label: 'Tableau de bord', icon: LayoutDashboard, end: true }, shared.alertes, shared.rapports] },
    { title: 'Administration', items: [
      { to: '/admin/catalogue', label: 'Catalogue & prix', icon: BookOpen },
      { to: '/admin/clients', label: 'Dossiers clients', icon: ClipboardList },
      { to: '/admin/utilisateurs', label: 'Utilisateurs & accès', icon: UserCog },
      { to: '/admin/affectations', label: 'Agences & affectations', icon: Building2 },
      { to: '/admin/parametres', label: 'Paramètres', icon: Settings },
    ] },
    { title: 'Sécurité', items: [
      { to: '/securite/audit', label: "Journal d'audit", icon: ShieldCheck },
      { to: '/securite/sauvegardes', label: 'Sauvegardes', icon: DatabaseBackup },
    ] },
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  client: 'Client', agent: 'Agent commercial', comptable: 'Comptabilité',
  superviseur: 'Supervision', direction: 'Direction', admin: 'Administration centrale',
  magasinier: 'Magasinier', livreur: 'Livreur',
};
