import {
  AlertTriangle, ArrowLeftRight, Banknote, BarChart3, Bell, BookOpen, Boxes, Building2, CalendarCheck, CalendarClock, ClipboardCheck, ClipboardList, DatabaseBackup,
  FileBarChart, FileClock, Home, LayoutDashboard, ListChecks, MapPinned, Package, PackageCheck, PackageOpen, Receipt, Scale, ScrollText, Settings,
  ShieldCheck, ShoppingBag, TrendingUp, UserCog, UserPlus, Users, Wallet, Activity, Trophy, Warehouse, type LucideIcon,
  Clock3, PhoneCall, Wrench, Map, KanbanSquare, Target,
} from 'lucide-react';
import type { Role } from '@/types/domain';

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }
export interface NavGroup { title?: string; items: NavItem[] }

export const CLIENT_NAV: NavItem[] = [
  { to: '/client/catalogue', label: 'Catalogue', icon: ShoppingBag },
  { to: '/client/portefeuille', label: 'Portefeuille', icon: Wallet },
  { to: '/client/echeancier', label: 'Échéancier', icon: CalendarClock },
  { to: '/client/historique', label: 'Historique', icon: Receipt },
  { to: '/client/notifications', label: 'Notifications', icon: Bell },
  { to: '/client/rappels', label: 'Rappels', icon: CalendarCheck },
  { to: '/client/sav/suivi', label: 'SAV', icon: Wrench },
];

export const AGENT_NAV: NavItem[] = [
  { to: '/agent', label: 'Ma journée', icon: Home, end: true },
  { to: '/agent/clients', label: 'Clients', icon: Users },
  { to: '/agent/clients/nouveau', label: 'Nouveau', icon: UserPlus },
  { to: '/agent/visites', label: 'Visites', icon: MapPinned },
  { to: '/agent/operations', label: 'Opérations', icon: ListChecks },
  { to: '/agent/retards', label: 'Retards', icon: AlertTriangle },
];

export const MAGASINIER_NAV: NavItem[] = [
  { to: '/magasinier/inventaire', label: 'Inventaire', icon: ClipboardCheck, end: true },
  { to: '/magasinier/reception', label: 'Réception', icon: Package },
];

export const LIVREUR_NAV: NavItem[] = [
  { to: '/livreur/tournee', label: 'Ma tournée', icon: MapPinned, end: true },
];

const shared = {
  operations: { to: '/operations', label: 'Journal des opérations', icon: ScrollText },
  rapports: { to: '/rapports', label: 'Rapports', icon: FileBarChart },
  alertes: { to: '/alertes', label: 'Alertes & incidents', icon: AlertTriangle },
};

/** Module M — stock avancé (écrans 79–86). */
const stockNav: NavGroup = {
  title: 'Stock',
  items: [
    { to: '/stock', label: 'Tableau de bord', icon: PackageCheck, end: true },
    { to: '/stock/articles', label: 'Articles', icon: Boxes },
    { to: '/stock/entrepots', label: 'Entrepôts', icon: Warehouse },
    { to: '/stock/mouvements', label: 'Mouvements', icon: PackageOpen },
    { to: '/stock/transferts', label: 'Transferts', icon: ArrowLeftRight },
    { to: '/stock/commandes', label: 'Commandes', icon: ClipboardList },
    { to: '/stock/inventaires', label: 'Inventaires', icon: ClipboardCheck },
  ],
};

