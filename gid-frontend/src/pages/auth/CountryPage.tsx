import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { Button, Flag, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { COUNTRIES } from '@/data/store';
import { cn } from '@/lib/cn';

/** Écran 02 — Choix du pays (1re ouverture). Source : Onboarding acc_s_01 (retenu) ; doublons ALY 1/1b, AZO client_02, Camara sélecteur écartés. */
export default function CountryPage() {
  const { country, setCountry } = useApp();
  const nav = useNavigate();
  // Venu de l'écran de connexion (« Changer de pays ») : on y retourne ; sinon, parcours d'inscription.
  const toLogin = useSearchParams()[0].get('suite') === 'connexion';
  return (
    <AuthLayout headline="Une seule application pour le Togo, le Niger et le Mali">
      {country && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-5" aria-hidden>
          <Flag code={country} className="absolute -right-32 -top-32 h-96 w-96 animate-flag-wave" />
        </div>
      )}
      {!toLogin && <Stepper step={1} total={4} className="animate-fade-slide-up" />}
      <p className="mt-6 text-xs font-medium uppercase tracking-wide text-action animate-fade-in" style={{animationDelay: '0.1s'}}>{toLogin ? 'Connexion · Votre pays' : 'Étape 1 · Votre pays'}</p>
      <h1 className="mt-1 text-2xl font-semibold animate-fade-slide-up" style={{animationDelay: '0.2s'}}>Bienvenue sur GID</h1>
      <p className="mt-1 text-sm text-ink-muted animate-fade-in" style={{animationDelay: '0.3s'}}>Choisissez votre pays : catalogue, prix et agences en dépendent.</p>
      <div className="mt-6 space-y-3" role="radiogroup">
        {COUNTRIES.map((c, idx) => {
          const active = c.code === country;
          return (
            <button key={c.code} role="radio" aria-checked={active} onClick={() => setCountry(c.code)}
              className={cn('flex w-full items-center gap-4 rounded-card border bg-white p-4 text-left transition-all duration-500 ease-out',
                active ? 'border-action ring-4 ring-action/20 scale-[1.05] shadow-xl bg-gradient-to-r from-white to-action/5' : 'border-line hover:border-action/50 hover:scale-[1.03] hover:shadow-lg hover:bg-gradient-to-r hover:from-white hover:to-action/5',
                'animate-fade-slide-up')}
              style={{animationDelay: `${0.4 + idx * 0.15}s`}}>
              <Flag code={c.code} className={cn('h-7 w-10', active ? 'animate-flag-blink' : '')} />
              <div className="flex-1">
                <p className={cn('font-semibold transition-colors duration-300', active ? 'text-action' : '')}>{c.name}</p>
                <p className="text-xs text-ink-subtle">{c.capital} · {c.dialCode} · {c.currency}</p>
              </div>
              {active ? <CheckCircle2 className="text-action animate-pulse" size={24} /> : <Circle className="text-line-strong" size={24} />}
            </button>
          );
        })}
      </div>
      <Button size="lg" block className="mt-6 animate-fade-slide-up transition-all duration-300 hover:scale-105 hover:shadow-lg" style={{animationDelay: '0.9s'}} onClick={() => nav(toLogin ? '/connexion' : '/inscription')}>
        {toLogin ? 'Revenir à la connexion' : 'Continuer'}
      </Button>
      <p className="mt-4 text-center text-xs text-ink-subtle animate-fade-in hover:text-ink-muted transition-colors duration-300" style={{animationDelay: '1s'}}>Vous pourrez changer de pays plus tard dans votre profil.</p>
    </AuthLayout>
  );
}
