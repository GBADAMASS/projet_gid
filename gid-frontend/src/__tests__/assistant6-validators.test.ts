import { describe, expect, it } from 'vitest';
import { DeliveryValidator, InventoryValidator, PermissionValidator, PurchaseOrderValidator, SavValidator } from '@/validators';
import type { Delivery, InventoryCount, PurchaseOrder } from '@/types/assistant6';

/** Assistant 6 — règles métier livraison, SAV, inventaire terrain, réception, permissions. */

const delivery = (over: Partial<Delivery> = {}): Delivery =>
  ({ id: 'liv-1', driverId: 'u-lv1', status: 'a_livrer', address: 'Bè, Lomé', countryCode: 'TG', ...over }) as Delivery;

describe('DeliveryValidator', () => {
  it('autorise le démarrage par le livreur assigné', () => {
    expect(DeliveryValidator.validateStart(delivery(), 'u-lv1').valid).toBe(true);
  });

  it('refuse un autre livreur, un mauvais statut ou une adresse vide', () => {
    const r = DeliveryValidator.validateStart(delivery({ status: 'livree' as Delivery['status'], address: '' }), 'u-autre');
    expect(r.valid).toBe(false);
    expect(r.errors).toHaveLength(3);
  });

  it('exige la signature et le numéro de série scanné pour confirmer', () => {
    const enRoute = delivery({ status: 'en_route' as Delivery['status'] });
    expect(DeliveryValidator.validateComplete(enRoute, { signature: 'data:image/png' }).valid).toBe(true);
    expect(DeliveryValidator.validateComplete(enRoute, {}).errors).toContain('La signature du client est obligatoire');
    const imei = delivery({ status: 'en_route' as Delivery['status'], serialNumberId: 'sn-1', serialValue: undefined });
    expect(DeliveryValidator.validateComplete(imei, { signature: 'x' }).errors).toContain('Le numéro de série doit être scanné');
  });

  it('exige une note détaillée pour un échec « autre »', () => {
    const enRoute = delivery({ status: 'en_route' as Delivery['status'] });
    expect(DeliveryValidator.validateFail(enRoute, { reason: 'absent' }).valid).toBe(true);
    expect(DeliveryValidator.validateFail(enRoute, { reason: 'autre', note: 'court' }).valid).toBe(false);
    expect(DeliveryValidator.validateFail(enRoute, { reason: 'autre', note: 'Client injoignable au téléphone' }).valid).toBe(true);
  });

  it('refuse une tournée vide ou multi-pays', () => {
    expect(DeliveryValidator.validateRouteCreation([], []).valid).toBe(false);
    const r = DeliveryValidator.validateRouteCreation(['a', 'b'], [delivery(), delivery({ id: 'b', countryCode: 'NE' } as Partial<Delivery>)]);
    expect(r.errors).toContain('Les livraisons doivent être du même pays');
  });
});

describe('SavValidator', () => {
  it('valide un ticket complet et rejette une description trop courte', () => {
    const ok = { serialNumberId: 'sn-1', category: 'panne', description: 'Ne s’allume plus depuis hier', clientId: 'c-1' };
    expect(SavValidator.validateCreate(ok).valid).toBe(true);
    expect(SavValidator.validateCreate({ ...ok, description: 'panne' }).valid).toBe(false);
    expect(SavValidator.validateCreate({}).errors).toHaveLength(4);
  });
});

describe('InventoryValidator', () => {
  const inv = (over: Partial<InventoryCount> = {}): InventoryCount =>
    ({ id: 'inv-1', status: 'en_cours', lines: [{ id: 'l1', countedQty: 4 }, { id: 'l2', countedQty: undefined }], ...over }) as unknown as InventoryCount;

  it('refuse les quantités négatives ou décimales', () => {
    expect(InventoryValidator.validateCount(inv(), 'l1', 3).valid).toBe(true);
    expect(InventoryValidator.validateCount(inv(), 'l1', -1).valid).toBe(false);
    expect(InventoryValidator.validateCount(inv(), 'l1', 2.5).valid).toBe(false);
    expect(InventoryValidator.validateCount(inv(), 'inconnue', 1).errors).toContain('Ligne d\'inventaire non trouvée');
  });

  it('bloque la finalisation tant que des lignes ne sont pas comptées', () => {
    expect(InventoryValidator.validateFinalize(inv()).errors).toContain('1 articles n\'ont pas été comptés');
    expect(InventoryValidator.validateFinalize(inv({ lines: [{ id: 'l1', countedQty: 0 }] } as unknown as Partial<InventoryCount>)).valid).toBe(true);
  });
});

describe('PurchaseOrderValidator', () => {
  const order = { id: 'po-1', status: 'envoye', lines: [{ id: 'ol1', itemName: 'TV 43"', quantityOrdered: 10, quantityReceived: 6 }] } as unknown as PurchaseOrder;

  it('refuse une réception supérieure au reliquat commandé', () => {
    expect(PurchaseOrderValidator.validateReception(order, { lines: [{ orderLineId: 'ol1', quantityReceived: 4 }] }).valid).toBe(true);
    expect(PurchaseOrderValidator.validateReception(order, { lines: [{ orderLineId: 'ol1', quantityReceived: 5 }] }).valid).toBe(false);
    expect(PurchaseOrderValidator.validateReception(order, { lines: [{ orderLineId: 'ol1', quantityReceived: 0 }] }).valid).toBe(false);
  });

  it('valide les lignes d’un nouveau bon', () => {
    const r = PurchaseOrderValidator.validateCreate({ supplierId: 's', warehouseId: 'w', expectedDate: '2026-12-20', lines: [{ stockItemId: '', quantity: 0, unitCost: 100 }] });
    expect(r.errors).toEqual(['Ligne 1: article manquant', 'Ligne 1: quantité invalide']);
  });
});

describe('PermissionValidator', () => {
  it('applique la matrice de permissions par rôle', () => {
    expect(PermissionValidator.canPerform('livreur', 'delivery', 'complete')).toBe(true);
    expect(PermissionValidator.canPerform('livreur', 'inventory', 'update')).toBe(false);
    expect(PermissionValidator.canPerform('admin', 'n_importe', 'quoi')).toBe(true);
    expect(PermissionValidator.canPerform('inconnu', 'sav', 'read')).toBe(false);
  });
});