export const BACKOFFICE_NAV: Record<Exclude<Role, 'client' | 'agent' | 'commercial' | 'magasinier' | 'livreur'>, NavGroup[]> = {
  comptable: [
    { title: 'Comptabilité', items: [
      { to: '/compta', label: 'Centre de traitement', icon: ClipboardCheck, end: true },
      { to: '/compta/journal', label: 'Journal des validations', icon: FileClock },
      { to: '/compta/rapprochement', label: 'Rapprochement de caisse', icon: Scale },
      { to: '/compta/analyse', label: 'Déclaré vs validé', icon: BarChart3 },
      { to: '/compta/retards', label: 'Balance âgée', icon: Clock3 },
      { to: '/compta/recouvrement', label: 'File de recouvrement', icon: PhoneCall },
      { to: '/compta/encours-echeances', label: 'Encours et échéances', icon: Wallet },
      { to: '/compta/echeanciers/PL-TG-0142', label: 'Détail échéancier', icon: CalendarCheck },
      { to: '/compta/recouvrement/REC-0241', label: 'Dossier recouvrement', icon: PhoneCall },
      { to: '/compta/commissions', label: 'Commissions', icon: Banknote },
    ] },
    stockNav,
    { title: 'Suivi', items: [shared.operations, shared.rapports] },
  ],
  superviseur: [
    { title: 'Supervision', items: [
      { to: '/supervision', label: 'Agents & agences', icon: Users, end: true },
      { to: '/supervision/non-visites', label: 'Clients non visités', icon: CalendarCheck },
      { to: '/supervision/activite', label: 'Connexions & activité', icon: Activity },
      { to: '/supervision/commerciaux', label: 'Traçabilité commerciaux', icon: MapPinned },
      { to: '/supervision/carte-terrain', label: 'Carte terrain', icon: Map },
      { to: '/supervision/fil-commercial', label: "Fil d'activité", icon: Activity },
      { to: '/supervision/pipeline', label: 'Pipeline prospects', icon: KanbanSquare },
      { to: '/supervision/objectifs', label: 'Objectifs', icon: Target },
      { to: '/supervision/classement', label: 'Classement', icon: Trophy },
      { to: '/supervision/zones', label: 'Zones', icon: MapPinned },
      { to: '/compta/recouvrement', label: 'File de recouvrement', icon: PhoneCall },
      { to: '/compta/commissions', label: 'Commissions', icon: Banknote },
    ] },
    { title: 'Stock', items: [
      { to: '/stock/mouvements', label: 'Journal des mouvements', icon: PackageOpen },
      { to: '/stock/transferts', label: 'Transferts', icon: ArrowLeftRight },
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
    stockNav,
    { title: 'Suivi', items: [shared.alertes, shared.operations, shared.rapports,
      { to: '/supervision', label: 'Supervision terrain', icon: Users },
      { to: '/supervision/commerciaux', label: 'Traçabilité commerciaux', icon: MapPinned },
      { to: '/supervision/pipeline', label: 'Pipeline prospects', icon: KanbanSquare },
      { to: '/supervision/classement', label: 'Classement', icon: Trophy }] },
  ],
  admin: [
    { title: 'Pilotage', items: [{ to: '/direction', label: 'Tableau de bord', icon: LayoutDashboard, end: true }, shared.alertes, shared.rapports,
      { to: '/supervision/commerciaux', label: 'Traçabilité commerciaux', icon: MapPinned },
      { to: '/supervision/pipeline', label: 'Pipeline prospects', icon: KanbanSquare },
      { to: '/supervision/classement', label: 'Classement', icon: Trophy }] },
    { title: 'Administration', items: [
      { to: '/admin/catalogue', label: 'Catalogue & prix', icon: BookOpen },
      { to: '/admin/plans-paiement', label: 'Plans de paiement', icon: CalendarCheck },
      { to: '/admin/clients', label: 'Dossiers clients', icon: ClipboardList },
      { to: '/admin/utilisateurs', label: 'Utilisateurs & accès', icon: UserCog },
      { to: '/admin/affectations', label: 'Agences & affectations', icon: Building2 },
      { to: '/admin/parametres', label: 'Paramètres', icon: Settings },
    ] },
    stockNav,
    { title: 'Sécurité', items: [
      { to: '/securite/audit', label: "Journal d'audit", icon: ShieldCheck },
      { to: '/securite/sauvegardes', label: 'Sauvegardes', icon: DatabaseBackup },
    ] },
    { title: 'Livraison & SAV', items: [
      { to: '/sav/tickets', label: 'Tickets SAV', icon: ClipboardList },
    ] },
  ],
  agent_recouvrement: [
    { title: 'Recouvrement', items: [
      { to: '/compta/recouvrement', label: 'File de recouvrement', icon: PhoneCall },
      { to: '/compta/retards', label: 'Balance âgée', icon: Clock3 },
    ] },
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  client: 'Client', agent: 'Agent commercial', comptable: 'Comptabilité',
  superviseur: 'Supervision', direction: 'Direction', admin: 'Administration centrale',
  commercial: 'Commercial', magasinier: 'Magasinier', livreur: 'Livreur', agent_recouvrement: 'Agent de recouvrement',
};
