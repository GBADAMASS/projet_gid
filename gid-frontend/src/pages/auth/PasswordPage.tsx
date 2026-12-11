import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Eye, EyeOff } from 'lucide-react';
import { Button, Field, Input, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { cn } from '@/lib/cn';

/** Écran 06 — Création du mot de passe (section B / J). Source : AZO client_05. */
export default function PasswordPage() {
  const [pwd, setPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const nav = useNavigate();
  const rules = [
    { ok: pwd.length >= 8, label: '8 caractères minimum' },
    { ok: /\d/.test(pwd), label: 'Au moins 1 chiffre' },
    { ok: /[A-Z]/.test(pwd), label: 'Au moins 1 majuscule' },
    { ok: pwd.length > 0 && pwd === confirm, label: 'Les deux mots de passe sont identiques' },
  ];
  const score = rules.slice(0, 3).filter((r) => r.ok).length;
  return (
    <AuthLayout>
      <Stepper step={4} total={4} />
      <h1 className="mt-6 text-2xl font-semibold">Créez votre mot de passe</h1>
      <p className="mt-1 text-sm text-ink-muted">Il protège l'accès à votre portefeuille et à vos reçus.</p>
      <Field label="Mot de passe" className="mt-6">
        <div className="relative">
          <Input type={show ? 'text' : 'password'} value={pwd} onChange={(e) => setPwd(e.target.value)} className="pr-11" />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle" aria-label="Afficher">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </div>
      </Field>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => <span key={i} className={cn('h-1.5 rounded-full', i < score ? (score === 3 ? 'bg-success' : 'bg-warning') : 'bg-line')} />)}
      </div>
      <Field label="Confirmer le mot de passe" className="mt-4"><Input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      <ul className="mt-4 space-y-1.5">
        {rules.map((r) => (
          <li key={r.label} className={cn('flex items-center gap-2 text-xs', r.ok ? 'text-success' : 'text-ink-subtle')}>
            {r.ok ? <CheckCircle2 size={14} /> : <Circle size={14} />}{r.label}
          </li>
        ))}
      </ul>
      <Button size="lg" block className="mt-6" disabled={!rules.every((r) => r.ok)} onClick={() => nav('/client/catalogue')}>Créer mon compte</Button>
    </AuthLayout>
  );
}
