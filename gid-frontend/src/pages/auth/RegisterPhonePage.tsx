import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, MessageCircle, MessageSquareText } from 'lucide-react';
import { Button, Field, Flag, PhoneInput, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { requestCode } from '@/data/registration';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';

/** Écran 03 — Saisie du téléphone + envoi du code de vérification par SMS (POST /auth/register/otp). Source : Onboarding acc_s_02. */
export default function RegisterPhonePage() {
  const { country } = useApp();
  const c = countryOf(country);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const digits = phone.replace(/\D/g, '');

  const submit = async () => {
    if (digits.length !== 8) return setError('Saisissez les 8 chiffres de votre numéro.');
    setBusy(true); setError(undefined);
    try {
      await requestCode('register', `${c.dialCode}${digits}`, country);
      nav('/verification');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('phone') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  };

  return (
    <AuthLayout>
      <div className="flex items-center gap-3">
        <Link to="/pays" className="text-ink-muted hover:text-ink" aria-label="Retour"><ArrowLeft size={20} /></Link>
        <Stepper step={2} total={4} />
      </div>
      <span className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium"><Flag code={country} className="h-3 w-[18px]" />{c.name}</span>
      <h1 className="mt-3 text-2xl font-semibold">Créer mon compte</h1>
      <p className="mt-1 text-sm text-ink-muted">Votre numéro sert d'identifiant. Si un agent GID vous a déjà enregistré, votre dossier sera retrouvé automatiquement.</p>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Numéro de téléphone" className="mt-6" error={error && <span className="flex items-center gap-1"><AlertCircle size={13} />{error}</span>}>
          <PhoneInput dialCode={c.dialCode} placeholder="90 12 34 56" autoFocus value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel-national" />
        </Field>
        <p className="label mt-5">Recevoir le code par</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-action bg-white p-3 text-sm font-medium text-action ring-2 ring-action/15"><MessageSquareText size={18} />SMS</div>
          <div className={cn('flex items-center gap-2.5 rounded-lg border border-line bg-surface p-3 text-sm font-medium text-ink-subtle')} aria-disabled="true">
            <MessageCircle size={18} />WhatsApp<span className="ml-auto rounded-full bg-surface-muted px-1.5 text-[10px] uppercase">bientôt</span>
          </div>
        </div>
        <Button size="lg" block className="mt-6" type="submit" disabled={busy}>{busy ? 'Envoi du code…' : 'Recevoir mon code'}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-muted">Déjà inscrit ? <Link to="/connexion" className="font-medium text-action">Se connecter</Link></p>
    </AuthLayout>
  );
}
