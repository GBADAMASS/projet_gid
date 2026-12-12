/**
 * Validations métier — Business Validators.
 * Inspiré Odoo : validation des règles d'affaires avant exécution.
 */

import type { Delivery, SavTicket, InventoryCount, PurchaseOrder } from '@/types/assistant6';

// ---------------------------------------------------------------- Delivery Validators

export class DeliveryValidator {
  /** Valider le démarrage d'une livraison */
  static validateStart(delivery: Delivery, driverId: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (delivery.driverId !== driverId) {
      errors.push('Vous n\'êtes pas assigné à cette livraison');
    }

    if (delivery.status !== 'a_livrer') {
      errors.push('Cette livraison ne peut pas être démarrée (statut invalide)');
    }

    if (!delivery.address) {
      errors.push('L\'adresse de livraison est manquante');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider la confirmation d'une livraison */
  static validateComplete(delivery: Delivery, data: { signature?: string; photo?: string }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (delivery.status !== 'en_route') {
      errors.push('La livraison doit être en route pour être confirmée');
    }

    if (!data.signature) {
      errors.push('La signature du client est obligatoire');
    }

    // Validation du numéro de série si article avec IMEI
    if (delivery.serialNumberId && !delivery.serialValue) {
      errors.push('Le numéro de série doit être scanné');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider l'échec d'une livraison */
  static validateFail(delivery: Delivery, data: { reason?: string; note?: string }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (delivery.status !== 'en_route') {
      errors.push('La livraison doit être en route pour être marquée en échec');
    }

    if (!data.reason) {
      errors.push('Le motif de l\'échec est obligatoire');
    }

    if (data.reason === 'autre' && (!data.note || data.note.trim().length < 10)) {
      errors.push('Une note détaillée est requise pour le motif "autre"');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider la création d'une tournée */
  static validateRouteCreation(deliveryIds: string[], deliveries: Delivery[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (deliveryIds.length === 0) {
      errors.push('Au moins une livraison est requise');
    }

    const invalidDeliveries = deliveries.filter(d => d.status !== 'a_livrer');
    if (invalidDeliveries.length > 0) {
      errors.push(`${invalidDeliveries.length} livraisons ne sont pas disponibles`);
    }

    // Vérifier que toutes les livraisons sont du même pays
    const countries = new Set(deliveries.map(d => d.countryCode));
    if (countries.size > 1) {
      errors.push('Les livraisons doivent être du même pays');
    }

    return { valid: errors.length === 0, errors };
  }
}

// ---------------------------------------------------------------- SAV Validators

export class SavValidator {
  /** Valider la création d'un ticket SAV */
  static validateCreate(data: {
    serialNumberId?: string;
    category?: string;
    description?: string;
    clientId?: string;
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data.serialNumberId) {
      errors.push('Le numéro de série est obligatoire');
    }

    if (!data.category) {
      errors.push('La catégorie est obligatoire');
    }

    if (!data.description || data.description.trim().length < 10) {
      errors.push('La description doit contenir au moins 10 caractères');
    }

    if (!data.clientId) {
      errors.push('Le client est obligatoire');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider la transition de statut */
  static validateStatusTransition(currentStatus: string, newStatus: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    const validTransitions: Record<string, string[]> = {
      ouvert: ['diagnostic', 'clos'],
      diagnostic: ['en_reparation', 'echange', 'clos'],
      en_reparation: ['echange', 'clos'],
      echange: ['clos'],
      clos: [],
    };

    if (!validTransitions[currentStatus]?.includes(newStatus)) {
      errors.push(`Transition de ${currentStatus} vers ${newStatus} non autorisée`);
    }

    // Règles métier supplémentaires
    if (newStatus === 'en_reparation' && currentStatus !== 'diagnostic') {
      errors.push('Un diagnostic est requis avant la réparation');
    }

    if (newStatus === 'clos' && currentStatus === 'ouvert') {
      errors.push('Un ticket ouvert ne peut pas être clôturé directement');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider l'ajout d'une action */
  static validateAddAction(data: { type?: string; note?: string }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data.type) {
      errors.push('Le type d\'action est obligatoire');
    }

    if (!data.note || data.note.trim().length === 0) {
      errors.push('La note est obligatoire');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider l'assignation d'un ticket */
  static validateAssignment(ticket: SavTicket, technicianId: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!['ouvert', 'diagnostic'].includes(ticket.status)) {
      errors.push('Ce ticket ne peut pas être assigné');
    }

    if (!technicianId) {
      errors.push('Le technicien est obligatoire');
    }

    return { valid: errors.length === 0, errors };
  }
}

// ---------------------------------------------------------------- Inventory Validators

export class InventoryValidator {
  /** Valider le démarrage d'un inventaire */
  static validateStart(inventory: InventoryCount): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (inventory.status !== 'planifie') {
      errors.push('Cet inventaire ne peut pas être démarré');
    }

    if (inventory.lines.length === 0) {
      errors.push('L\'inventaire ne contient aucun article');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider l'enregistrement d'un comptage */
  static validateCount(inventory: InventoryCount, lineId: string, countedQty: number): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (inventory.status !== 'en_cours') {
      errors.push('L\'inventaire n\'est pas en cours');
    }

    const line = inventory.lines.find(l => l.id === lineId);
    if (!line) {
      errors.push('Ligne d\'inventaire non trouvée');
    }

    if (countedQty < 0) {
      errors.push('La quantité ne peut pas être négative');
    }

    if (!Number.isInteger(countedQty)) {
      errors.push('La quantité doit être un nombre entier');
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider la finalisation d'un inventaire */
  static validateFinalize(inventory: InventoryCount): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (inventory.status !== 'en_cours') {
      errors.push('L\'inventaire doit être en cours pour être finalisé');
    }

    const uncounted = inventory.lines.filter(l => l.countedQty === undefined);
    if (uncounted.length > 0) {
      errors.push(`${uncounted.length} articles n'ont pas été comptés`);
    }

    return { valid: errors.length === 0, errors };
  }
}

// ---------------------------------------------------------------- Purchase Order Validators

export class PurchaseOrderValidator {
  /** Valider la création d'un bon de commande */
  static validateCreate(data: {
    supplierId?: string;
    warehouseId?: string;
    expectedDate?: string;
    lines?: any[];
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!data.supplierId) {
      errors.push('Le fournisseur est obligatoire');
    }

    if (!data.warehouseId) {
      errors.push('L\'entrepôt est obligatoire');
    }

    if (!data.expectedDate) {
      errors.push('La date de livraison prévue est obligatoire');
    }

    if (!data.lines || data.lines.length === 0) {
      errors.push('Au moins un article est requis');
    }

    if (data.lines) {
      data.lines.forEach((line, index) => {
        if (!line.stockItemId) {
          errors.push(`Ligne ${index + 1}: article manquant`);
        }
        if (!line.quantity || line.quantity <= 0) {
          errors.push(`Ligne ${index + 1}: quantité invalide`);
        }
        if (!line.unitCost || line.unitCost < 0) {
          errors.push(`Ligne ${index + 1}: prix unitaire invalide`);
        }
      });
    }

    return { valid: errors.length === 0, errors };
  }

  /** Valider la réception d'un bon de commande */
  static validateReception(order: PurchaseOrder, data: {
    lines: Array<{ orderLineId: string; quantityReceived: number }>;
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (order.status !== 'envoye' && order.status !== 'recu_partiellement') {
      errors.push('Ce bon de commande ne peut pas être réceptionné');
    }

    data.lines.forEach(line => {
      const orderLine = order.lines.find(l => l.id === line.orderLineId);
      if (!orderLine) {
        errors.push(`Ligne ${line.orderLineId} non trouvée`);
      } else if (line.quantityReceived <= 0) {
        errors.push(`Quantité invalide pour ${orderLine.itemName}`);
      } else if (orderLine.quantityReceived + line.quantityReceived > orderLine.quantityOrdered) {
        errors.push(`Quantité supérieure à la commande pour ${orderLine.itemName}`);
      }
    });

    return { valid: errors.length === 0, errors };
  }
}

// ---------------------------------------------------------------- Permissions Validators

export class PermissionValidator {
  /** Vérifier si un utilisateur peut effectuer une action */
  static canPerform(userRole: string, resource: string, action: string): boolean {
    // TODO: Implémenter la matrice de permissions complète
    const permissions: Record<string, string[]> = {
      livreur: ['delivery.read', 'delivery.update', 'delivery.complete'],
      magasinier: ['inventory.read', 'inventory.update', 'reception.create'],
      client: ['sav.create', 'sav.read', 'delivery.read'],
      admin: ['*'],
    };

    const userPerms = permissions[userRole] || [];
    const requiredPerm = `${resource}.${action}`;

    return userPerms.includes('*') || userPerms.includes(requiredPerm);
  }

  /** Vérifier si un utilisateur peut accéder à une ressource */
  static canAccess(userRole: string, _resource: string, countryCode: string): boolean {
    // TODO: Implémenter l'isolation par pays
    const roleCountries: Record<string, string[]> = {
      livreur: ['TG'], // Exemple : livreur Togo uniquement
      magasinier: ['TG', 'NE', 'ML'],
      client: ['TG', 'NE', 'ML'],
      admin: ['TG', 'NE', 'ML'],
    };

    const allowedCountries = roleCountries[userRole] || [];
    return allowedCountries.includes(countryCode) || allowedCountries.includes('*');
  }
}
