/**
 * Géolocalisation du module : le GPS réel (navigator.geolocation) est branché,
 * avec repli sur une position fictive du pays si l'utilisateur refuse ou si
 * l'API n'est pas disponible (navigation privée, HTTP non sécurisé…).
 */
import type { CountryCode } from '@/types/domain';
import { MOCK_POSITIONS } from './mocks';
import type { GeoPoint } from './types';

export interface GpsResult {
  point: GeoPoint;
  /** true si la position vient du vrai GPS, false si c'est le repli fictif. */
  real: boolean;
}

const MOCK_LABEL: Record<CountryCode, string> = {
  TG: 'Lomé (position fictive)',
  NE: 'Niamey (position fictive)',
  ML: 'Bamako (position fictive)',
};

export function getPosition(country: CountryCode): Promise<GpsResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const p = MOCK_POSITIONS[country];
      return resolve({ point: { ...p, label: MOCK_LABEL[country] }, real: false });
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        point: {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          label: MOCK_POSITIONS[country].label,
        },
        real: true,
      }),
      () => {
        const p = MOCK_POSITIONS[country];
        resolve({ point: { ...p, label: MOCK_LABEL[country] }, real: false });
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

/** Distance à vol d'oiseau en mètres (haversine). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
