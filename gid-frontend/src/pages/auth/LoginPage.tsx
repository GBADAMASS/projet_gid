import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field, Flag, Input, Notice, PhoneInput, Segmented } from '@/components/ui';
import { AuthCardHeader, AuthLayout } from '@/components/layout/AuthLayout';
import { ROLE_LABEL } from '@/components/layout/navigation';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { api, ApiError, consumeSessionExpired, TwoFactorChallenge } from '@/lib/api';
import type { User } from '@/types/domain';
import type { Role } from '@/types/domain';

export const HOME: Record<Role, string> = {
  client: '/client/catalogue',
  agent: '/agent',
  comptable: '/compta',
  superviseur: '/supervision',
  direction: '/direction',
  admin: '/direction',
  magasinier: '/magasinier',
  livreur: '/livreur',
  commercial: '/prospection',
  agent_recouvrement: '/compta/recouvrement',
};

type Mode = 'phone' | 'email';

// Un seul schéma : la règle du champ « login » dépend du mode choisi (téléphone ou e-mail).
const schema = z.object({
  mode: z.enum(['phone', 'email']),
  login: z.string(),
  password: z.string().min(1, 'Mot de passe requis'),
}).superRefine((v, ctx) => {
  if (v.mode === 'phone' && v.login.replace(/\D/g, '').length < 8) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['login'], message: 'Numéro de téléphone incomplet' });
  }
  if (v.mode === 'email' && !z.string().email().safeParse(v.login.trim()).success) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['login'], message: 'Adresse e-mail invalide' });
  }
});
type FormValues = z.infer<typeof schema>;

const REMEMBER_KEY = 'gid.loginPhone';
const MODE_KEY = 'gid.loginMode';

/**
 * Écran 07 — Connexion unique (tous profils ; le rôle vient du compte).
 * Source : Onboarding acc_s_03 (retenu). Doublons écartés : ALY 2 ×3 pays, ALY 2c, AZO client_06, Camara connexion_gid.
 */
