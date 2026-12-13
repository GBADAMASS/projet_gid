import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, KeyRound, Minus, UserPlus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, Flag, Input, Notice, PageHeader, PhoneInput, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { AGENCIES, countryOf } from '@/data/store';
import { agencyById } from '@/data/selectors';
import { ApiError, api } from '@/lib/api';
import type { CountryCode } from '@/types/domain';

/** Formats renvoyés par /api/v1 (module 2 · sécurité). */
type Staff = {
  id: string; identifier: string; phone: string | null; email: string | null; fullName: string; status: 'active' | 'suspended' | 'deleted';
  role: string; roles: string[]; country: CountryCode; agencyId: string | null; twoFactorEnabled: boolean; locked: boolean;
  lastLoginAt: string | null;
};
type RoleOut = { id: number; code: string; label: string; sensitive: boolean; system: boolean; permissions: string[] };
type PermissionOut = { code: string; module: string; screen: string; action: string; label: string };

const ACTIONS: { code: string; short: string; label: string }[] = [
  { code: 'view', short: 'L', label: 'Lire' }, { code: 'create', short: 'C', label: 'Créer' },
  { code: 'update', short: 'M', label: 'Modifier' }, { code: 'validate', short: 'V', label: 'Valider' },
  { code: 'export', short: 'E', label: 'Exporter' },
];
// Rôles affichés dans la matrice (les autres restent attribuables).
const MODULE_LABEL: Record<string, string> = {
  central: 'Configuration centrale', security: 'Utilisateurs et sécurité', integrations: 'Intégrations et exploitation',
};
const MATRIX_ROLES = ['admin', 'direction', 'comptable', 'superviseur', 'auditeur', 'agent', 'magasinier'];

