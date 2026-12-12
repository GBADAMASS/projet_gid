/**
 * Audit Trail — Journalisation de toutes les opérations sensibles.
 * Inspiré Odoo : traçabilité complète des modifications.
 */

import type { AuditEntry } from '@/types/assistant6';

export class AuditService {
  private static auditLog: AuditEntry[] = [];

  /** Enregistrer une entrée d'audit */
  static log(data: {
    entityId: string;
    entityType: string;
    action: AuditEntry['action'];
    userId: string;
    userName: string;
    field?: string;
    oldValue?: any;
    newValue?: any;
    reason?: string;
    metadata?: Record<string, any>;
  }): AuditEntry {
    const entry: AuditEntry = {
      id: this.generateId(),
      entityId: data.entityId,
      entityType: data.entityType,
      timestamp: new Date().toISOString(),
      userId: data.userId,
      userName: data.userName,
      action: data.action,
      field: data.field,
      oldValue: data.oldValue,
      newValue: data.newValue,
      reason: data.reason,
    };

    this.auditLog.push(entry);

    // TODO: Persister en base de données
    // TODO: Envoyer notification si action sensible

    console.log(`[AUDIT] ${entry.action} on ${data.entityType}:${data.entityId} by ${data.userName}`, {
      field: data.field,
      oldValue: data.oldValue,
      newValue: data.newValue,
      reason: data.reason,
    });

    return entry;
  }

  /** Récupérer l'historique d'une entité */
  static getHistory(entityId: string): AuditEntry[] {
    return this.auditLog
      .filter(entry => (entry as any).entityId === entityId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /** Récupérer les entrées par utilisateur */
  static getByUser(userId: string): AuditEntry[] {
    return this.auditLog
      .filter(entry => entry.userId === userId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /** Récupérer les entrées par action */
  static getByAction(action: AuditEntry['action']): AuditEntry[] {
    return this.auditLog
      .filter(entry => entry.action === action)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /** Récupérer les entrées par période */
  static getByPeriod(startDate: string, endDate: string): AuditEntry[] {
    return this.auditLog
      .filter(entry => {
        const date = new Date(entry.timestamp);
        return date >= new Date(startDate) && date <= new Date(endDate);
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /** Exporter l'audit trail */
  static exportToCSV(entityId?: string): string {
    const entries = entityId ? this.getHistory(entityId) : this.auditLog;
    
    const headers = ['ID', 'Timestamp', 'User', 'Action', 'Field', 'Old Value', 'New Value', 'Reason'];
    const rows = entries.map(entry => [
      entry.id,
      entry.timestamp,
      entry.userName,
      entry.action,
      entry.field || '',
      entry.oldValue !== undefined ? JSON.stringify(entry.oldValue) : '',
      entry.newValue !== undefined ? JSON.stringify(entry.newValue) : '',
      entry.reason || '',
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /** Nettoyer les anciennes entrées (rétention) */
  static cleanup(olderThanDays: number): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const beforeCount = this.auditLog.length;
    this.auditLog = this.auditLog.filter(entry => {
      const entryDate = new Date(entry.timestamp);
      return entryDate >= cutoffDate;
    });

    const deleted = beforeCount - this.auditLog.length;
    console.log(`[AUDIT] Cleaned up ${deleted} entries older than ${olderThanDays} days`);

    return deleted;
  }

  /** Vérifier si une action nécessite un motif */
  static requiresReason(action: AuditEntry['action'], field?: string): boolean {
    const sensitiveActions = ['delete', 'status_change', 'assign'];
    const sensitiveFields = ['status', 'assignedTo', 'price', 'quantity'];

    return sensitiveActions.includes(action) || 
           (field !== undefined && sensitiveFields.includes(field));
  }

  /** Valider qu'un motif est fourni pour les actions sensibles */
  static validateReason(action: AuditEntry['action'], reason?: string, field?: string): { valid: boolean; error?: string } {
    if (this.requiresReason(action, field) && (!reason || reason.trim().length === 0)) {
      return {
        valid: false,
        error: 'Un motif est obligatoire pour cette action',
      };
    }
    return { valid: true };
  }

  private static generateId(): string {
    return `audit-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ---------------------------------------------------------------- Audit Decorator

/** Décorateur pour logger automatiquement les appels de méthodes */
export function auditLog(entityType: string) {
  return function (_target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = function (...args: any[]) {
      const result = originalMethod.apply(this, args);

      // Logger l'appel
      AuditService.log({
        entityId: args[0] || 'unknown',
        entityType,
        action: 'update',
        userId: 'system',
        userName: 'System',
        field: propertyKey,
        newValue: result,
      });

      return result;
    };

    return descriptor;
  };
}

// ---------------------------------------------------------------- Audit Middleware

/** Middleware pour intercepter les mutations et logger */
export class AuditMiddleware {
  static intercept(entityType: string, action: AuditEntry['action']) {
    return function (entityId: string, data: any, userId: string, userName: string) {
      // Valider le motif si nécessaire
      const validation = AuditService.validateReason(action, data.reason, data.field);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      // Logger l'action
      AuditService.log({
        entityId,
        entityType,
        action,
        userId,
        userName,
        field: data.field,
        oldValue: data.oldValue,
        newValue: data.newValue,
        reason: data.reason,
      });

      return data;
    };
  }
}
