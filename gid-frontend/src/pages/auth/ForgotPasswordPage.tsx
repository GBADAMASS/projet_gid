import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { Button, Field, Notice, PhoneInput } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';

/** Écran 08 — Récupération du mot de passe (section J). Nouveau : absent des maquettes. */
export default function ForgotPasswordPage() {
  const { country } = useApp();
  return (
    <AuthLayout>
      <Link to="/connexion" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Retour</Link>
      <span className="mt-6 grid h-12 w-12 place-items-center rounded-card bg-action-soft text-action"><KeyRound size={22} /></span>
      <h1 className="mt-4 text-2xl font-semibold">Mot de passe oublié</h1>
      <p className="mt-1 text-sm text-ink-muted">Nous vous enverrons un code pour définir un nouveau mot de passe.</p>
      <Field label="Numéro de téléphone" className="mt-6"><PhoneInput dialCode={countryOf(country).dialCode} placeholder="90 12 34 56" /></Field>
      <Notice tone="info" className="mt-4">Par sécurité, toutes vos sessions ouvertes seront fermées après le changement.</Notice>
      <Button size="lg" block className="mt-6">Recevoir un code</Button>
    </AuthLayout>
  );
}