/** Écran 44 — Utilisateurs, rôles et niveaux d'accès. Les droits sont appliqués côté serveur (écran × action). */
export default function UsersPage() {
  const { user: me, scope, refresh, dataVersion } = useApp();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [roles, setRoles] = useState<RoleOut[]>([]);
  const [perms, setPerms] = useState<PermissionOut[]>([]);
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', role: 'agent', agencyId: '' });
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);

  // Seule la dernière réponse compte : au changement de pays, une réponse lente de l'ancien pays est ignorée.
  const seq = useRef(0);
  const load = useCallback(() => {
    const n = ++seq.current;
    return api<{ items: Staff[] }>('/users?size=200').then((r) => { if (n === seq.current) setStaff(r.items); }).catch(() => {});
  }, []);
  // Rechargé aussi quand l'administrateur central change de pays (dataVersion).
  useEffect(() => {
    load();
    api<RoleOut[]>('/roles').then(setRoles).catch(() => {});
    api<PermissionOut[]>('/permissions').then(setPerms).catch(() => {});
  }, [load, dataVersion]);

  const roleLabel = (code: string) => roles.find((r) => r.code === code)?.label ?? code;
  const dial = countryOf(scope === 'ALL' ? me.country : scope).dialCode;
  const agencies = AGENCIES;
  const fail = (e: unknown) => setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Erreur inattendue' });

  const update = async (u: Staff, body: { status?: 'active' | 'suspended'; unlock?: boolean }) => {
    setMsg(undefined);
    let reason: string | undefined;
    if (body.status) {
      reason = window.prompt(`Motif (obligatoire) pour ${body.status === 'active' ? 'réactiver' : 'suspendre'} le compte de ${u.fullName} :`)?.trim();
      if (!reason) return;
    }
    try {
      await api(`/users/${u.id}`, { method: 'PATCH', body: { ...body, reason } });
      setMsg({ tone: 'success', text: body.unlock ? `Compte de ${u.fullName} débloqué.` : `Compte de ${u.fullName} ${body.status === 'active' ? 'réactivé' : 'suspendu'}.` });
      await load(); await refresh();
    } catch (e) { fail(e); }
  };

  const create = async () => {
    setBusy(true); setMsg(undefined);
    try {
      const phone = `${dial}${form.phone.replace(/\D/g, '')}`;
      const r = await api<{ user: Staff; temporaryPassword: string | null }>('/users', {
        body: { identifier: phone, phone, email: form.email.trim().toLowerCase() || null, fullName: form.fullName,
          roles: [form.role], agencyId: form.agencyId || null },
      });
      setMsg({ tone: 'success', text: r.temporaryPassword
        ? `Compte créé pour ${r.user.fullName}. Mot de passe provisoire (affiché une seule fois) : ${r.temporaryPassword}`
        : `Compte créé pour ${r.user.fullName}.` });
      setForm({ ...form, fullName: '', phone: '', email: '' });
      await load(); await refresh();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  // Matrice lue sur le serveur : un écran par ligne, les actions accordées par rôle.
  const screens = useMemo(() => {
    const map = new Map<string, { screen: string; module: string; label: string }>();
    perms.forEach((p) => { if (!map.has(p.screen)) map.set(p.screen, { screen: p.screen, module: p.module, label: p.label.split(' — ')[0] }); });
    return [...map.values()];
  }, [perms]);
  const matrixRoles = roles.filter((r) => MATRIX_ROLES.includes(r.code));

  return (
    <>
      <PageHeader title="Utilisateurs & accès" subtitle="Comptes, rôles et périmètre du pays" />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Card>
          <DataTable rows={staff} rowKey={(u) => u.id} empty="Aucun compte." columns={[
            { key: 'n', header: 'Nom', render: (u) => <div><p className="font-medium">{u.fullName}</p><p className="text-xs text-ink-subtle num">{u.phone ?? u.identifier}</p>{u.email && <p className="text-xs text-ink-subtle">{u.email}</p>}</div> },
            { key: 'r', header: 'Rôles', render: (u) => <div className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} tone="info">{roleLabel(r)}</Badge>)}</div> },
            { key: 'p', header: 'Pays', render: (u) => <span className="flex items-center gap-1.5"><Flag code={u.country} className="h-3 w-[18px]" />{u.country}</span> },
            { key: 'a', header: 'Agence', render: (u) => (u.agencyId && agencyById(u.agencyId)?.name) || '—' },
            { key: 's', header: 'Statut', render: (u) => u.locked ? <Badge tone="danger">Bloqué</Badge> : u.status === 'active' ? <Badge tone="success">Actif</Badge> : <Badge>Suspendu</Badge> },
            { key: 'x', header: '', align: 'right', render: (u) => u.id === me.id ? <span className="text-xs text-ink-subtle">Vous</span> : (
              <div className="flex justify-end gap-1">
                {u.locked && <Button size="sm" variant="ghost" icon={<KeyRound size={14} />} onClick={() => update(u, { unlock: true })}>Débloquer</Button>}
                <Button size="sm" variant="ghost" className={u.status === 'active' ? 'text-danger' : ''}
                  onClick={() => update(u, { status: u.status === 'active' ? 'suspended' : 'active' })}>
                  {u.status === 'active' ? 'Suspendre' : 'Réactiver'}
                </Button>
              </div>) },
          ]} />
        </Card>
        <Card className="h-fit">
          <CardHeader title="Créer un compte" subtitle="Un mot de passe provisoire est généré ; il devra être changé à la première connexion" />
          <CardBody className="space-y-4">
            <Field label="Nom complet" required><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="Téléphone" required><PhoneInput dialCode={dial} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="E-mail" hint="Facultatif : permet aussi de se connecter avec l'adresse e-mail">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="prenom.nom@entreprise.com" autoComplete="off" />
            </Field>
            <Field label="Rôle" required>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {roles.filter((r) => r.code !== 'client').map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
              </Select>
            </Field>
            <Field label="Agence" hint="Obligatoire pour un agent ou un superviseur">
              <Select value={form.agencyId} onChange={(e) => setForm({ ...form, agencyId: e.target.value })}>
                <option value="">Aucune</option>{agencies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            <Button block icon={<UserPlus size={16} />} disabled={busy || !form.fullName || !form.phone} onClick={create}>{busy ? 'Création…' : 'Créer le compte'}</Button>
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Matrice des droits"
          subtitle={`Appliquée par le serveur, limitée au pays du compte. ${ACTIONS.map((a) => `${a.short} = ${a.label}`).join(' · ')}`} />
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-surface">
              <tr><th className="th">Écran</th>{matrixRoles.map((r) => <th key={r.code} className="th text-center">{r.label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {screens.map((s, i) => (
                <Fragment key={s.screen}>
                  {(i === 0 || screens[i - 1].module !== s.module) && (
                    <tr className="bg-surface/60"><td colSpan={matrixRoles.length + 1} className="td text-xs font-semibold uppercase tracking-wide text-ink-subtle">{MODULE_LABEL[s.module] ?? s.module}</td></tr>
                  )}
                  <tr>
                    <td className="td">{s.label}</td>
                    {matrixRoles.map((r) => {
                      const granted = ACTIONS.filter((a) => r.permissions.includes(`${s.screen}:${a.code}`));
                      return (
                        <td key={r.code} className="td text-center">
                          {granted.length === ACTIONS.length ? <Check size={16} className="mx-auto text-success" aria-label="Tous les droits" />
                            : granted.length ? <span className="num text-xs font-semibold text-ink" title={granted.map((a) => a.label).join(', ')}>{granted.map((a) => a.short).join(' ')}</span>
                              : <Minus size={16} className="mx-auto text-line-strong" aria-label="Aucun droit" />}
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
