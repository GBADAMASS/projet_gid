/**
 * Repositories pour l'assistant 6 — Livraison, SAV, Inventaire.
 * Pattern Odoo ORM : accès aux données avec relations et requêtes.
 */

import { BaseRepository } from './base.repository';
import type { Delivery, DeliveryRoute, SavTicket, SavAction, InventoryCount, PurchaseOrder, Reception, Notification } from '@/types/assistant6';

// Custom repository for LineEntity types
export class LineRepository<T extends { id: string; createdAt: string; countryCode: string; createdBy: string }> {
  protected data: T[] = [];

  findAll(options?: any): T[] {
    let result = [...this.data];
    if (options?.where) {
      result = result.filter(item => this.matchesWhere(item, options.where));
    }
    return result;
  }

  findById(id: string): T | undefined {
    return this.data.find(item => item.id === id);
  }

  create(data: Omit<T, 'id' | 'createdAt'>): T {
    const entity = {
      ...data,
      id: `line-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
    } as T;
    this.data.push(entity);
    return entity;
  }

  protected matchesWhere(item: T, where: Record<string, any>): boolean {
    for (const [key, value] of Object.entries(where)) {
      if ((item as any)[key] !== value) return false;
    }
    return true;
  }
}

// ---------------------------------------------------------------- Delivery Repository

export class DeliveryRepository extends BaseRepository<Delivery> {
  protected data: Delivery[] = [];

  /** Récupérer les livraisons d'un livreur */
  findByDriver(driverId: string, options?: any): Delivery[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, driverId },
    });
  }

  /** Récupérer les livraisons par statut */
  findByStatus(status: string, options?: any): Delivery[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status },
    });
  }

  /** Récupérer les livraisons du jour */
  findToday(options?: any): Delivery[] {
    const today = new Date().toISOString().split('T')[0];
    return this.findAll({
      ...options,
      where: { ...options?.where, scheduledAt: { $gte: today } },
    });
  }

  /** Récupérer les livraisons en attente */
  findPending(options?: any): Delivery[] {
    return this.findByStatus('a_livrer', options);
  }

  /** Récupérer les livraisons terminées */
  findCompleted(options?: any): Delivery[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: { $in: ['livre', 'echec'] } },
    });
  }
}

export class DeliveryRouteRepository extends BaseRepository<DeliveryRoute> {
  protected data: DeliveryRoute[] = [];

  /** Récupérer les tournées d'un livreur */
  findByDriver(driverId: string, options?: any): DeliveryRoute[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, driverId },
    });
  }

  /** Récupérer les tournées du jour */
  findToday(options?: any): DeliveryRoute[] {
    const today = new Date().toISOString().split('T')[0];
    return this.findAll({
      ...options,
      where: { ...options?.where, date: today },
    });
  }

  /** Récupérer les tournées actives */
  findActive(options?: any): DeliveryRoute[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: { $in: ['en_cours', 'planifiee'] } },
    });
  }
}

// ---------------------------------------------------------------- SAV Repository

export class SavTicketRepository extends BaseRepository<SavTicket> {
  protected data: SavTicket[] = [];

  /** Récupérer les tickets d'un client */
  findByClient(clientId: string, options?: any): SavTicket[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, clientId },
    });
  }

  /** Récupérer les tickets par statut */
  findByStatus(status: string, options?: any): SavTicket[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status },
    });
  }

  /** Récupérer les tickets ouverts */
  findOpen(options?: any): SavTicket[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: { $ne: 'clos' } },
    });
  }

  /** Récupérer les tickets en retard (SLA) */
  findOverdue(options?: any): SavTicket[] {
    const now = new Date().toISOString();
    return this.findAll({
      ...options,
      where: {
        ...options?.where,
        status: { $ne: 'clos' },
        slaDeadline: { $lt: now },
      },
    });
  }

  /** Récupérer les tickets par priorité */
  findByPriority(priority: string, options?: any): SavTicket[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, priority },
    });
  }

  /** Récupérer les tickets par catégorie */
  findByCategory(category: string, options?: any): SavTicket[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, category },
    });
  }
}

export class SavActionRepository extends LineRepository<SavAction> {
  /** Récupérer les actions d'un ticket */
  findByTicket(ticketId: string): SavAction[] {
    return this.findAll({ where: { ticketId } });
  }

  /** Récupérer les actions par type */
  findByType(type: string): SavAction[] {
    return this.findAll({ where: { type } });
  }
}

// ---------------------------------------------------------------- Inventory Repository

export class InventoryCountRepository extends BaseRepository<InventoryCount> {
  protected data: InventoryCount[] = [];

  /** Récupérer les inventaires par entrepôt */
  findByWarehouse(warehouseId: string, options?: any): InventoryCount[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, warehouseId },
    });
  }

  /** Récupérer les inventaires en cours */
  findInProgress(options?: any): InventoryCount[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: 'en_cours' },
    });
  }

  /** Récupérer les inventaires à valider */
  findPendingValidation(options?: any): InventoryCount[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: 'en_validation' },
    });
  }

  /** Récupérer les inventaires par type */
  findByType(type: string, options?: any): InventoryCount[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, type },
    });
  }
}

export class InventoryLineRepository extends LineRepository<InventoryCount['lines'][0]> {
  // Inherits from LineRepository for LineEntity types
}

// ---------------------------------------------------------------- Purchase Order Repository

export class PurchaseOrderRepository extends BaseRepository<PurchaseOrder> {
  protected data: PurchaseOrder[] = [];

  /** Récupérer les bons de commande par fournisseur */
  findBySupplier(supplierId: string, options?: any): PurchaseOrder[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, supplierId },
    });
  }

  /** Récupérer les bons de commande par statut */
  findByStatus(status: string, options?: any): PurchaseOrder[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status },
    });
  }

  /** Récupérer les bons de commande en attente de réception */
  findPendingReception(options?: any): PurchaseOrder[] {
    return this.findAll({
      ...options,
      where: {
        ...options?.where,
        status: { $in: ['envoye', 'recu_partiellement'] },
      },
    });
  }
}

// ---------------------------------------------------------------- Reception Repository

export class ReceptionRepository extends BaseRepository<Reception> {
  protected data: Reception[] = [];

  /** Récupérer les réceptions par bon de commande */
  findByOrder(orderId: string, options?: any): Reception[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, orderId },
    });
  }

  /** Récupérer les réceptions par entrepôt */
  findByWarehouse(warehouseId: string, options?: any): Reception[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, warehouseId },
    });
  }

  /** Récupérer les réceptions en cours */
  findInProgress(options?: any): Reception[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, status: 'en_cours' },
    });
  }
}

// ---------------------------------------------------------------- Notification Repository

export class NotificationRepository extends BaseRepository<Notification> {
  protected data: Notification[] = [];

  /** Récupérer les notifications d'un utilisateur */
  findByUser(userId: string, options?: any): Notification[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, userId },
      orderBy: 'createdAt',
      order: 'desc',
    });
  }

  /** Récupérer les notifications non lues */
  findUnread(userId: string, options?: any): Notification[] {
    return this.findAll({
      ...options,
      where: {
        ...options?.where,
        userId,
        status: 'non_lue',
      },
      orderBy: 'createdAt',
      order: 'desc',
    });
  }

  /** Récupérer les notifications par type */
  findByType(type: string, options?: any): Notification[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, type },
    });
  }

  /** Récupérer les notifications par canal */
  findByChannel(channel: string, options?: any): Notification[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, channel },
    });
  }

  /** Marquer comme lue */
  markAsRead(id: string): Notification | null {
    return this.update(id, { 
      status: 'lue', 
      readAt: new Date().toISOString() 
    });
  }

  /** Marquer toutes comme lues pour un utilisateur */
  markAllAsRead(userId: string): number {
    const unread = this.findUnread(userId);
    unread.forEach(n => this.markAsRead(n.id));
    return unread.length;
  }
}

// ---------------------------------------------------------------- Export singleton instances

export const deliveryRepository = new DeliveryRepository();
export const deliveryRouteRepository = new DeliveryRouteRepository();
export const savTicketRepository = new SavTicketRepository();
export const savActionRepository = new SavActionRepository();
export const inventoryCountRepository = new InventoryCountRepository();
export const inventoryLineRepository = new InventoryLineRepository();
export const purchaseOrderRepository = new PurchaseOrderRepository();
export const receptionRepository = new ReceptionRepository();
export const notificationRepository = new NotificationRepository();
