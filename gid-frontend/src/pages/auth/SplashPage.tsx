import { Link } from 'react-router-dom';
import { ArrowRight, Smartphone, Package, CreditCard, Zap, Star, Globe } from 'lucide-react';
import { Flag } from '@/components/ui';
import { Logo } from '@/components/layout/Logo';

/** Écran 01 — Lancement. Design moderne inspiré avec charte GID. */
export default function SplashPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-brand via-brand-700 to-brand-900 text-white">
      {/* Grille de fond subtile */}
      <div className="pointer-events-none absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `
            linear-gradient(to right, white 1px, transparent 1px),
            linear-gradient(to bottom, white 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px'
        }} />
      </div>

      {/* Éléments lumineux en arrière-plan */}
      <div className="pointer-events-none absolute top-20 right-20 h-64 w-64 rounded-full bg-accent/10 blur-3xl animate-pulse-soft" />
      <div className="pointer-events-none absolute bottom-20 left-20 h-48 w-48 rounded-full bg-signal/10 blur-3xl animate-pulse-soft" style={{ animationDelay: '1s' }} />

      <header className="relative px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo inverted />
          <div className="flex items-center gap-4">
            <Globe size={20} className="text-white/60 hover:text-white transition-colors cursor-pointer" />
          </div>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-6 pb-12 lg:flex-row lg:gap-16">
        {/* Contenu texte */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left lg:flex-1">
          <p className="text-sm font-medium text-accent uppercase tracking-wider auth-fade-in auth-delay-1">Togo · Niger · Mali</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl auth-fade-slide-up auth-delay-2">
            Équipez-vous aujourd'hui,<br />
            <span className="text-accent">payez à votre rythme.</span>
          </h1>
          <p className="mt-4 text-lg text-white/70 max-w-xl auth-fade-in auth-delay-3">
            Consultez le catalogue de votre pays, suivez vos versements et téléchargez vos reçus.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 auth-fade-slide-up auth-delay-4">
            <Link to="/pays" className="flex h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-accent to-accent/90 font-semibold text-brand shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 px-6">
              Commencer <ArrowRight size={18} />
            </Link>
            <Link to="/connexion" className="flex h-12 items-center justify-center rounded-lg border border-white/25 font-medium text-white hover:bg-white/5 hover:border-white/40 transition-all duration-200 px-6">
              J'ai déjà un compte
            </Link>
          </div>

          {/* Rating et drapeaux */}
          <div className="mt-10 flex flex-col sm:flex-row items-center gap-6 auth-fade-in auth-delay-5">
            <div className="flex items-center gap-2">
              <div className="flex">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={16} className={i < 4 ? "fill-accent text-accent" : "text-white/30"} />
                ))}
              </div>
              <span className="text-sm font-semibold">4.8/5</span>
            </div>
            <div className="flex items-center gap-4 text-xs text-white/60">
              <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="TG" className="h-3 w-[18px]" />Togo</span>
              <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="NE" className="h-3 w-[18px]" />Niger</span>
              <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="ML" className="h-3 w-[18px]" />Mali</span>
            </div>
          </div>
        </div>

        {/* Smartphone stylisé */}
        <div className="relative mt-12 lg:mt-0 lg:flex-1 flex justify-center auth-fade-slide-up auth-delay-5">
          <div className="relative">
            {/* Phone mockup */}
            <div className="relative h-[500px] w-[280px] rounded-3xl border-4 border-white/20 bg-white/10 backdrop-blur-xl shadow-2xl overflow-hidden animate-float">
              {/* Phone notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 h-6 w-24 bg-black/30 rounded-b-xl" />

              {/* Phone screen content */}
              <div className="p-4 pt-10">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-8 w-8 rounded-lg bg-accent/20" />
                  <div className="h-3 w-20 bg-white/20 rounded" />
                </div>
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex gap-3 p-3 rounded-xl bg-white/5">
                      <div className="h-12 w-12 rounded-lg bg-white/10" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-24 bg-white/20 rounded" />
                        <div className="h-2 w-16 bg-white/10 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cartes flottantes */}
            <div className="absolute -left-16 top-20 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 p-4 shadow-lg animate-float-delayed max-w-[200px]">
              <div className="flex items-center gap-2 mb-2">
                <Package size={16} className="text-accent" />
                <span className="text-xs font-semibold">Livraison incluse</span>
              </div>
              <p className="text-xs text-white/70">Installation gratuite sur tout le territoire</p>
            </div>

            <div className="absolute -right-16 top-32 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 p-4 shadow-lg animate-float max-w-[200px]">
              <div className="flex items-center gap-2 mb-2">
                <CreditCard size={16} className="text-accent" />
                <span className="text-xs font-semibold">Paiement flexible</span>
              </div>
              <div className="h-1 w-full bg-white/20 rounded-full mb-2">
                <div className="h-full w-3/4 bg-accent rounded-full" />
              </div>
              <p className="text-xs text-white/70">Versements adaptés à votre budget</p>
            </div>

            <div className="absolute -left-8 bottom-20 rounded-xl bg-gradient-to-r from-accent/20 to-accent/10 backdrop-blur-md border border-accent/30 p-4 shadow-lg animate-slide-diagonal max-w-[200px]">
              <div className="flex items-center gap-2 mb-2">
                <Zap size={16} className="text-accent" />
                <span className="text-xs font-semibold">Nouveau</span>
              </div>
              <p className="text-xs text-white/90">Micro-crédit instantané disponible</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
