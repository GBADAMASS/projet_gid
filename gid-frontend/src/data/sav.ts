/**
 * Module SAV — Couche de données (assistant 6).
 * Utilise les repositories et services pour l'accès aux données.
 */

import { savTicketRepository, savActionRepository } from '@/repositories';
import { SavService } from '@/services';
import type { SavTicket, SavAction, SavTicketStatus, SavCategory, SavActionType, SavPriority } from '@/types/assistant6';

// ---------------------------------------------------------------- Types réexportés pour compatibilité

export type { SavTicket, SavAction, SavTicketStatus, SavCategory, SavActionType, SavPriority };

// ---------------------------------------------------------------- Mock data initial (sera migré vers DB)

const MOCK_TICKETS: SavTicket[] = [
  {
    id: 'sav-1', ref: 'SAV-2026-001', countryCode: 'TG',
    clientId: 'cl-1', clientName: 'Kossi Amegbor', clientPhone: '+228 90 11 22 33',
    serialNumberId: 'sn-it-tg-phone-0', serialValue: 'SN3567000001',
    itemId: 'it-tg-phone', itemName: 'Samsung Galaxy A15 128 Go',
    status: 'diagnostic', category: 'ecran',
    description: 'Écran fissuré suite à une chute. Affichage partiel, tactile fonctionnel.',
    photos: ['ecran-fissure-1.jpg', 'ecran-fissure-2.jpg'],
    assignedTo: 'tech-1', assignedToName: 'Kofi Mensah',
    warranty: true, warrantyEnd: '2027-12-11',
    openedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    diagnosedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'haute',
    createdBy: 'cl-1', createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'sav-2', ref: 'SAV-2026-002', countryCode: 'NE',
    clientId: 'cl-2', clientName: 'Aïssata Traoré', clientPhone: '+227 90 11 22 33',
    serialNumberId: 'sn-it-ne-phone-0', serialValue: 'INFX40000001',
    itemId: 'it-ne-phone', itemName: 'Infinix Hot 40i 128 Go',
    status: 'en_reparation', category: 'batterie',
    description: 'Batterie se décharge très rapidement, ne tient pas 2h. Charge normale.',
    photos: ['batterie-usure.jpg'],
    diagnosis: 'Batterie défectueuse. Coût estimé : 12 000 FCFA.',
    resolution: 'Batterie remplacée, test en cours.',
    assignedTo: 'tech-2', assignedToName: 'Moussa Dan',
    warranty: true, warrantyEnd: '2027-12-15',
    openedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    diagnosedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'normale',
    createdBy: 'cl-2', createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'sav-3', ref: 'SAV-2026-003', countryCode: 'ML',
    clientId: 'cl-3', clientName: 'Moussa Issoufou', clientPhone: '+223 90 11 22 33',
    serialNumberId: 'sn-it-ml-phone-0', serialValue: 'TECNS20000001',
    itemId: 'it-ml-phone', itemName: 'Tecno Spark 20 256 Go',
    status: 'clos', category: 'audio',
    description: 'Haut-parleur grésillant. Remplacé sous garantie.',
    photos: ['haut-parleur-defaut.jpg'],
    diagnosis: 'Haut-parleur défectueux, remplacé.',
    resolution: 'Appareil réparé et retourné au client.',
    assignedTo: 'tech-3', assignedToName: 'Amadou Coulibaly',
    warranty: true, warrantyEnd: '2027-12-20',
    openedAt: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000).toISOString(),
    diagnosedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    closedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'basse',
    createdBy: 'cl-3', createdAt: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000).toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'sav-4', ref: 'SAV-2026-004', countryCode: 'TG',
    clientId: 'cl-4', clientName: 'Fatima Bamba', clientPhone: '+228 91 22 33 44',
    serialNumberId: 'sn-it-tg-tv-0', serialValue: 'TV43HD000001',
    itemId: 'it-tg-tv', itemName: 'TV LED 43" Full HD',
    status: 'ouvert', category: 'charge',
    description: 'Ne charge plus, câble testé fonctionne sur autre appareil.',
    photos: ['charge-port.jpg'],
    warranty: false, // Hors garantie
    openedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'normale',
    createdBy: 'cl-4', createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), syncStatus: 'synchronise', auditLog: [],
  },
  {
    id: 'sav-5', ref: 'SAV-2026-005', countryCode: 'TG',
    clientId: 'cl-5', clientName: 'Yao Mensah', clientPhone: '+228 92 33 44 55',
    serialNumberId: 'sn-it-tg-moto-0', serialValue: 'MOTO26000001',
    itemId: 'it-tg-moto', itemName: 'Moto TVS Apache RTR 160',
    status: 'ouvert', category: 'reseau',
    description: 'Clignotants ne fonctionnent plus. Phare avant intermittent.',
    photos: ['phare-clignotant.jpg'],
    warranty: true, warrantyEnd: '2027-11-20',
    openedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 'haute',
    createdBy: 'cl-5', createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), syncStatus: 'local', auditLog: [],
  },
];

