/**
 * Services métier — Business Logic Layer.
 * Inspiré Odoo : logique métier, workflows, validations, événements.
 */

import { deliveryRepository, deliveryRouteRepository, savTicketRepository, savActionRepository, inventoryCountRepository, purchaseOrderRepository, receptionRepository, notificationRepository } from '@/repositories';
import type { Delivery, DeliveryRoute, SavTicket, SavAction, InventoryCount, PurchaseOrder, Reception, Notification } from '@/types/assistant6';

// ---------------------------------------------------------------- Delivery Service

export class DeliveryService {
  /** Démarrer une livraison */
  static startDelivery(deliveryId: string, driverId: string): Delivery | null {
    const delivery = deliveryRepository.findById(deliveryId);
    if (!delivery) return null;

    // Validation : seul le livreur assigné peut démarrer
    if (delivery.driverId !== driverId) {
      throw new Error('Vous n\'êtes pas assigné à cette livraison');
    }

    // Validation : statut doit être 'a_livrer'
    if (delivery.status !== 'a_livrer') {
      throw new Error('Cette livraison ne peut pas être démarrée');
    }

    // Mise à jour
    const updated = deliveryRepository.update(deliveryId, {
      status: 'en_route',
      startedAt: new Date().toISOString(),
    });

    // Audit trail
    this.logAudit(deliveryId, 'status_change', 'status', 'a_livrer', 'en_route', `Livraison démarrée par ${driverId}`);

    return updated;
  }

  /** Confirmer une livraison réussie */
  static completeDelivery(
    deliveryId: string, 
    data: { signature: string; photo?: string; latitude?: number; longitude?: number }
  ): Delivery | null {
    const delivery = deliveryRepository.findById(deliveryId);
    if (!delivery) return null;

    // Validation : statut doit être 'en_route'
    if (delivery.status !== 'en_route') {
      throw new Error('La livraison doit être en route pour être confirmée');
    }

    // Validation : signature obligatoire
    if (!data.signature) {
      throw new Error('La signature du client est obligatoire');
    }

    // Mise à jour
    const updated = deliveryRepository.update(deliveryId, {
      status: 'livre',
      completedAt: new Date().toISOString(),
      signature: data.signature,
      photo: data.photo,
      latitude: data.latitude,
      longitude: data.longitude,
    });

    // Audit trail
    this.logAudit(deliveryId, 'status_change', 'status', 'en_route', 'livre', 'Livraison confirmée avec signature');

    // TODO: Mettre à jour le numéro de série comme vendu
    // TODO: Créer une notification pour le client

    return updated;
  }

  /** Déclarer un échec de livraison */
  static failDelivery(
    deliveryId: string, 
    data: { reason: string; note?: string; photo?: string; latitude?: number; longitude?: number }
  ): Delivery | null {
    const delivery = deliveryRepository.findById(deliveryId);
    if (!delivery) return null;

    // Validation : statut doit être 'en_route'
    if (delivery.status !== 'en_route') {
      throw new Error('La livraison doit être en route pour être marquée en échec');
    }

    // Validation : motif obligatoire
    if (!data.reason) {
      throw new Error('Le motif de l\'échec est obligatoire');
    }

    // Mise à jour
    const updated = deliveryRepository.update(deliveryId, {
      status: 'echec',
      completedAt: new Date().toISOString(),
      failureReason: data.reason as any,
      failureNote: data.note,
      photo: data.photo,
      latitude: data.latitude,
      longitude: data.longitude,
    });

    // Audit trail
    this.logAudit(deliveryId, 'status_change', 'status', 'en_route', 'echec', `Échec: ${data.reason}`);

    // TODO: Créer une notification pour le client
    // TODO: Planifier une nouvelle tentative

    return updated;
  }

