import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Flag } from '@/components/ui';
import { Logo } from '@/components/layout/Logo';

/** Écran 01 — Lancement. Source : AZONOUTSOU client_01_splash, restylé. */
export default function SplashPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-brand via-brand-700 to-brand-900 text-white">
      {/* Motifs décoratifs avec animations infinies */}
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/5 animate-float" />
      <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-white/5 animate-float-delayed" />
      <div className="pointer-events-none absolute top-1/4 right-1/4 h-32 w-32 rounded-full border border-white/10 animate-pulse-soft" />
      <div className="pointer-events-none absolute bottom-1/3 left-1/4 h-24 w-24 rounded-full border border-accent/20 animate-rotate-slow" />
      <div className="pointer-events-none absolute top-1/2 right-10 h-16 w-16 rounded-full bg-accent/5 animate-slide-diagonal" />
      <div className="pointer-events-none absolute inset-0 animate-shimmer" />

      <header className="relative px-6 py-6 sm:px-10 auth-fade-in auth-delay-1"><Logo inverted /></header>
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-12">
        <p className="text-sm font-medium text-white/60 auth-fade-in auth-delay-2">Togo · Niger · Mali</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl auth-fade-slide-up auth-delay-3">Équipez-vous aujourd'hui, payez à votre rythme.</h1>
        <p className="mt-4 text-white/70 auth-fade-in auth-delay-4">Consultez le catalogue de votre pays, suivez vos versements et téléchargez vos reçus.</p>
        <div className="mt-10 space-y-3 auth-fade-slide-up auth-delay-5">
          <Link to="/pays" className="flex h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-white to-white/90 font-semibold text-brand shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
            Commencer <ArrowRight size={18} />
          </Link>
          <Link to="/connexion" className="flex h-12 items-center justify-center rounded-lg border border-white/25 font-medium text-white hover:bg-white/5 hover:border-white/40 transition-all duration-200">
            J'ai déjà un compte
          </Link>
        </div>
        <div className="mt-10 flex items-center justify-center gap-4 text-xs text-white/60 auth-fade-in auth-delay-5">
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="TG" className="h-3 w-[18px]" />Togo</span>
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="NE" className="h-3 w-[18px]" />Niger</span>
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="ML" className="h-3 w-[18px]" />Mali</span>
        </div>
      </main>
    </div>
  );
}
