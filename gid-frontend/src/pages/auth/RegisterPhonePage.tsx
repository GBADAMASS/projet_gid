import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageCircle, MessageSquareText } from 'lucide-react';
import { Button, Field, Flag, PhoneInput, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';

/** Écran 03 — Saisie du téléphone + canal de vérification. Source : Onboarding acc_s_02. */
export default function RegisterPhonePage() {
  const { country } = useApp();
  const c = countryOf(country);
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('sms');
  const nav = useNavigate();
  return (
    <AuthLayout>
      <div className="flex items-center gap-3">
        <Link to="/pays" className="text-ink-muted hover:text-ink" aria-label="Retour"><ArrowLeft size={20} /></Link>
        <Stepper step={2} total={4} />
      </div>
      <span className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium"><Flag code={country} className="h-3 w-[18px]" />{c.name}</span>
      <h1 className="mt-3 text-2xl font-semibold">Créer mon compte</h1>
      <p className="mt-1 text-sm text-ink-muted">Votre numéro sert d'identifiant. Si un agent GID vous a déjà enregistré, votre dossier sera retrouvé automatiquement.</p>
      <Field label="Numéro de téléphone" className="mt-6"><PhoneInput dialCode={c.dialCode} placeholder="90 12 34 56" autoFocus /></Field>
      <p className="label mt-5">Recevoir le code par</p>
      <div className="grid grid-cols-2 gap-3">
        {([['sms', 'SMS', MessageSquareText], ['whatsapp', 'WhatsApp', MessageCircle]] as const).map(([v, l, I]) => (
          <button key={v} onClick={() => setChannel(v)}
            className={cn('flex items-center gap-2.5 rounded-lg border bg-white p-3 text-sm font-medium', channel === v ? 'border-action text-action ring-2 ring-action/15' : 'border-line text-ink')}>
            <I size={18} />{l}
          </button>
        ))}
      </div>
      <Button size="lg" block className="mt-6" onClick={() => nav('/verification')}>Recevoir mon code</Button>
      <p className="mt-4 text-center text-sm text-ink-muted">Déjà inscrit ? <Link to="/connexion" className="font-medium text-action">Se connecter</Link></p>
    </AuthLayout>
  );
}
