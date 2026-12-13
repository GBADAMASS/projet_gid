import type { Config } from 'tailwindcss';

/** Couleur lue dans une variable CSS, compatible avec les opacités Tailwind (bg-brand/10…). */
const themed = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

/**
 * Design system GID — tokens issus des maquettes retenues
 * (jeux « Camara », « Onboarding » et « Fintech » qui partagent la même base).
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Couleurs de marque pilotées par le thème (src/lib/theme.ts → variables CSS « R G B »).
        brand: { DEFAULT: themed('brand'), 700: themed('brand-700'), 50: themed('brand-50') },
        action: { DEFAULT: themed('action'), hover: themed('action-hover'), soft: themed('action-soft'), border: themed('action-border') },
        accent: { DEFAULT: themed('accent'), soft: themed('accent-soft'), ink: themed('accent-ink') },
        signal: { DEFAULT: themed('signal'), soft: themed('signal-soft') },
        surface: { DEFAULT: '#F7F9FC', card: '#FFFFFF', muted: '#F1F5F9' },
        ink: { DEFAULT: '#0F172A', muted: '#475569', subtle: '#64748B' },
        line: { DEFAULT: '#E2E8F0', strong: '#CBD5E1' },
        success: { DEFAULT: '#0F8442', soft: '#E6F6EC', ink: '#0A5C2E' },
        warning: { DEFAULT: '#9F6707', soft: '#FEF3C7', ink: '#7A4F05' },
        danger: { DEFAULT: '#DC2626', soft: '#FEE2E2', ink: '#991B1B' },
        offline: { DEFAULT: '#475569', soft: '#F1F5F9' },
        tg: '#006A4E',
        ne: '#E05206',
        ml: '#14B53A',
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '12px' },
      boxShadow: { card: '0 1px 2px rgba(15, 23, 42, 0.04)', pop: '0 8px 24px rgba(15, 23, 42, 0.12)' },
    },
  },
  plugins: [],
} satisfies Config;
