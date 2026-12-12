/**
 * Trace GPS de la tournée (traçabilité K3).
 * Règle K4 : la position n'est relevée QUE pendant une tournée pointée ; le suivi s'arrête dès la fin de tournée.
 * Les points sont mis en tampon (localStorage) et envoyés par lots : rien n'est perdu si le réseau coupe.
 */
import { ApiError } from '@/lib/api';
import { tracabiliteApi } from '@/lib/tracabilite-api';

export interface TracePoint { lat: number; lng: number; accuracy?: number; at: string }

const KEY = 'gid.prospection.trace';
const MIN_INTERVAL_MS = 60_000; // au plus un point par minute…
const MIN_MOVE_M = 30; // …sauf déplacement significatif
const FLUSH_EVERY_MS = 120_000;
const MAX_BUFFER = 500;

let watchId: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let flushing: Promise<void> | null = null;

function read(): TracePoint[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as TracePoint[];
  } catch {
    return [];
  }
}

function write(points: TracePoint[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(points.slice(-MAX_BUFFER)));
  } catch {
    /* stockage indisponible (navigation privée) : on garde seulement l'envoi direct */
  }
}

/** Distance en mètres entre deux points (haversine). */
export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Faut-il garder ce relevé ? (tampon anti-rafale : 1 point/min sauf déplacement de plus de 30 m) */
export function shouldKeep(last: TracePoint | undefined, next: TracePoint): boolean {
  if (!last) return true;
  const elapsed = new Date(next.at).getTime() - new Date(last.at).getTime();
  return elapsed >= MIN_INTERVAL_MS || meters(last, next) >= MIN_MOVE_M;
}

function record(p: TracePoint) {
  const buffer = read();
  if (!shouldKeep(buffer[buffer.length - 1], p)) return;
  buffer.push(p);
  write(buffer);
  if (buffer.length >= 20) void flushTrace();
}

/** Envoie le tampon ; garde les points si le réseau est coupé, les abandonne si le serveur les refuse. */
export function flushTrace(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    let buffer = read();
    while (buffer.length) {
      const batch = buffer.slice(0, 200);
      try {
        await tracabiliteApi.envoyerPositions(batch);
      } catch (e) {
        // Réseau coupé : on réessaiera. 409 (pas de tournée côté serveur) ou 422 : points inutilisables.
        if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) return;
      }
      buffer = read().slice(batch.length);
      write(buffer);
    }
  })().finally(() => { flushing = null; });
  return flushing;
}

export function startTracking() {
  if (watchId !== null || typeof navigator === 'undefined' || !navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(
    (pos) => record({
      lat: pos.coords.latitude, lng: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy), at: new Date(pos.timestamp || Date.now()).toISOString(),
    }),
    () => { /* GPS refusé ou indisponible : pas de trace, la tournée continue */ },
    { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 },
  );
  timer = setInterval(() => void flushTrace(), FLUSH_EVERY_MS);
}

export function stopTracking() {
  if (watchId !== null && typeof navigator !== 'undefined') navigator.geolocation?.clearWatch(watchId);
  if (timer) clearInterval(timer);
  watchId = null;
  timer = null;
}
