import { Link } from 'react-router-dom';
import { ArrowRight, Smartphone, Bell, Globe, Package, CreditCard, Zap } from 'lucide-react';
import { Flag } from '@/components/ui';
import { Logo } from '@/components/layout/Logo';

/** Écran 01 — Lancement. Design exact sans stores/étoiles/grille. */
export default function SplashPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-brand via-brand-700 to-brand-900 text-white">
      {/* Éléments lumineux circulaires */}
      <div className="pointer-events-none absolute top-1/4 right-1/4 h-64 w-64 rounded-full bg-accent/10 blur-3xl animate-pulse-soft" />
      <div className="pointer-events-none absolute bottom-1/4 left-1/4 h-48 w-48 rounded-full bg-signal/10 blur-3xl animate-pulse-soft" style={{ animationDelay: '1.5s' }} />

      {/* Header avec navigation */}
      <header className="relative px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo inverted />
          <nav className="hidden md:flex items-center gap-8 text-sm">
            <a href="#" className="text-white/60 hover:text-white transition-colors">Nos Services</a>
            <a href="#" className="text-white/60 hover:text-white transition-colors">Aide</a>
            <a href="#" className="text-white/60 hover:text-white transition-colors">Contact</a>
          </nav>
          <div className="flex items-center gap-4">
            <Bell size={20} className="text-white/60 hover:text-white transition-colors cursor-pointer" />
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 hover:bg-white/20 transition-all cursor-pointer">
              <Globe size={18} className="text-accent" />
              <span className="text-sm font-medium">FR</span>
            </div>
          </div>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-6 pb-12 lg:flex-row lg:gap-20">
        {/* Contenu texte */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left lg:flex-1">
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl auth-fade-slide-up auth-delay-1">
            Équipez-vous aujourd'hui,<br />
            <span className="text-accent">payez à votre rythme.</span>
          </h1>
          <p className="mt-6 text-lg text-white/70 max-w-xl auth-fade-in auth-delay-2">
            Consultez le catalogue de votre pays, suivez vos versements et téléchargez vos reçus.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 auth-fade-slide-up auth-delay-3">
            <Link to="/pays" className="flex h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-accent to-accent/90 font-semibold text-brand shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 px-8">
              Commencer <ArrowRight size={18} />
            </Link>
            <Link to="/connexion" className="flex h-12 items-center justify-center rounded-lg border border-white/25 font-medium text-white hover:bg-white/5 hover:border-white/40 transition-all duration-200 px-8">
              J'ai déjà un compte
            </Link>
          </div>

          {/* Carte micro-crédit à gauche */}
          <div className="mt-10 rounded-xl bg-gradient-to-r from-accent/20 to-accent/10 backdrop-blur-md border border-accent/30 p-5 shadow-lg animate-float max-w-[280px] auth-fade-slide-up auth-delay-4">
            <div className="flex items-center gap-2 mb-2">
              <Zap size={18} className="text-accent" />
              <span className="text-sm font-bold text-accent">Nouveau</span>
            </div>
            <p className="text-sm font-semibold mb-1">Micro-crédit instantané disponible</p>
            <p className="text-xs text-white/80">Équipez-vous dès aujourd'hui sans attente</p>
          </div>
        </div>

        {/* Smartphone avec produits */}
        <div className="relative mt-12 lg:mt-0 lg:flex-1 flex justify-center auth-fade-slide-up auth-delay-5">
          <div className="relative">
            {/* Phone frame réaliste */}
            <div className="relative h-[580px] w-[300px] animate-float">
              {/* Corps du téléphone */}
              <div className="absolute inset-0 rounded-[3rem] bg-gradient-to-b from-gray-800 to-gray-900 shadow-2xl" />
              <div className="absolute inset-0 rounded-[3rem] border-4 border-gray-700" />
              <div className="absolute inset-0 rounded-[3rem] border border-gray-600/50" />

              {/* Bouton power */}
              <div className="absolute -right-1 top-32 h-8 w-1 rounded-r bg-gray-700" />

              {/* Bouton volume */}
              <div className="absolute -left-1 top-24 h-10 w-1 rounded-l bg-gray-700" />
              <div className="absolute -left-1 top-40 h-10 w-1 rounded-l bg-gray-700" />

              {/* Écran */}
              <div className="absolute inset-2 rounded-[2.5rem] bg-gradient-to-br from-brand to-brand-700 overflow-hidden">
                {/* Notch dynamique */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 h-8 w-32 bg-black rounded-b-2xl z-10">
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-gray-900 z-10" />
                  <div className="absolute top-2 left-8 h-1.5 w-1.5 rounded-full bg-gray-800" />
                </div>

                {/* Header app */}
                <div className="px-5 pt-12 pb-4 flex items-center justify-between bg-gradient-to-b from-black/30 to-transparent">
                  <div className="text-xs font-medium text-white">Catalogue</div>
                  <div className="flex gap-1.5">
                    <div className="h-2 w-2 rounded-full bg-accent" />
                    <div className="h-2 w-2 rounded-full bg-white/30" />
                  </div>
                </div>

                {/* Contenu produits */}
                <div className="px-4 space-y-3">
                  {/* Produit 1 */}
                  <div className="flex gap-3 p-4 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm">
                    <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center border border-white/10 shadow-lg">
                      <Smartphone size={28} className="text-white/50" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-white">Appareil Photo Pro</div>
                      <div className="text-xs text-white/50">Canon EOS R5</div>
                      <div className="text-sm font-bold text-accent mt-1">450 000 FCFA</div>
                    </div>
                  </div>

                  {/* Produit 2 */}
                  <div className="flex gap-3 p-4 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm">
                    <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center border border-white/10 shadow-lg">
                      <Smartphone size={28} className="text-white/50" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-white">Drone 4K</div>
                      <div className="text-xs text-white/50">DJI Mavic 3</div>
                      <div className="text-sm font-bold text-accent mt-1">320 000 FCFA</div>
                    </div>
                  </div>

                  {/* Produit 3 */}
                  <div className="flex gap-3 p-4 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm">
                    <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-white/20 to-white/5 flex items-center justify-center border border-white/10 shadow-lg">
                      <Smartphone size={28} className="text-white/50" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-white">Casque Audio</div>
                      <div className="text-xs text-white/50">Sony WH-1000XM5</div>
                      <div className="text-sm font-bold text-accent mt-1">85 000 FCFA</div>
                    </div>
                  </div>
                </div>

                {/* Barre home indicator */}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 h-1 w-32 bg-white/30 rounded-full" />
              </div>
            </div>

            {/* Carte Livraison */}
            <div className="absolute -left-20 top-24 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 p-4 shadow-lg animate-float-delayed max-w-[220px]">
              <div className="flex items-center gap-2 mb-2">
                <Package size={18} className="text-accent" />
                <span className="text-sm font-bold">Livraison & Installation</span>
              </div>
              <p className="text-xs text-white/70">Incluses partout au Togo, Niger et Mali</p>
            </div>

            {/* Carte Paiement flexible */}
            <div className="absolute -right-20 top-36 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 p-4 shadow-lg animate-float max-w-[220px]">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard size={18} className="text-accent" />
                <span className="text-sm font-bold">Flexible paiement</span>
              </div>
              <div className="h-2 w-full bg-white/20 rounded-full mb-2">
                <div className="h-full w-3/4 bg-accent rounded-full" />
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white/60">Versement mensuel</span>
                <span className="font-bold text-accent">12 000 FCFA</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer avec drapeaux seulement */}
      <footer className="relative px-6 py-8 sm:px-10">
        <div className="mx-auto max-w-7xl flex items-center justify-center gap-4 text-sm text-white/60">
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="TG" className="h-4 w-[20px]" />Togo</span>
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="NE" className="h-4 w-[20px]" />Niger</span>
          <span className="flex items-center gap-1.5 hover:text-white/80 transition-colors"><Flag code="ML" className="h-4 w-[20px]" />Mali</span>
        </div>
      </footer>
    </div>
  );
}
