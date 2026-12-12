import { describe, expect, it } from 'vitest';
import { meters, shouldKeep, type TracePoint } from '@/modules/prospection/trace';

/** Traçabilité K3 — tampon de la trace GPS envoyée pendant la tournée. */
describe('trace GPS de la tournée', () => {
  const p = (lat: number, lng: number, at: string): TracePoint => ({ lat, lng, at });

  it('mesure la distance entre deux points (≈ 1,11 km pour 0,01° de latitude)', () => {
    expect(meters({ lat: 6.14, lng: 1.21 }, { lat: 6.15, lng: 1.21 })).toBeGreaterThan(1100);
    expect(meters({ lat: 6.14, lng: 1.21 }, { lat: 6.15, lng: 1.21 })).toBeLessThan(1120);
  });

  it('garde au plus un point par minute à l’arrêt', () => {
    const last = p(6.14, 1.21, '2026-12-12T08:00:00Z');
    expect(shouldKeep(undefined, last)).toBe(true);
    expect(shouldKeep(last, p(6.14001, 1.21, '2026-12-12T08:00:20Z'))).toBe(false); // 1 m, 20 s
    expect(shouldKeep(last, p(6.14001, 1.21, '2026-12-12T08:01:00Z'))).toBe(true); // 1 min écoulée
  });

  it('garde tout déplacement de plus de 30 m, même rapproché', () => {
    const last = p(6.14, 1.21, '2026-12-12T08:00:00Z');
    expect(shouldKeep(last, p(6.1404, 1.21, '2026-12-12T08:00:15Z'))).toBe(true); // ≈ 44 m
  });
});
