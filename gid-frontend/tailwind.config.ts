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
        brand: { DEFAULT: themed('brand'), 700: themed('brand-700'), 50: themed('brand-50'), 900: themed('brand-900') },
        action: { DEFAULT: themed('action'), hover: themed('action-hover'), soft: themed('action-soft'), border: themed('action-border'), glow: themed('action-glow') },
        accent: { DEFAULT: themed('accent'), soft: themed('accent-soft'), ink: themed('accent-ink') },
        signal: { DEFAULT: themed('signal'), soft: themed('signal-soft') },
        surface: { DEFAULT: '#F7F9FC', card: '#FFFFFF', muted: '#F1F5F9', elevated: '#FFFFFF' },
        ink: { DEFAULT: '#0F172A', muted: '#475569', subtle: '#64748B' },
        line: { DEFAULT: '#E2E8F0', strong: '#CBD5E1' },
        success: { DEFAULT: '#0F8442', soft: '#E6F6EC', ink: '#0A5C2E', glow: '#DCFCE7' },
        warning: { DEFAULT: '#9F6707', soft: '#FEF3C7', ink: '#7A4F05', glow: '#FEF9C7' },
        danger: { DEFAULT: '#DC2626', soft: '#FEE2E2', ink: '#991B1B', glow: '#FEE2E2' },
        offline: { DEFAULT: '#475569', soft: '#F1F5F9' },
        tg: '#006A4E',
        ne: '#E05206',
        ml: '#14B53A',
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '16px', dialog: '20px' },
      boxShadow: {
        card: '0 2px 8px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
        cardHover: '0 8px 32px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.06)',
        pop: '0 12px 48px rgba(15, 23, 42, 0.15), 0 4px 16px rgba(15, 23, 42, 0.08)',
        glow: '0 0 0 1px rgba(37, 99, 235, 0.1), 0 0 0 4px rgba(37, 99, 235, 0.1)',
        glowSuccess: '0 0 0 1px rgba(15, 132, 66, 0.1), 0 0 0 4px rgba(15, 132, 66, 0.1)',
        glowDanger: '0 0 0 1px rgba(220, 38, 38, 0.1), 0 0 0 4px rgba(220, 38, 38, 0.1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(37, 99, 235, 0.4)' },
          '50%': { boxShadow: '0 0 0 8px rgba(37, 99, 235, 0.6)' },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