const MOCK_ACTIONS: SavAction[] = [
  {
    id: 'act-1', ticketId: 'sav-1', type: 'creation',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'Client', note: 'Ticket créé par le client via l\'application',
    countryCode: 'TG', createdBy: 'cl-1',
  },
  {
    id: 'act-2', ticketId: 'sav-1', type: 'message',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'System', note: 'Notification envoyée au client : ticket reçu',
    countryCode: 'TG', createdBy: 'system',
  },
  {
    id: 'act-3', ticketId: 'sav-1', type: 'diagnostic',
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'Kofi Mensah', note: 'Diagnostic effectué : écran LCD fissuré, tactile fonctionnel. Prix remplacement : 45 000 FCFA',
    countryCode: 'TG', createdBy: 'tech-1',
  },
  {
    id: 'act-4', ticketId: 'sav-2', type: 'creation',
    createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'Client', note: 'Ticket créé par le client',
    countryCode: 'NE', createdBy: 'cl-2',
  },
  {
    id: 'act-5', ticketId: 'sav-2', type: 'diagnostic',
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'Moussa Dan', note: 'Diagnostic : batterie défectueuse. Devis : 12 000 FCFA',
    countryCode: 'NE', createdBy: 'tech-2',
  },
  {
    id: 'act-6', ticketId: 'sav-2', type: 'reparation',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    userName: 'Moussa Dan', note: 'Batterie remplacée, test en cours',
    countryCode: 'NE', createdBy: 'tech-2',
  },
];

// Initialiser les repositories avec les données mock
(savTicketRepository as any).data = MOCK_TICKETS;
(savActionRepository as any).data = MOCK_ACTIONS;

// Export pour compatibilité avec les pages existantes
export const SAV_TICKETS = MOCK_TICKETS;

// ---------------------------------------------------------------- Fonctions utilitaires (compatibilité)

export const ticketById = (id: string) => savTicketRepository.findById(id);
export const ticketsOfCountry = (countryCode: string) => savTicketRepository.findByCountry(countryCode);
export const ticketsByStatus = (status: SavTicketStatus) => savTicketRepository.findByStatus(status);
export const ticketsByCategory = (category: SavCategory) => savTicketRepository.findByCategory(category);
export const actionsOfTicket = (ticketId: string) => savActionRepository.findByTicket(ticketId);

export const openTickets = () => savTicketRepository.findOpen();
export const closedTickets = () => savTicketRepository.findByStatus('clos');
export const ticketsByPriority = (priority: SavPriority) => savTicketRepository.findByPriority(priority);
export const ticketStats = (countryCode?: string) => SavService.getStats(countryCode);

// ---------------------------------------------------------------- Labels

export const SAV_STATUS_LABELS: Record<SavTicketStatus, string> = {
  ouvert: 'Ouvert',
  diagnostic: 'Diagnostic',
  en_reparation: 'En réparation',
  echange: 'Échange',
  clos: 'Clos',
};

export const SAV_CATEGORY_LABELS: Record<SavCategory, string> = {
  ecran: 'Écran',
  batterie: 'Batterie',
  audio: 'Audio',
  charge: 'Charge',
  reseau: 'Réseau',
  autre: 'Autre',
};

export const SAV_PRIORITY_LABELS: Record<SavPriority, string> = {
  basse: 'Basse',
  normale: 'Normale',
  haute: 'Haute',
  urgente: 'Urgente',
};

export const SAV_ACTION_LABELS: Record<SavActionType, string> = {
  appel: 'Appel',
  visite: 'Visite',
  diagnostic: 'Diagnostic',
  reparation: 'Réparation',
  echange: 'Échange',
  message: 'Message',
  creation: 'Création',
};

// ---------------------------------------------------------------- Calcul délai

export const daysOpen = (ticket: SavTicket) => {
  const opened = new Date(ticket.openedAt);
  const now = new Date();
  return Math.floor((now.getTime() - opened.getTime()) / (1000 * 60 * 60 * 24));
};

export const isOverdue = (ticket: SavTicket) => {
  return daysOpen(ticket) > 7 && ticket.status !== 'clos';
};

// ---------------------------------------------------------------- Actions (utilisent les services)

export const updateTicketStatus = (id: string, status: SavTicketStatus, userId: string, note?: string) => {
  return SavService.updateStatus(id, status, userId, note);
};

export const createTicket = (data: {
  clientId: string;
  clientName: string;
  clientPhone: string;
  serialNumberId: string;
  serialValue: string;
  itemId: string;
  itemName: string;
  category: SavCategory;
  description: string;
  photos?: string[];
  countryCode: string;
}) => {
  return SavService.createTicket(data);
};

export const addAction = (ticketId: string, action: {
  type: SavActionType;
  note: string;
  userId: string;
  userName: string;
  attachments?: string[];
}) => {
  return SavService.addAction(ticketId, action);
};

export const assignTicket = (ticketId: string, technicianId: string, technicianName: string, assignedBy: string) => {
  return SavService.assignTicket(ticketId, technicianId, technicianName, assignedBy);
};