  /** Créer une tournée pour un livreur */
  static createRoute(driverId: string, driverName: string, date: string, deliveryIds: string[]): DeliveryRoute {
    // Validation : toutes les livraisons doivent être 'a_livrer'
    const deliveries = deliveryIds.map(id => deliveryRepository.findById(id)).filter(Boolean);
    const invalidDeliveries = deliveries.filter(d => d!.status !== 'a_livrer');
    
    if (invalidDeliveries.length > 0) {
      throw new Error('Certaines livraisons ne sont pas disponibles');
    }

    // Créer la tournée
    const route = deliveryRouteRepository.create({
      driverId,
      driverName,
      date,
      deliveries: deliveryIds,
      status: 'planifiee',
      countryCode: 'TG' as any, // À déterminer
      createdBy: driverId,
      auditLog: [],
    });

    // Assigner les livraisons à la tournée
    deliveryIds.forEach(id => {
      deliveryRepository.update(id, { routeId: route.id });
    });

    return route;
  }

  /** Statistiques de livraison */
  static getStats(driverId?: string): {
    total: number;
    a_livrer: number;
    en_route: number;
    livre: number;
    echec: number;
    completionRate: number;
  } {
    const deliveries = driverId 
      ? deliveryRepository.findByDriver(driverId)
      : deliveryRepository.findAll();

    const stats = {
      total: deliveries.length,
      a_livrer: deliveries.filter(d => d.status === 'a_livrer').length,
      en_route: deliveries.filter(d => d.status === 'en_route').length,
      livre: deliveries.filter(d => d.status === 'livre').length,
      echec: deliveries.filter(d => d.status === 'echec').length,
      completionRate: 0,
    };

    const completed = stats.livre + stats.echec;
    stats.completionRate = completed > 0 ? Math.round((stats.livre / completed) * 100) : 0;

    return stats;
  }

  // ---------------------------------------------------------------- Audit

  private static logAudit(
    entityId: string, 
    action: string, 
    field?: string, 
    oldValue?: any, 
    newValue?: any, 
    reason?: string
  ) {
    // TODO: Implémenter l'audit trail complet
    console.log(`[AUDIT] ${entityId}: ${action} ${field} ${oldValue} → ${newValue} (${reason})`);
  }
}

// ---------------------------------------------------------------- SAV Service

export class SavService {
  /** Créer un ticket SAV */
  static createTicket(data: {
    clientId: string;
    clientName: string;
    clientPhone: string;
    serialNumberId: string;
    serialValue: string;
    itemId: string;
    itemName: string;
    category: string;
    description: string;
    photos?: string[];
    countryCode: string;
  }): SavTicket {
    // Validation : description obligatoire
    if (!data.description || data.description.trim().length < 10) {
      throw new Error('La description doit contenir au moins 10 caractères');
    }

    // Validation : numéro de série requis
    if (!data.serialNumberId) {
      throw new Error('Le numéro de série est obligatoire');
    }

    // Créer le ticket
    const ticket = savTicketRepository.create({
      ref: `SAV-${new Date().getFullYear()}-${String(savTicketRepository.count() + 1).padStart(3, '0')}`,
      clientId: data.clientId,
      clientName: data.clientName,
      clientPhone: data.clientPhone,
      serialNumberId: data.serialNumberId,
      serialValue: data.serialValue,
      itemId: data.itemId,
      itemName: data.itemName,
      status: 'ouvert',
      category: data.category as any,
      description: data.description,
      photos: data.photos,
      warranty: true, // À déterminer selon la date d'achat
      openedAt: new Date().toISOString(),
      priority: 'normale',
      countryCode: data.countryCode as any,
      createdBy: data.clientId,
      auditLog: [],
    });

    // Créer l'action de création
    savActionRepository.create({
      ticketId: ticket.id,
      type: 'creation',
      userName: 'Client',
      note: 'Ticket créé par le client via l\'application',
      countryCode: data.countryCode as any,
      createdBy: data.clientId,
    });

    // TODO: Envoyer une notification de confirmation

    return ticket;
  }

