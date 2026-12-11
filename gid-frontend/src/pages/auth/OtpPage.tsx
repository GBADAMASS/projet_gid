import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';

/** Écran 04 — Vérification du code à 6 chiffres. Source : ALY 2b + AZO client_04 (fusionnés). */
export default function OtpPage() {
  const { country } = useApp();
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [seconds, setSeconds] = useState(45);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const nav = useNavigate();

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const set = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1);
    setCode((c) => c.map((x, j) => (j === i ? d : x)));
    if (d && i < 5) refs.current[i + 1]?.focus();
  };

  return (
    <AuthLayout>
      <div className="flex items-center gap-3">
        <Link to="/inscription" className="text-ink-muted hover:text-ink" aria-label="Retour"><ArrowLeft size={20} /></Link>
        <Stepper step={3} total={4} />
      </div>
      <h1 className="mt-6 text-2xl font-semibold">Vérifiez votre numéro</h1>
      <p className="mt-1 text-sm text-ink-muted">Code envoyé par SMS au <span className="font-medium text-ink num">{countryOf(country).dialCode} 90 12 34 56</span>.</p>
      <div className="mt-6 flex justify-between gap-2">
        {code.map((d, i) => (
          <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} inputMode="numeric" maxLength={1} aria-label={`Chiffre ${i + 1}`}
            onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Backspace' && !d && i > 0) refs.current[i - 1]?.focus(); }}
            className="input h-14 w-full text-center text-xl font-semibold num" />
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        {seconds > 0 ? <>Renvoyer le code dans <span className="num font-medium text-ink">00:{String(seconds).padStart(2, '0')}</span></> :
          <button className="font-medium text-action" onClick={() => setSeconds(45)}>Renvoyer le code</button>}
        {' · '}<Link to="/inscription" className="font-medium text-action">Changer de canal</Link>
      </p>
      <Button size="lg" block className="mt-6" disabled={code.some((x) => !x)} onClick={() => nav('/rattachement')}>Vérifier</Button>
    </AuthLayout>
  );
}
