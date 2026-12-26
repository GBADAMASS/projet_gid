import type { ReactNode } from 'react';
import { BarChart3, CalendarDays, Handshake, MapPin, ShieldCheck, WifiOff } from 'lucide-react';
import { LogoMark } from './Logo';

const FEATURES = [
  { icon: ShieldCheck, label: 'Sécurité renforcée' },
  { icon: WifiOff, label: 'Fonctionne hors ligne' },
  { icon: BarChart3, label: 'Suivi en temps réel' },
  { icon: Handshake, label: 'Transparence assurée' },
];

const today = () => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  .format(new Date()).replace(/^\w/, (c) => c.toUpperCase());

/**
 * Écrans d'accès : bandeau institutionnel, grande photo avec les atouts de GID,
 * carte de formulaire à droite. Photo : déposer public/login-hero.jpg (sinon fond de marque).
 */
export function AuthLayout({ children, headline = 'Vos achats par versements, suivis en toute transparence' }: {
  children: ReactNode; headline?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="relative z-10 flex h-[72px] items-center overflow-hidden bg-white shadow-sm sm:h-20">
        <div className="flex min-w-0 items-center gap-3 px-4 sm:px-8">
          <LogoMark className="h-11 w-11 sm:h-12 sm:w-12" />
          <div className="min-w-0 leading-tight">
            <p className="text-lg font-bold tracking-tight text-brand">GID</p>
            <p className="truncate text-xs italic text-ink-muted">Vente à crédit par versements</p>
          </div>
          <div className="ml-3 hidden border-l border-line pl-5 leading-tight md:block">
            <p className="font-semibold text-ink">Togo · Niger · Mali</p>
            <p className="text-xs italic text-ink-muted">Ensemble pour des paiements transparents</p>
          </div>
        </div>
        {/* Bandeau oblique aux couleurs de la marque, comme sur le portail. */}
        <div className="absolute inset-y-0 right-0 hidden w-[44%] bg-brand [clip-path:polygon(9%_0,100%_0,100%_100%,0_100%)] lg:block overflow-hidden">
          <div className="absolute inset-y-0 left-[5%] w-2 bg-accent [clip-path:polygon(60%_0,100%_0,40%_100%,0_100%)] animate-pulse" />
          <div className="absolute inset-y-0 left-[7%] w-2 bg-signal [clip-path:polygon(60%_0,100%_0,40%_100%,0_100%)] animate-pulse" style={{animationDelay: '0.5s'}} />
          <div className="flex h-full items-center justify-end gap-3 pr-8">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-brand shadow-sm">
              <ShieldCheck size={15} className="text-signal" />Portail clients et équipes
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink shadow-sm">
              <CalendarDays size={15} className="text-brand" />{today()}
            </span>
          </div>
        </div>
      </header>

      <main className="relative flex flex-1 overflow-hidden bg-gradient-to-br from-brand via-brand-700 to-brand-900">
        {/* Photo de fond facultative, puis voile sombre pour la lisibilité. */}
        <div className="absolute inset-0 bg-[url('/login-hero.jpg')] bg-cover bg-center" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-brand/80 to-brand/50" aria-hidden />
        <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full border-[40px] border-white/5 animate-float" aria-hidden />
        <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" style={{stopColor: '#F5B700', stopOpacity: '0.5'}} />
              <stop offset="50%" style={{stopColor: '#F5B700', stopOpacity: '1'}} />
              <stop offset="100%" style={{stopColor: '#F5B700', stopOpacity: '0.5'}} />
            </linearGradient>
            <filter id="lineGlow">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>
          <path d="M0 70 C 360 40, 900 40, 1440 18" className="stroke-accent" strokeWidth="4" fill="none" stroke-dasharray="1440" stroke-dashoffset="1440" filter="url(#lineGlow)">
            <animate attributeName="stroke-dashoffset" from="1440" to="0" dur="2s" fill="freeze" calcMode="spline" keySplines="0.4 0 0.2 1" keyTimes="0;1" />
          </path>
          <path d="M0 70 C 360 40, 900 40, 1440 18" strokeWidth="8" fill="none" stroke="url(#lineGradient)" stroke-dasharray="15 1425" opacity="1">
            <animate attributeName="stroke-dashoffset" from="0" to="-1440" dur="1.5s" repeatCount="indefinite" />
          </path>
          <path d="M0 96 L0 84 C 360 56, 900 56, 1440 34 L1440 96 Z" className="fill-brand" />
        </svg>

        <div className="relative mx-auto flex w-full max-w-[1400px] flex-1 items-stretch gap-10 px-4 py-6 sm:px-8 lg:py-10">
          <section className="hidden flex-1 flex-col justify-end pb-16 text-white lg:flex auth-slide-left">
            <h1 className="text-5xl font-extrabold leading-[1.05] tracking-tight xl:text-6xl auth-fade-in auth-delay-1">
              Vente <span className="text-accent">à crédit</span>
            </h1>
            <p className="mt-2 text-3xl font-bold tracking-tight xl:text-4xl auth-fade-in auth-delay-2">Versements &amp; Recouvrement</p>
            <span className="mt-5 flex w-64 gap-1.5 auth-fade-in auth-delay-3"><span className="h-1.5 flex-1 rounded-full bg-accent" /><span className="h-1.5 w-12 rounded-full bg-signal" /></span>
            <p className="mt-5 max-w-lg text-xl italic text-white/90 auth-fade-in auth-delay-4">{headline}</p>
            <ul className="mt-8 grid max-w-3xl grid-cols-4 gap-3 auth-fade-in auth-delay-5">
              {FEATURES.map(({ icon: I, label }) => (
                <li key={label} className="flex flex-col items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-3 py-4 text-center text-sm font-semibold backdrop-blur-sm">
                  <I size={30} className="text-accent" strokeWidth={1.8} />{label}
                </li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-2 font-semibold auth-fade-in auth-delay-5"><MapPin size={18} className="text-accent" />GID · Lomé, Niamey, Bamako</p>
          </section>

          <div className="flex w-full items-start justify-center lg:w-[480px] lg:shrink-0 lg:items-center">
            <div className="w-full max-w-[480px] rounded-2xl border border-white/60 bg-white/[0.98] p-6 shadow-pop backdrop-blur-xl auth-fade-slide-up sm:p-9">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

/** En-tête de carte : emblème entre deux filets, titre et consigne (écran de connexion). */
export function AuthCardHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="text-center">
      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-line-strong" />
        <span className="grid h-20 w-20 place-items-center rounded-full bg-white shadow-card ring-2 ring-accent">
          <LogoMark className="h-16 w-16" />
        </span>
        <span className="h-px flex-1 bg-line-strong" />
      </div>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">{title}</h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{subtitle}</p>}
    </div>
  );
}