  /** Mettre à jour le statut d'un ticket */
  static updateStatus(ticketId: string, status: string, userId: string, note?: string): SavTicket | null {
    const ticket = savTicketRepository.findById(ticketId);
    if (!ticket) return null;

    // Validation : transitions de statut autorisées
    const validTransitions: Record<string, string[]> = {
      ouvert: ['diagnostic', 'clos'],
      diagnostic: ['en_reparation', 'echange', 'clos'],
      en_reparation: ['echange', 'clos'],
      echange: ['clos'],
      clos: [],
    };

    if (!validTransitions[ticket.status]?.includes(status)) {
      throw new Error(`Transition de ${ticket.status} vers ${status} non autorisée`);
    }

    // Mise à jour
    const updateData: any = { status };
    const now = new Date().toISOString();
    
    if (status === 'diagnostic') updateData.diagnosedAt = now;
    if (status === 'en_reparation') updateData.resolvedAt = now;
    if (status === 'clos') updateData.closedAt = now;

    const updated = savTicketRepository.update(ticketId, updateData);

    // Créer l'action
    savActionRepository.create({
      ticketId,
      type: status === 'diagnostic' ? 'diagnostic' : status === 'en_reparation' ? 'reparation' : 'message',
      userName: 'Agent SAV',
      note: note || `Statut changé vers ${status}`,
      countryCode: ticket.countryCode,
      createdBy: userId,
    });

    return updated;
  }

  /** Ajouter une action à un ticket */
  static addAction(ticketId: string, action: {
    type: string;
    note: string;
    userId: string;
    userName: string;
    attachments?: string[];
  }): SavAction {
    const ticket = savTicketRepository.findById(ticketId);
    if (!ticket) throw new Error('Ticket non trouvé');

    // Validation : note obligatoire
    if (!action.note || action.note.trim().length === 0) {
      throw new Error('La note est obligatoire');
    }

    return savActionRepository.create({
      ticketId,
      type: action.type as any,
      userId: action.userId,
      userName: action.userName,
      note: action.note,
      attachments: action.attachments,
      countryCode: ticket.countryCode,
      createdBy: action.userId,
    });
  }

  /** Assigner un ticket à un technicien */
  static assignTicket(ticketId: string, technicianId: string, technicianName: string, assignedBy: string): SavTicket | null {
    const ticket = savTicketRepository.findById(ticketId);
    if (!ticket) return null;

    // Validation : ticket doit être ouvert ou en diagnostic
    if (!['ouvert', 'diagnostic'].includes(ticket.status)) {
      throw new Error('Ce ticket ne peut pas être assigné');
    }

    const updated = savTicketRepository.update(ticketId, {
      assignedTo: technicianId,
      assignedToName: technicianName,
    });

    // Créer l'action
    savActionRepository.create({
      ticketId,
      type: 'message',
      userName: 'System',
      note: `Ticket assigné à ${technicianName}`,
      countryCode: ticket.countryCode,
      createdBy: assignedBy,
    });

    return updated;
  }

  /** Statistiques SAV */
  static getStats(countryCode?: string): {
    total: number;
    ouvert: number;
    diagnostic: number;
    en_reparation: number;
    echange: number;
    clos: number;
    overdue: number;
    avgResolutionTime: number;
  } {
    let tickets = savTicketRepository.findAll();
    if (countryCode) {
      tickets = tickets.filter(t => t.countryCode === countryCode);
    }

    const stats = {
      total: tickets.length,
      ouvert: tickets.filter(t => t.status === 'ouvert').length,
      diagnostic: tickets.filter(t => t.status === 'diagnostic').length,
      en_reparation: tickets.filter(t => t.status === 'en_reparation').length,
      echange: tickets.filter(t => t.status === 'echange').length,
      clos: tickets.filter(t => t.status === 'clos').length,
      overdue: tickets.filter(t => {
        if (t.status === 'clos' || !t.slaDeadline) return false;
        return new Date(t.slaDeadline) < new Date();
      }).length,
      avgResolutionTime: 0,
    };

    // Calcul du temps moyen de résolution
    const closedTickets = tickets.filter(t => t.status === 'clos' && t.closedAt);
    if (closedTickets.length > 0) {
      const totalDays = closedTickets.reduce((sum, t) => {
        const opened = new Date(t.openedAt).getTime();
        const closed = new Date(t.closedAt!).getTime();
        return sum + (closed - opened) / (1000 * 60 * 60 * 24);
      }, 0);
      stats.avgResolutionTime = Math.round(totalDays / closedTickets.length);
    }

    return stats;
  }
}

// ---------------------------------------------------------------- Inventory Service

