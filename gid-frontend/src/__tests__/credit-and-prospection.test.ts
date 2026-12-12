import { describe, expect, it } from 'vitest';
import { agingBalance, allocatePayment, canTransition, computeCommission, computeScore } from '@/lib/credit';
import { distanceMeters } from '@/modules/prospection/geo';
import { daysSince, dueToday, isStale, prospectsIn } from '@/modules/prospection/selectors';
import type { Installment } from '@/types/moduleL';
import type { Prospect } from '@/modules/prospection/types';

/** Module L (crédit / recouvrement) et module K (prospection) — logique pure côté front. */

const inst = (id: string, dueDate: string, amount: number, paidAmount = 0): Installment =>
  ({ id, dueDate, amount, paidAmount }) as Installment;

describe('Module L — allocatePayment', () => {
  it('impute le paiement sur les échéances les plus anciennes d’abord', () => {
    const r = allocatePayment([inst('b', '2026-12-01', 10_000), inst('a', '2026-11-01', 10_000, 4_000)], 9_000);
    expect(r.installments.find((i) => i.id === 'a')?.paidAmount).toBe(10_000);
    expect(r.installments.find((i) => i.id === 'b')?.paidAmount).toBe(3_000);
    expect(r.allocatedAmount).toBe(9_000);
    expect(r.remainingAmount).toBe(0);
  });

  it('refuse un montant non entier, nul ou supérieur au solde', () => {
    const list = [inst('a', '2026-11-01', 5_000)];
    expect(() => allocatePayment(list, 0)).toThrow(RangeError);
    expect(() => allocatePayment(list, 10.5)).toThrow(RangeError);
    expect(() => allocatePayment(list, 6_000)).toThrow(RangeError);
  });
});

describe('Module L — balance âgée, score, recouvrement, commissions', () => {
  it('répartit les impayés dans les quatre tranches', () => {
    const b = agingBalance([
      inst('1', '2026-12-01', 1_000), // 11 j
      inst('2', '2026-11-01', 2_000), // 41 j
      inst('3', '2026-10-01', 3_000), // 72 j
      inst('4', '2026-08-01', 4_000, 1_000), // 133 j, reste 3 000
      inst('5', '2026-12-20', 9_000), // pas encore échue
      inst('6', '2026-09-01', 5_000, 5_000), // soldée
    ], '2026-12-12');
    expect(b).toEqual({ totalDue: 9_000, days1To30: 1_000, days31To60: 2_000, days61To90: 3_000, daysOver90: 3_000, oldestDaysOverdue: 133 });
  });

  it('calcule le score de ponctualité', () => {
    expect(computeScore({ onTimePayments: 0, latePayments: 0, missedPayments: 0 } as never)).toBe(0);
    expect(computeScore({ onTimePayments: 3, latePayments: 1, missedPayments: 0 } as never)).toBe(75);
  });

  it('interdit de rouvrir un dossier soldé', () => {
    expect(canTransition('a_traiter', 'promesse')).toBe(true);
    expect(canTransition('contentieux', 'promesse')).toBe(false);
    expect(canTransition('solde', 'a_traiter')).toBe(false);
  });

  it('calcule la commission arrondie et jamais négative', () => {
    expect(computeCommission({ eligibleSales: 1_234_567, commissionRate: 2.5 } as never)).toBe(30_864);
    expect(computeCommission({ eligibleSales: -500, commissionRate: 5 } as never)).toBe(0);
  });
});

describe('Module K — prospection', () => {
  const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const prospect = (over: Partial<Prospect>): Prospect => ({ id: 'p', country: 'TG', etape: 'nouveau', lastContactAt: null, ...over }) as Prospect;

  it('calcule la distance GPS (Lomé → Kara ≈ 380 km à vol d’oiseau)', () => {
    const d = distanceMeters({ lat: 6.1319, lng: 1.2228 }, { lat: 9.5511, lng: 1.1861 });
    expect(d).toBeGreaterThan(375_000);
    expect(d).toBeLessThan(385_000);
    expect(distanceMeters({ lat: 6.13, lng: 1.22 }, { lat: 6.13, lng: 1.22 })).toBe(0);
  });

  it('détecte les prospects dormants (> 7 jours sans contact)', () => {
    expect(daysSince(null)).toBeNull();
    expect(isStale(prospect({ lastContactAt: iso(3) }))).toBe(false);
    expect(isStale(prospect({ lastContactAt: iso(10) }))).toBe(true);
    expect(isStale(prospect({ lastContactAt: null }))).toBe(true);
    expect(isStale(prospect({ etape: 'converti', lastContactAt: iso(30) } as Partial<Prospect>))).toBe(false);
  });

  it('filtre par pays et sort les relances du jour', () => {
    const list = [
      prospect({ id: '1', nextAction: { at: today() } } as Partial<Prospect>),
      prospect({ id: '2', country: 'NE', nextAction: { at: today() } } as Partial<Prospect>),
      prospect({ id: '3', etape: 'perdu', nextAction: { at: today() } } as Partial<Prospect>),
      prospect({ id: '4', nextAction: { at: '2000-01-01' } } as Partial<Prospect>),
    ];
    expect(prospectsIn(list, 'TG').map((p) => p.id)).toEqual(['1', '3', '4']);
    expect(dueToday(list).map((p) => p.id)).toEqual(['1', '2']);
  });
});
