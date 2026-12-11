import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, Settings2, Wifi, WifiOff, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { COUNTRIES } from '@/data/store';
import type { CountryCode } from '@/types/domain';

/** Barre de démonstration (à retirer en production) : pays, connectivité, index des écrans. */
export function DevToolbar() {
  const { country, setCountry, online, setOnline } = useApp();
  const [open, setOpen] = useState(false);
  if (!import.meta.env.DEV) return null;
  return (
    <div className="fixed bottom-20 right-4 z-50 lg:bottom-4">
      {open ? (
        <div className="w-64 rounded-card border border-line bg-white p-3 text-xs shadow-pop">
          <div className="mb-2 flex items-center justify-between font-semibold text-ink">Démo GID<button onClick={() => setOpen(false)} aria-label="Fermer"><X size={14} /></button></div>
          <label className="label">Pays de l'utilisateur</label>
          <select className="input h-9" value={country} onChange={(e) => setCountry(e.target.value as CountryCode)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <button onClick={() => setOnline(!online)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-line py-2 font-medium">
            {online ? <><WifiOff size={14} />Simuler hors ligne</> : <><Wifi size={14} />Revenir en ligne</>}
          </button>
          <Link to="/ecrans" className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-brand py-2 font-medium text-white"><LayoutGrid size={14} />Index des écrans</Link>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white shadow-pop" aria-label="Outils de démo"><Settings2 size={18} /></button>
      )}
    </div>
  );
}