export class InventoryService {
  /** Démarrer un inventaire */
  static startInventory(inventoryId: string, _userId: string): InventoryCount | null {
    const inventory = inventoryCountRepository.findById(inventoryId);
    if (!inventory) return null;

    if (inventory.status !== 'planifie') {
      throw new Error('Cet inventaire ne peut pas être démarré');
    }

    return inventoryCountRepository.update(inventoryId, {
      status: 'en_cours',
      startedAt: new Date().toISOString(),
    });
  }

  /** Enregistrer un comptage (comptage à l'aveugle) */
  static recordCount(
    inventoryId: string, 
    lineId: string, 
    countedQty: number, 
    userId: string
  ): boolean {
    const inventory = inventoryCountRepository.findById(inventoryId);
    if (!inventory) return false;

    if (inventory.status !== 'en_cours') {
      throw new Error('L\'inventaire n\'est pas en cours');
    }

    const line = inventory.lines.find(l => l.id === lineId);
    if (!line) return false;

    // Mise à jour de la ligne
    line.countedQty = countedQty;
    line.status = 'compte';
    line.countedBy = userId;
    line.countedAt = new Date().toISOString();

    // Calcul de l'écart
    line.variance = countedQty - line.expectedQty;
    if (line.variance !== 0) {
      line.status = 'ecart';
    }

    // Mettre à jour les totaux
    inventory.totalCounted = inventory.lines.filter(l => l.countedQty !== undefined).length;
    inventory.totalVariance = inventory.lines.reduce((sum, l) => sum + (l.variance || 0), 0);

    return true;
  }

  /** Valider un inventaire */
  static validateInventory(inventoryId: string, userId: string, _reason?: string): InventoryCount | null {
    const inventory = inventoryCountRepository.findById(inventoryId);
    if (!inventory) return null;

    if (inventory.status !== 'en_cours') {
      throw new Error('L\'inventaire doit être en cours pour être validé');
    }

    // Validation : tous les articles doivent être comptés
    const uncounted = inventory.lines.filter(l => l.countedQty === undefined);
    if (uncounted.length > 0) {
      throw new Error(`${uncounted.length} articles n'ont pas été comptés`);
    }

    return inventoryCountRepository.update(inventoryId, {
      status: 'valide',
      completedAt: new Date().toISOString(),
      validatedBy: userId,
      validatedAt: new Date().toISOString(),
    });
  }
}

// ---------------------------------------------------------------- Purchase Order Service

export class PurchaseOrderService {
  /** Créer un bon de commande */
  static createOrder(data: {
    supplierId: string;
    supplierName: string;
    warehouseId: string;
    expectedDate: string;
    lines: Array<{
      stockItemId: string;
      itemName: string;
      quantity: number;
      unitCost: number;
    }>;
    countryCode: string;
  }): PurchaseOrder {
    const totalAmount = data.lines.reduce((sum, l) => sum + (l.quantity * l.unitCost), 0);

    return purchaseOrderRepository.create({
      ref: `BC-${new Date().getFullYear()}-${String(purchaseOrderRepository.count() + 1).padStart(3, '0')}`,
      supplierId: data.supplierId,
      supplierName: data.supplierName,
      warehouseId: data.warehouseId,
      status: 'brouillon',
      expectedDate: data.expectedDate,
      lines: data.lines.map((l, index) => ({
        id: `line-${Date.now()}-${index}`,
        createdAt: new Date().toISOString(),
        orderId: '', // Sera rempli après création
        stockItemId: l.stockItemId,
        itemName: l.itemName,
        quantityOrdered: l.quantity,
        quantityReceived: 0,
        unitCost: l.unitCost,
        hasSerial: false,
        hasLots: false,
        trackExpiry: false,
        countryCode: data.countryCode as any,
        createdBy: 'system',
      })),
      totalAmount,
      currency: 'XOF',
      countryCode: data.countryCode as any,
      createdBy: 'system',
      auditLog: [],
    });
  }

  /** Marquer un bon de commande comme envoyé */
  static sendOrder(orderId: string, _userId: string): PurchaseOrder | null {
    const order = purchaseOrderRepository.findById(orderId);
    if (!order) return null;

    if (order.status !== 'brouillon') {
      throw new Error('Seul un brouillon peut être envoyé');
    }

    return purchaseOrderRepository.update(orderId, { status: 'envoye' });
  }

