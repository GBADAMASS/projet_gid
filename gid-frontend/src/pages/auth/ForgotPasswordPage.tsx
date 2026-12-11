import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, KeyRound } from 'lucide-react';
import { Button, Field, Notice, PhoneInput } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { requestCode } from '@/data/registration';
import { ApiError } from '@/lib/api';

/** Écran 08 — Récupération du mot de passe par code SMS (section J). Nouveau : absent des maquettes. */
export default function ForgotPasswordPage() {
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
      await requestCode('reset', `${c.dialCode}${digits}`, country);
      nav('/verification');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('phone') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  };

  return (
    <AuthLayout>
      <Link to="/connexion" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Retour</Link>
      <span className="mt-6 grid h-12 w-12 place-items-center rounded-card bg-action-soft text-action"><KeyRound size={22} /></span>
      <h1 className="mt-4 text-2xl font-semibold">Mot de passe oublié</h1>
      <p className="mt-1 text-sm text-ink-muted">Nous vous enverrons un code par SMS pour définir un nouveau mot de passe.</p>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Numéro de téléphone" className="mt-6" error={error && <span className="flex items-center gap-1"><AlertCircle size={13} />{error}</span>}>
          <PhoneInput dialCode={c.dialCode} placeholder="90 12 34 56" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel-national" />
        </Field>
        <Notice tone="info" className="mt-4">Par sécurité, toutes vos sessions ouvertes seront fermées après le changement. Un compte bloqué est débloqué.</Notice>
        <Button size="lg" block className="mt-6" type="submit" disabled={busy}>{busy ? 'Envoi du code…' : 'Recevoir un code'}</Button>
      </form>
    </AuthLayout>
  );
}
