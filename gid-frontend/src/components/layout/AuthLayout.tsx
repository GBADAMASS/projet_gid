import type { ReactNode } from 'react';
import { RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import { Logo } from './Logo';

/** Écrans d'accès : panneau de marque à gauche (desktop), formulaire centré. */
export function AuthLayout({ children, headline = 'Vos achats par versements, suivis en toute transparence' }: {
  children: ReactNode; headline?: string;
}) {
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="relative hidden w-[420px] shrink-0 flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-white/5" />
        <Logo inverted subtitle="Togo · Niger · Mali" />
        <div className="relative">
          <h2 className="text-2xl font-semibold leading-snug">{headline}</h2>
          <ul className="mt-8 space-y-4 text-sm text-white/80">
            {[
              { icon: Wallet, t: 'Portefeuille à jour', d: 'Prix, montant payé, solde et progression.' },
              { icon: ShieldCheck, t: 'Paiements contrôlés', d: 'Chaque versement est validé par la comptabilité.' },
              { icon: RefreshCw, t: 'Fonctionne hors ligne', d: 'Les données se synchronisent au retour du réseau.' },
            ].map(({ icon: I, t, d }) => (
              <li key={t} className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><I size={17} /></span>
                <span><span className="block font-medium text-white">{t}</span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© 2026 GID — Données protégées et isolées par pays</p>
      </aside>
      <main className="flex flex-1 flex-col">
        <div className="px-6 pt-6 lg:hidden"><Logo /></div>
        <div className="flex flex-1 items-start justify-center px-5 py-8 sm:items-center sm:py-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