  /** Enregistrer une réception partielle */
  static recordPartialReception(orderId: string, data: {
    lines: Array<{
      orderLineId: string;
      quantityReceived: number;
      condition: string;
    }>;
    warehouseId: string;
    userId: string;
  }): Reception {
    const order = purchaseOrderRepository.findById(orderId);
    if (!order) throw new Error('Bon de commande non trouvé');

    // Créer la réception
    const reception = receptionRepository.create({
      orderId,
      orderRef: order.ref,
      warehouseId: data.warehouseId,
      status: 'en_cours',
      receivedAt: new Date().toISOString(),
      receivedBy: data.userId,
      lines: data.lines.map((l, index) => ({
        id: `reception-line-${Date.now()}-${index}`,
        createdAt: new Date().toISOString(),
        receptionId: '',
        orderLineId: l.orderLineId,
        stockItemId: '',
        itemName: '',
        quantityExpected: 0,
        quantityReceived: l.quantityReceived,
        condition: l.condition as any,
        countryCode: order.countryCode,
        createdBy: data.userId,
      })),
      countryCode: order.countryCode,
      createdBy: data.userId,
      auditLog: [],
    });

    // Mettre à jour les quantités reçues dans le bon de commande
    data.lines.forEach(line => {
      const orderLine = order.lines.find(l => l.id === line.orderLineId);
      if (orderLine) {
        orderLine.quantityReceived += line.quantityReceived;
      }
    });

    // Vérifier si réception complète
    const allReceived = order.lines.every(l => l.quantityReceived >= l.quantityOrdered);
    purchaseOrderRepository.update(orderId, {
      status: allReceived ? 'recu' : 'recu_partiellement',
      receivedDate: allReceived ? new Date().toISOString() : undefined,
    });

    return reception;
  }
}

// ---------------------------------------------------------------- Notification Service

export class NotificationService {
  /** Créer une notification */
  static createNotification(data: {
    userId: string;
    userName: string;
    type: string;
    channel: string;
    title: string;
    message: string;
    countryCode: string;
    priority?: string;
    actionUrl?: string;
  }): Notification {
    return notificationRepository.create({
      userId: data.userId,
      userName: data.userName,
      type: data.type as any,
      channel: data.channel as any,
      title: data.title,
      message: data.message,
      status: 'non_lue',
      priority: (data.priority as any) || 'normale',
      actionUrl: data.actionUrl,
      countryCode: data.countryCode as any,
      createdBy: data.userId,
    });
  }

  /** Marquer comme lue */
  static markAsRead(notificationId: string): Notification | null {
    return notificationRepository.markAsRead(notificationId);
  }

  /** Marquer toutes comme lues */
  static markAllAsRead(userId: string): number {
    return notificationRepository.markAllAsRead(userId);
  }

  /** Envoyer une notification par SMS (mock) */
  static async sendSMS(phone: string, message: string): Promise<boolean> {
    // TODO: Intégrer avec le provider SMS
    console.log(`[SMS] ${phone}: ${message}`);
    return true;
  }

  /** Envoyer une notification par WhatsApp (mock) */
  static async sendWhatsApp(phone: string, message: string): Promise<boolean> {
    // TODO: Intégrer avec l'API WhatsApp
    console.log(`[WhatsApp] ${phone}: ${message}`);
    return true;
  }
}

// ---------------------------------------------------------------- Services modules BRICE (ENC, REC, CPT, RH)
export {
  PaymentService,
  PaymentProofService,
  MobileMoneyService,
  ReceiptService,
  CommercialQRService,
} from './enc';
export {
  ReminderRuleService,
  OverdueCaseService,
  PaymentPromiseService,
  PenaltyService,
  ClaimService,
  ClaimEventService,
} from './rec';
export {
  AccountService,
  JournalService,
  MoveService,
  InvoiceService,
  FiscalYearService,
  TaxService,
  BankAccountService,
  ReconciliationService,
  AssetService,
  ExchangeRateService,
} from './cpt';
export {
  EmployeeService,
  OrgUnitService,
  PositionService,
  LeaveRequestService,
  LeaveTypeService,
  LeaveBalanceService,
  CareerEventService,
  AttendanceService,
  PayslipService,
  PayrollRunService,
  CommissionService,
} from './rh';
