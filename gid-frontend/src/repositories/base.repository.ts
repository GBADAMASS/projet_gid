/**
 * Repository de base — pattern Odoo ORM.
 * Gère l'accès aux données avec filtrage, tri, pagination.
 */

import type { BaseEntity } from '@/types/assistant6';

export interface QueryOptions {
  where?: Record<string, any>;
  orderBy?: string;
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
  include?: string[]; // Relations à inclure
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export abstract class BaseRepository<T extends BaseEntity> {
  protected abstract data: T[];

  /** Récupérer tous les enregistrements */
  findAll(options?: QueryOptions): T[] {
    let result = [...this.data];

    // Filtrage
    if (options?.where) {
      result = result.filter(item => this.matchesWhere(item, options.where!));
    }

    // Tri
    if (options?.orderBy) {
      result.sort((a, b) => {
        const aVal = this.getNestedValue(a, options.orderBy!);
        const bVal = this.getNestedValue(b, options.orderBy!);
        const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        return options.order === 'desc' ? -comparison : comparison;
      });
    }

    // Pagination
    if (options?.limit) {
      const offset = options.offset || 0;
      result = result.slice(offset, offset + options.limit);
    }

    return result;
  }

  /** Récupérer un enregistrement par ID */
  findById(id: string): T | undefined {
    return this.data.find(item => item.id === id);
  }

  /** Récupérer un enregistrement par champ unique */
  findBy(field: keyof T, value: any): T | undefined {
    return this.data.find(item => item[field] === value);
  }

  /** Récupérer avec pagination */
  findPaginated(options?: QueryOptions & { page?: number; pageSize?: number }): PaginatedResult<T> {
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 20;
    const offset = (page - 1) * pageSize;

    const allResults = this.findAll({ ...options, limit: undefined, offset: undefined });
    const data = allResults.slice(offset, offset + pageSize);

    return {
      data,
      total: allResults.length,
      page,
      pageSize,
      hasMore: offset + pageSize < allResults.length,
    };
  }

  /** Compter les enregistrements */
  count(where?: Record<string, any>): number {
    if (!where) return this.data.length;
    return this.data.filter(item => this.matchesWhere(item, where)).length;
  }

  /** Vérifier l'existence */
  exists(where: Record<string, any>): boolean {
    return this.count(where) > 0;
  }

  /** Créer un enregistrement */
  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'syncStatus'>): T {
    const now = new Date().toISOString();
    const entity: T = {
      ...data,
      id: this.generateId(),
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local',
    } as T;

    this.data.push(entity);
    return entity;
  }

  /** Mettre à jour un enregistrement */
  update(id: string, data: Partial<Omit<T, 'id' | 'createdAt'>>): T | null {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return null;

    const updated = {
      ...this.data[index],
      ...data,
      updatedAt: new Date().toISOString(),
    } as T;

    this.data[index] = updated;
    return updated;
  }

  /** Supprimer un enregistrement */
  delete(id: string): boolean {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return false;

    this.data.splice(index, 1);
    return true;
  }

  /** Filtrer par pays */
  findByCountry(countryCode: string, options?: QueryOptions): T[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, countryCode },
    });
  }

  /** Filtrer par statut de synchronisation */
  findBySyncStatus(status: 'local' | 'synchronise' | 'echec', options?: QueryOptions): T[] {
    return this.findAll({
      ...options,
      where: { ...options?.where, syncStatus: status },
    });
  }

  // ---------------------------------------------------------------- Helpers

  protected generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  protected matchesWhere(item: T, where: Record<string, any>): boolean {
    for (const [key, value] of Object.entries(where)) {
      if (key.includes('.')) {
        // Nested property
        const nestedValue = this.getNestedValue(item, key);
        if (nestedValue !== value) return false;
      } else {
        if (item[key as keyof T] !== value) return false;
      }
    }
    return true;
  }

  protected getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }
}
