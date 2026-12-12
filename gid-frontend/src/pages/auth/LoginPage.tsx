import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Field, Flag, Input, PhoneInput } from '@/components/ui';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { ROLE_LABEL } from '@/components/layout/navigation';
import { useApp } from '@/context/AppContext';
import { countryOf } from '@/data/store';
import { ApiError } from '@/lib/api';
import type { Role } from '@/types/domain';

export const HOME: Record<Role, string> = {
  client: '/client/catalogue',
  agent: '/agent',
  comptable: '/compta',
  superviseur: '/supervision',
  direction: '/direction',
  admin: '/direction',
  magasinier: '/magasinier/inventaire',
  livreur: '/livreur/tournee',
  commercial: '/prospection',
  agent_recouvrement: '/compta/recouvrement',
};

const schema = z.object({
  phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 8, 'Numéro de téléphone incomplet'),
  password: z.string().min(1, 'Mot de passe requis'),
});
type FormValues = z.infer<typeof schema>;

/**
 * Écran 07 — Connexion unique (tous profils ; le rôle vient du compte).
 * Source : Onboarding acc_s_03 (retenu). Doublons écartés : ALY 2 ×3 pays, ALY 2c, AZO client_06, Camara connexion_gid.
 */
export default function LoginPage() {
  const { country, login, loginAs } = useApp();
  const c = countryOf(country);
  const [show, setShow] = useState(false);
  const [apiError, setApiError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const run = async (fn: () => Promise<{ role: Role }>) => {
    setBusy(true); setApiError(undefined);
    try { const u = await fn(); nav(from ?? HOME[u.role], { replace: true }); }
    catch (e) { setApiError(e instanceof ApiError ? (e.field('phone') ?? e.field('password') ?? e.message) : 'Erreur inattendue'); }
    finally { setBusy(false); }
  };
  const submit = handleSubmit((v) => run(() => login(`${c.dialCode}${v.phone.replace(/\D/g, '')}`, v.password)));
  const go = (r: Role) => run(() => loginAs(r));

  return (
    <AuthLayout>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-action">Connexion</p>
        <Link to="/pays" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium">
          <Flag code={country} className="h-3 w-[18px]" />{c.name} · <span className="text-action">Changer</span>
        </Link>
      </div>
      <h1 className="mt-2 text-2xl font-semibold">Bon retour</h1>
      <p className="mt-1 text-sm text-ink-muted">Clients, agents et équipes GID utilisent le même accès.</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <Field label="Numéro de téléphone" required error={errors.phone?.message}>
          <PhoneInput dialCode={c.dialCode} placeholder="90 12 34 56" autoComplete="tel" {...register('phone')} />
        </Field>
        <Field label="Mot de passe" required error={apiError ?? errors.password?.message}>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} invalid={!!(apiError ?? errors.password)} className="pr-11" autoComplete="current-password" {...register('password')} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle" aria-label="Afficher">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </Field>
        <div className="text-right"><Link to="/mot-de-passe-oublie" className="text-xs font-medium text-action">Mot de passe oublié ?</Link></div>
        <Button size="lg" block type="submit" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-muted">Pas encore de compte ? <Link to="/pays" className="font-medium text-action">Créer un compte</Link></p>

      {(import.meta.env.DEV || new URLSearchParams(window.location.search).has('demo')) && (
        <div className="mt-8 rounded-card border border-dashed border-line-strong p-3">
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
