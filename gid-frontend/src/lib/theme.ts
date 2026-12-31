/**
 * Thème de l'application (Paramètres › Apparence).
 *
 * Les couleurs de marque sont des variables CSS au format « R G B » (voir index.css et
 * tailwind.config.ts) : changer le thème met à jour toute l'interface sans rechargement.
 * Quatre couleurs suffisent, les nuances (survol, fonds clairs, bordures) en sont dérivées.
 * Le thème publié est celui du pays (GET/PUT /api/v1/settings/appearance) ; une copie locale l'applique
 * dès le chargement, avant la réponse du serveur. Les changements faits dans Paramètres restent un aperçu
 * sur cet appareil tant qu'ils ne sont pas enregistrés pour le pays.
 */
import { api } from './api';

export interface ThemeColors {
  /** Couleur institutionnelle : barre latérale active, titres, bandeau de connexion. */
  brand: string;
  /** Couleur des actions : boutons principaux, liens, focus. */
  action: string;
  /** Couleur d'accent : mises en valeur, filets, mot clé du titre de connexion. */
  accent: string;
  /** Couleur de signature : pastilles, badges de notification, rappels de marque. */
  signal: string;
}

export interface ThemePreset { id: string; name: string; colors: ThemeColors }

/** Palettes prêtes à l'emploi. La première est celle de GID (bleu, jaune, rouge). */
export const THEME_PRESETS: ThemePreset[] = [
  { id: 'gid', name: 'GID — Bleu, jaune, rouge', colors: { brand: '#14336B', action: '#1D4ED8', accent: '#F5B700', signal: '#D52B1E' } },
  { id: 'nuit', name: 'Bleu nuit', colors: { brand: '#1B365D', action: '#2563EB', accent: '#F59E0B', signal: '#DC2626' } },
  { id: 'vert', name: 'Vert & or', colors: { brand: '#0B5D3B', action: '#0B6B43', accent: '#F2C200', signal: '#C8102E' } },
  { id: 'bordeaux', name: 'Bordeaux', colors: { brand: '#6B1E2B', action: '#9F1D35', accent: '#E0A800', signal: '#1D4ED8' } },
  { id: 'ardoise', name: 'Ardoise', colors: { brand: '#1F2937', action: '#2563EB', accent: '#F59E0B', signal: '#DC2626' } },
];

export const DEFAULT_THEME = THEME_PRESETS[0].colors;

const STORAGE_KEY = 'gid.theme';
const EVENT = 'gid:theme';

const HEX = /^#[0-9a-f]{6}$/i;

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mélange une couleur avec du blanc (amount > 0) ou du noir (amount < 0). */
function mix(hex: string, amount: number): [number, number, number] {
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  return toRgb(hex).map((c) => Math.round(c + (target - c) * t)) as [number, number, number];
}

const channels = (rgb: [number, number, number]) => rgb.join(' ');

/** Couleur d'un texte posé sur ce fond : sombre sur couleur claire (jaune), blanc sinon. */
function readableOn(hex: string): [number, number, number] {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? [15, 23, 42] : [255, 255, 255];
}

export function sanitizeTheme(value: Partial<ThemeColors> | null | undefined): ThemeColors {
  const out = { ...DEFAULT_THEME };
  (Object.keys(out) as (keyof ThemeColors)[]).forEach((k) => {
    const v = value?.[k];
    if (typeof v === 'string' && HEX.test(v)) out[k] = v.toUpperCase();
  });
  return out;
}

export function loadTheme(): ThemeColors {
  try { return sanitizeTheme(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')); } catch { return DEFAULT_THEME; }
}

let current: ThemeColors = DEFAULT_THEME;

/** Thème actuellement appliqué (pour les graphiques, qui ont besoin de couleurs explicites). */
export function currentTheme(): ThemeColors { return current; }

/** Écrit les variables CSS du thème sur la racine du document. */
export function applyTheme(colors: ThemeColors): void {
  current = colors;
  const vars: Record<string, string> = {
    '--brand': channels(toRgb(colors.brand)),
    '--brand-700': channels(mix(colors.brand, 0.14)),
    '--brand-50': channels(mix(colors.brand, 0.92)),
    '--brand-900': channels(mix(colors.brand, -0.2)),
    '--action': channels(toRgb(colors.action)),
    '--action-hover': channels(mix(colors.action, -0.15)),
    '--action-soft': channels(mix(colors.action, 0.93)),
    '--action-border': channels(mix(colors.action, 0.7)),
    '--action-glow': channels(mix(colors.action, 0.3)),
    '--accent': channels(toRgb(colors.accent)),
    '--accent-soft': channels(mix(colors.accent, 0.85)),
    '--accent-ink': channels(readableOn(colors.accent)),
    '--signal': channels(toRgb(colors.signal)),
    '--signal-soft': channels(mix(colors.signal, 0.9)),
  };
  const root = document.documentElement.style;
  Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.brand);
}

/** Applique et enregistre un thème, puis prévient les composants abonnés. */
export function saveTheme(colors: ThemeColors): void {
  const clean = sanitizeTheme(colors);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  applyTheme(clean);
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function resetTheme(): void {
  localStorage.removeItem(STORAGE_KEY);
  applyTheme(DEFAULT_THEME);
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function onThemeChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function presetOf(colors: ThemeColors): ThemePreset | undefined {
  return THEME_PRESETS.find((p) => (Object.keys(colors) as (keyof ThemeColors)[]).every((k) => p.colors[k].toUpperCase() === colors[k].toUpperCase()));
}

const same = (a: ThemeColors, b: ThemeColors) =>
  (Object.keys(a) as (keyof ThemeColors)[]).every((k) => a[k].toUpperCase() === b[k].toUpperCase());

/** Couleurs publiées pour le pays (null : couleurs GID par défaut). */
let published: ThemeColors | null = null;

export function publishedTheme(): ThemeColors { return published ?? DEFAULT_THEME; }

/** Vrai si l'aperçu local diffère des couleurs enregistrées pour le pays. */
export function hasUnpublishedTheme(): boolean { return !same(current, publishedTheme()); }

/** Charge les couleurs du pays depuis l'API et les applique (silencieux si le serveur est injoignable). */
export async function syncTheme(country: string): Promise<void> {
  try {
    const r = await api<{ colors: ThemeColors | null }>(`/settings/appearance?country=${encodeURIComponent(country)}`);
    published = r.colors ? sanitizeTheme(r.colors) : null;
    if (published) saveTheme(published); else resetTheme();
  } catch { /* hors ligne : on garde la copie locale */ }
}

/** Enregistre les couleurs pour tout le pays (droit « Paramètres d'apparence › modifier »). */
export async function publishTheme(colors: ThemeColors): Promise<void> {
  const r = await api<{ colors: ThemeColors }>('/settings/appearance', { method: 'PUT', body: sanitizeTheme(colors) });
  published = sanitizeTheme(r.colors);
  saveTheme(published);
}
