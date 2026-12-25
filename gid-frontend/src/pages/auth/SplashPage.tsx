import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Flag } from '@/components/ui';
import { Logo } from '@/components/layout/Logo';

/** Écran 01 — Lancement. Source : AZONOUTSOU client_01_splash, restylé. */
export default function SplashPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-brand text-white">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/5" />
      <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-white/5" />
      <header className="relative px-6 py-6 sm:px-10"><Logo inverted /></header>
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-12">
        <p className="text-sm font-medium text-white/60">Togo · Niger · Mali</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">Équipez-vous aujourd'hui, payez à votre rythme.</h1>
        <p className="mt-4 text-white/70">Consultez le catalogue de votre pays, suivez vos versements et téléchargez vos reçus.</p>
        <div className="mt-10 space-y-3">
          <Link to="/pays" className="flex h-12 items-center justify-center gap-2 rounded-lg bg-white font-semibold text-brand hover:bg-white/90 transition-colors">
            Commencer <ArrowRight size={18} />
          </Link>
          <Link to="/connexion" className="flex h-12 items-center justify-center rounded-lg border border-white/25 font-medium text-white hover:bg-white/5 transition-colors">
            J'ai déjà un compte
          </Link>
        </div>
        <div className="mt-10 flex items-center justify-center gap-4 text-xs text-white/60">
          <span className="flex items-center gap-1.5"><Flag code="TG" className="h-3 w-[18px]" />Togo</span>
          <span className="flex items-center gap-1.5"><Flag code="NE" className="h-3 w-[18px]" />Niger</span>
          <span className="flex items-center gap-1.5"><Flag code="ML" className="h-3 w-[18px]" />Mali</span>
        </div>
      </main>
    </div>
  );
}
