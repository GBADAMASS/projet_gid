import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Button, Notice, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { otpFlow, requestCode, type DossierSummary } from '@/data/registration';
import { ApiError, api } from '@/lib/api';

/**
 * Écran 04 — Vérification du code à 6 chiffres reçu par SMS (inscription ou mot de passe oublié).
 * Source : ALY 2b + AZO client_04 (fusionnés).
 */
export default function OtpPage() {
  const [flow, setFlow] = useState(otpFlow.get);
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const nav = useNavigate();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!flow) return <Navigate to="/inscription" replace />;
  const register = flow.purpose === 'register';
  const back = register ? '/inscription' : '/mot-de-passe-oublie';
  const seconds = Math.max(0, Math.ceil((flow.resendAt - now) / 1000));

  /** Saisie chiffre par chiffre ; un code collé (6 chiffres) remplit toutes les cases. */
  const set = (i: number, v: string) => {
    const d = v.replace(/\D/g, '');
    if (d.length === 6) { setCode(d.split('')); refs.current[5]?.focus(); return; }
    const one = d.slice(-1);
    setCode((c) => c.map((x, j) => (j === i ? one : x)));
    if (one && i < 5) refs.current[i + 1]?.focus();
  };

  const verify = async () => {
    setBusy(true); setError(undefined);
    try {
      const r = await api<{ verificationToken: string; dossier?: DossierSummary | null }>(
        register ? '/auth/register/verify' : '/auth/password/verify', { body: { phone: flow.phone, code: code.join('') } });
      otpFlow.patch({ verificationToken: r.verificationToken, dossier: r.dossier ?? null, linked: false, devCode: undefined });
      nav(register && r.dossier ? '/rattachement' : '/mot-de-passe');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('code') ?? e.message) : 'Erreur inattendue');
      setCode(Array(6).fill(''));
      refs.current[0]?.focus();
    } finally { setBusy(false); }
  };

  const resend = async () => {
    setError(undefined);
    try { setFlow(await requestCode(flow.purpose, flow.phone, flow.country)); setCode(Array(6).fill('')); }
    catch (e) { setError(e instanceof ApiError ? (e.field('phone') ?? e.message) : 'Erreur inattendue'); }
  };

  return (
    <AuthLayout>
      <div className="flex items-center gap-3">
        <Link to={back} className="text-ink-muted hover:text-ink" aria-label="Retour"><ArrowLeft size={20} /></Link>
        {register && <Stepper step={3} total={4} />}
      </div>
      <h1 className="mt-6 text-2xl font-semibold">Vérifiez votre numéro</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {register ? 'Code envoyé par SMS au ' : 'Si un compte existe pour ce numéro, un code a été envoyé par SMS au '}
        <span className="font-medium text-ink num">{flow.displayPhone}</span>. Il est valable 10 minutes.
      </p>
      {flow.devCode && <Notice tone="info" className="mt-4">Mode développement (SMS non envoyé) : code <b className="num">{flow.devCode}</b></Notice>}
      <form onSubmit={(e) => { e.preventDefault(); verify(); }}>
        <div className="mt-6 flex justify-between gap-2">
          {code.map((d, i) => (
            <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} inputMode="numeric" aria-label={`Chiffre ${i + 1}`}
              autoComplete={i === 0 ? 'one-time-code' : 'off'} autoFocus={i === 0}
              onChange={(e) => set(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Backspace' && !d && i > 0) refs.current[i - 1]?.focus(); }}
              className="input h-14 w-full text-center text-xl font-semibold num" />
          ))}
        </div>
        {error && <p className="mt-3 flex items-center gap-1 text-xs text-danger"><AlertCircle size={13} />{error}</p>}
        <p className="mt-4 text-sm text-ink-muted">
          {seconds > 0 ? <>Renvoyer le code dans <span className="num font-medium text-ink">00:{String(seconds).padStart(2, '0')}</span></> :
            <button type="button" className="font-medium text-action" onClick={resend}>Renvoyer le code</button>}
          {' · '}<Link to={back} className="font-medium text-action">Changer de numéro</Link>
        </p>
        <Button size="lg" block className="mt-6" type="submit" disabled={busy || code.some((x) => !x)}>{busy ? 'Vérification…' : 'Vérifier'}</Button>
      </form>
    </AuthLayout>
  );
}
