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
      {!toLogin && <Stepper step={1} total={4} />}
      <p className="mt-6 text-xs font-medium uppercase tracking-wide text-action">{toLogin ? 'Connexion · Votre pays' : 'Étape 1 · Votre pays'}</p>
      <h1 className="mt-1 text-2xl font-semibold">Bienvenue sur GID</h1>
      <p className="mt-1 text-sm text-ink-muted">Choisissez votre pays : catalogue, prix et agences en dépendent.</p>
      <div className="mt-6 space-y-3" role="radiogroup">
        {COUNTRIES.map((c) => {
          const active = c.code === country;
          return (
            <button key={c.code} role="radio" aria-checked={active} onClick={() => setCountry(c.code)}
              className={cn('flex w-full items-center gap-4 rounded-card border bg-white p-4 text-left transition',
                active ? 'border-action ring-2 ring-action/15' : 'border-line hover:border-line-strong')}>
              <Flag code={c.code} className="h-7 w-10" />
              <div className="flex-1">
                <p className="font-semibold">{c.name}</p>
                <p className="text-xs text-ink-subtle">{c.capital} · {c.dialCode} · {c.currency}</p>
              </div>
              {active ? <CheckCircle2 className="text-action" size={22} /> : <Circle className="text-line-strong" size={22} />}
            </button>
          );
        })}
      </div>
      <Button size="lg" block className="mt-6" onClick={() => nav(toLogin ? '/connexion' : '/inscription')}>
        {toLogin ? 'Revenir à la connexion' : 'Continuer'}
      </Button>
      <p className="mt-4 text-center text-xs text-ink-subtle">Vous pourrez changer de pays plus tard dans votre profil.</p>
    </AuthLayout>
  );
}