export default function LoginPage() {
  const { country, login, loginAs, loginWithToken } = useApp();
  const c = countryOf(country);
  const [show, setShow] = useState(false);
  const [apiError, setApiError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [expired] = useState(consumeSessionExpired);
  const [challenge, setChallenge] = useState<TwoFactorChallenge>();
  const [code, setCode] = useState('');
  const remembered = localStorage.getItem(REMEMBER_KEY) ?? '';
  const [remember, setRemember] = useState(remembered !== '');
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) === 'email' ? 'email' : 'phone'));
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const { register, handleSubmit, setValue, clearErrors, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema), defaultValues: { mode, login: remembered, password: '' },
  });
  const switchMode = (m: Mode) => {
    setMode(m); setApiError(undefined); clearErrors();
    setValue('mode', m);
    setValue('login', m === (localStorage.getItem(MODE_KEY) ?? 'phone') ? remembered : '');
  };

  const run = async (fn: () => Promise<{ role: Role }>) => {
    setBusy(true); setApiError(undefined);
    try { const u = await fn(); nav(from ?? HOME[u.role], { replace: true }); }
    catch (e) {
      if (e instanceof TwoFactorChallenge) { setChallenge(e); setCode(e.devCode ?? ''); return; }
      setApiError(e instanceof ApiError ? (e.field('identifier') ?? e.field('phone') ?? e.field('password') ?? e.field('code') ?? e.message) : 'Erreur inattendue');
    }
    finally { setBusy(false); }
  };
  // Le champ affiche déjà l'indicatif : s'il est retapé (« +228 90 12 34 56 »), on ne le garde qu'une fois.
  const localNumber = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const dial = c.dialCode.replace(/\D/g, '');
    return digits.length > 8 && digits.startsWith(dial) ? digits.slice(dial.length) : digits;
  };
  const submit = handleSubmit((v) => {
    if (remember) { localStorage.setItem(REMEMBER_KEY, v.login.trim()); localStorage.setItem(MODE_KEY, mode); }
    else { localStorage.removeItem(REMEMBER_KEY); localStorage.removeItem(MODE_KEY); }
    const identifier = mode === 'phone' ? `${c.dialCode}${localNumber(v.login)}` : v.login.trim().toLowerCase();
    return run(() => login(identifier, v.password));
  });
  const go = (r: Role) => run(() => loginAs(r));
  // Double authentification : le code reçu par SMS (affiché en développement) ouvre la session.
  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    return run(async () => {
      const { token, user } = await api<{ token: string; user: User }>('/auth/2fa/verify',
        { body: { challengeId: challenge.challengeId, country: challenge.country, code } });
      return loginWithToken(token, user);
    });
  };

  if (challenge) {
    return (
      <AuthLayout>
        <AuthCardHeader title="Vérification"
          subtitle={`Saisissez le code à 6 chiffres envoyé par ${challenge.channel === 'email' ? 'e-mail' : 'SMS'}. Il expire dans 10 minutes.`} />
        <form className="mt-6 space-y-4" onSubmit={verify}>
          <Field label="Code de vérification" required error={apiError}>
            <Input value={code} onChange={(ev) => setCode(ev.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric"
              autoComplete="one-time-code" placeholder="000000" className="num text-center text-lg tracking-[0.5em]" invalid={!!apiError} autoFocus />
          </Field>
          {challenge.devCode && <p className="text-xs text-ink-subtle">Développement : code pré-rempli ({challenge.devCode}).</p>}
          <button type="submit" disabled={busy || code.length !== 6}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-base font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {busy ? 'Vérification…' : <>Valider <ArrowRight size={18} /></>}
          </button>
          <button type="button" onClick={() => { setChallenge(undefined); setApiError(undefined); }} className="w-full text-sm font-semibold text-brand hover:underline">
            Revenir à la connexion
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthCardHeader title="Connexion"
        subtitle="Connectez-vous avec votre numéro de téléphone ou votre adresse e-mail. Clients, agents et équipes GID utilisent le même accès." />

      <div className="mt-4 flex justify-center">
        <Link to="/pays?suite=connexion" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-action">
          <Flag code={country} className="h-3 w-[18px]" />{c.name} · <span className="text-action">Changer de pays</span>
        </Link>
      </div>

      {expired && (
        <Notice tone="warning" className="mt-5" icon={<AlertTriangle size={18} />}>
          Par sécurité, votre session a été fermée. Reconnectez-vous pour continuer.
        </Notice>
      )}

      <form className="mt-5 space-y-4" onSubmit={submit}>
        <Segmented className="grid w-full grid-cols-2" value={mode} onChange={switchMode}
          options={[{ value: 'phone', label: 'Téléphone' }, { value: 'email', label: 'E-mail' }]} />
        {mode === 'phone' ? (
          <Field label="Numéro de téléphone" required error={errors.login?.message}>
            <PhoneInput key="phone" dialCode={c.dialCode} placeholder="90 12 34 56" autoComplete="tel" inputMode="tel" invalid={!!errors.login} {...register('login')} />
          </Field>
        ) : (
          <Field label="Adresse e-mail" required error={errors.login?.message}>
            <div className="relative">
              <Mail size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
              <Input key="email" type="email" placeholder="prenom.nom@entreprise.com" autoComplete="username" inputMode="email"
                invalid={!!errors.login} className="pl-10" {...register('login')} />
            </div>
          </Field>
        )}
        <Field label="Mot de passe" required error={apiError ?? errors.password?.message}>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <Input type={show ? 'text' : 'password'} placeholder="Votre mot de passe" invalid={!!(apiError ?? errors.password)} className="pl-10 pr-11" autoComplete="current-password" {...register('password')} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center text-ink-subtle hover:text-ink" aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-ink-muted">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-line-strong accent-[rgb(var(--brand))]" />
            Se souvenir de mon identifiant
          </label>
          <Link to="/mot-de-passe-oublie" className="text-sm font-semibold text-brand hover:underline">Mot de passe oublié</Link>
        </div>
        <button type="submit" disabled={busy}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-base font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? 'Connexion…' : <>Se connecter <ArrowRight size={18} /></>}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-muted">Pas encore de compte ? <Link to="/pays" className="font-semibold text-brand hover:underline">Créer un compte</Link></p>

      {(import.meta.env.DEV || new URLSearchParams(window.location.search).has('demo')) && (
        <div className="mt-6 rounded-card border border-dashed border-line-strong p-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">Démo — se connecter en tant que <span className="normal-case">(mot de passe : *****)</span></p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(HOME) as Role[]).map((r) => (
              <button key={r} type="button" disabled={busy} onClick={() => go(r)} className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium hover:border-action hover:text-action">{ROLE_LABEL[r]}</button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
