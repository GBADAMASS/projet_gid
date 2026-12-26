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

        {/* Smartphone avec image réaliste */}
        <div className="relative mt-12 lg:mt-0 lg:flex-1 flex justify-center auth-fade-slide-up auth-delay-5">
          <div className="relative animate-float">
            {/* Image de téléphone photoréaliste - SVG de haute qualité */}
            <svg viewBox="0 0 280 580" className="h-[580px] w-[280px] drop-shadow-2xl">
              {/* Corps du téléphone */}
              <defs>
                <linearGradient id="phoneBody" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style={{stopColor: '#1a1a1a'}} />
                  <stop offset="50%" style={{stopColor: '#2d2d2d'}} />
                  <stop offset="100%" style={{stopColor: '#1a1a1a'}} />
                </linearGradient>
                <linearGradient id="screenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style={{stopColor: '#14336B'}} />
                  <stop offset="100%" style={{stopColor: '#0d1f3d'}} />
                </linearGradient>
                <filter id="screenGlow">
                  <feGaussianBlur stdDeviation="2" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Frame du téléphone */}
              <rect x="10" y="10" width="260" height="560" rx="40" fill="url(#phoneBody)" />
              <rect x="10" y="10" width="260" height="560" rx="40" fill="none" stroke="#3d3d3d" strokeWidth="8" />
              <rect x="10" y="10" width="260" height="560" rx="40" fill="none" stroke="#4a4a4a" strokeWidth="2" />

              {/* Reflet sur le cadre */}
              <rect x="10" y="10" width="260" height="560" rx="40" fill="url(#phoneBody)" opacity="0.3" />

              {/* Écran */}
              <rect x="18" y="18" width="244" height="544" rx="36" fill="url(#screenGradient)" />

              {/* Dynamic Island */}
              <rect x="85" y="28" width="110" height="28" rx="14" fill="#000" />
              <ellipse cx="105" cy="42" rx="6" ry="6" fill="#1a1a1a" />
              <ellipse cx="105" cy="42" rx="4" ry="4" fill="#0d0d0d" />

              {/* Reflet d'écran */}
              <rect x="18" y="18" width="244" height="544" rx="36" fill="url(#screenGradient)" opacity="0.1" />

              {/* Barre de statut */}
              <text x="30" y="65" fill="white" fontSize="12" fontWeight="600">9:41</text>
              <text x="230" y="65" fill="white" fontSize="10">5G</text>
              <rect x="200" y="58" width="4" height="6" rx="1" fill="white" />
              <rect x="206" y="56" width="4" height="8" rx="1" fill="white" />
              <rect x="212" y="54" width="4" height="10" rx="1" fill="white" />
              <rect x="218" y="52" width="4" height="12" rx="1" fill="white" />
              <rect x="224" y="56" width="6" height="8" rx="1" fill="white" />
              <rect x="231" y="56" width="6" height="8" rx="1" fill="#4ade80" />

              {/* Header app */}
              <text x="30" y="95" fill="white" fontSize="14" fontWeight="600">Catalogue</text>
              <circle cx="250" cy="92" r="3" fill="#F5B700" />
              <circle cx="250" cy="92" r="3" fill="none" stroke="white" strokeWidth="1" opacity="0.3" />

              {/* Produits */}
              <g transform="translate(30, 110)">
                {/* Produit 1 */}
                <rect x="0" y="0" width="220" height="60" rx="12" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                <rect x="10" y="10" width="40" height="40" rx="8" fill="rgba(255,255,255,0.15)" />
                <text x="20" y="35" fill="rgba(255,255,255,0.5)" fontSize="20">📷</text>
                <text x="60" y="25" fill="white" fontSize="12" fontWeight="600">Appareil Photo Pro</text>
                <text x="60" y="42" fill="rgba(255,255,255,0.5)" fontSize="10">Canon EOS R5</text>
                <text x="60" y="52" fill="#F5B700" fontSize="11" fontWeight="700">450 000 FCFA</text>

                {/* Produit 2 */}
                <rect x="0" y="70" width="220" height="60" rx="12" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                <rect x="10" y="80" width="40" height="40" rx="8" fill="rgba(255,255,255,0.15)" />
                <text x="20" y="105" fill="rgba(255,255,255,0.5)" fontSize="20">🚁</text>
                <text x="60" y="95" fill="white" fontSize="12" fontWeight="600">Drone 4K</text>
                <text x="60" y="112" fill="rgba(255,255,255,0.5)" fontSize="10">DJI Mavic 3</text>
                <text x="60" y="122" fill="#F5B700" fontSize="11" fontWeight="700">320 000 FCFA</text>

                {/* Produit 3 */}
                <rect x="0" y="140" width="220" height="60" rx="12" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                <rect x="10" y="150" width="40" height="40" rx="8" fill="rgba(255,255,255,0.15)" />
                <text x="20" y="175" fill="rgba(255,255,255,0.5)" fontSize="20">🎧</text>
                <text x="60" y="165" fill="white" fontSize="12" fontWeight="600">Casque Audio</text>
                <text x="60" y="182" fill="rgba(255,255,255,0.5)" fontSize="10">Sony WH-1000XM5</text>
                <text x="60" y="192" fill="#F5B700" fontSize="11" fontWeight="700">85 000 FCFA</text>
              </g>

              {/* Home indicator */}
              <rect x="128" y="545" width="24" height="3" rx="1.5" fill="rgba(255,255,255,0.3)" />

              {/* Boutons physiques */}
              <rect x="8" y="100" width="2" height="30" rx="1" fill="#3d3d3d" />
              <rect x="8" y="140" width="2" height="30" rx="1" fill="#3d3d3d" />
              <rect x="270" y="110" width="2" height="20" rx="1" fill="#3d3d3d" />
            </svg>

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
