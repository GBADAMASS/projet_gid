import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Circle, Eye, EyeOff } from 'lucide-react';
import { Button, Field, Input, Notice, Stepper } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useApp } from '@/context/AppContext';
import { otpFlow } from '@/data/registration';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Role, User } from '@/types/domain';
import { HOME } from './LoginPage';

/**
 * Écran 06 — Création du mot de passe (section B / J). Source : AZO client_05.
 * Fin de l'inscription (POST /auth/register/complete) ou du mot de passe oublié (POST /auth/password/reset) ;
 * dans les deux cas l'utilisateur est connecté directement.
 */
export default function PasswordPage() {
  const { loginWithToken } = useApp();
  const flow = otpFlow.get();
  const [fullName, setFullName] = useState('');
  const [pwd, setPwd] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  if (!flow?.verificationToken) return <Navigate to="/inscription" replace />;
  const register = flow.purpose === 'register';
  // Nom demandé seulement si aucun dossier terrain n'a été rattaché (sinon il vient du dossier).
  const askName = register && !flow.linked;

  const rules = [
    { ok: pwd.length >= 8, label: '8 caractères minimum' },
    { ok: /\d/.test(pwd), label: 'Au moins 1 chiffre' },
    { ok: /[A-Z]/.test(pwd), label: 'Au moins 1 majuscule' },
    { ok: pwd.length > 0 && pwd === confirm, label: 'Les deux mots de passe sont identiques' },
  ];
  const score = rules.slice(0, 3).filter((r) => r.ok).length;

  const submit = async () => {
    setBusy(true); setError(undefined);
    try {
      const r = await api<{ token: string; user: User }>(register ? '/auth/register/complete' : '/auth/password/reset', {
        body: { verificationToken: flow.verificationToken, password: pwd, password_confirmation: confirm, ...(askName ? { fullName } : {}) },
      });
      otpFlow.clear();
      await loginWithToken(r.token, r.user);
      nav(HOME[r.user.role as Role], { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('password') ?? e.field('fullName') ?? e.field('verificationToken') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  };

  return (
    <AuthLayout>
      {register && <Stepper step={4} total={4} />}
      <h1 className="mt-6 text-2xl font-semibold">{register ? 'Créez votre mot de passe' : 'Nouveau mot de passe'}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {register ? 'Il protège l\'accès à votre portefeuille et à vos reçus.' : 'Toutes vos autres sessions ouvertes seront fermées.'}
      </p>
      {register && flow.linked && flow.dossier && (
        <Notice tone="success" className="mt-4">Dossier {flow.dossier.dossier} rattaché au nom de {flow.dossier.name}.</Notice>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {askName && <Field label="Votre nom complet" className="mt-6" required><Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prénom et nom" autoComplete="name" required /></Field>}
        <Field label="Mot de passe" className={askName ? 'mt-4' : 'mt-6'}>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} value={pwd} onChange={(e) => setPwd(e.target.value)} className="pr-11" autoComplete="new-password" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle" aria-label="Afficher">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </Field>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => <span key={i} className={cn('h-1.5 rounded-full', i < score ? (score === 3 ? 'bg-success' : 'bg-warning') : 'bg-line')} />)}
        </div>
        <Field label="Confirmer le mot de passe" className="mt-4"><Input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
        <ul className="mt-4 space-y-1.5">
          {rules.map((r) => (
            <li key={r.label} className={cn('flex items-center gap-2 text-xs', r.ok ? 'text-success' : 'text-ink-subtle')}>
              {r.ok ? <CheckCircle2 size={14} /> : <Circle size={14} />}{r.label}
            </li>
          ))}
        </ul>
        {error && <Notice tone="danger" icon={<AlertCircle size={16} />} className="mt-4">{error}</Notice>}
        <Button size="lg" block className="mt-6" type="submit" disabled={busy || !rules.every((r) => r.ok) || (askName && !fullName.trim())}>
          {busy ? 'Enregistrement…' : register ? 'Créer mon compte' : 'Enregistrer et me connecter'}
        </Button>
      </form>
    </AuthLayout>
  );
}
