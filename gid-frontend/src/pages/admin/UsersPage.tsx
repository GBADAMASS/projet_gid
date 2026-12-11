import { useCallback, useEffect, useState } from 'react';
import { Check, KeyRound, Minus, UserPlus } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, Flag, Input, Notice, PageHeader, PhoneInput, Select } from '@/components/ui';
import { ROLE_LABEL } from '@/components/layout/navigation';
import { useApp } from '@/context/AppContext';
import { AGENCIES, COUNTRIES, countryOf } from '@/data/store';
import { agencyById } from '@/data/selectors';
import { ApiError, api } from '@/lib/api';
import type { CountryCode, Role, User } from '@/types/domain';

type Staff = User & { active: boolean; locked: boolean };

const MATRIX: { perm: string; roles: Role[] }[] = [
  { perm: 'Enregistrer clients et paiements', roles: ['agent'] },
  { perm: 'Prospection et visites commerciales', roles: ['commercial'] },
  { perm: 'Valider / rejeter une opération', roles: ['comptable'] },
  { perm: 'Suivre agents et visites', roles: ['superviseur', 'direction', 'admin'] },
  { perm: 'Vue consolidée 3 pays', roles: ['direction', 'admin'] },
  { perm: 'Modifier catalogue et prix', roles: ['admin'] },
  { perm: 'Gérer les comptes', roles: ['admin'] },
  { perm: 'Exporter les rapports', roles: ['comptable', 'direction', 'admin'] },
];
const COLS: Role[] = ['agent', 'commercial', 'comptable', 'superviseur', 'direction', 'admin'];

/** Écran 44 — Utilisateurs, rôles et niveaux d'accès (sections I, J). Source : Camara configuration_administration (matrice) + AZO admin_03 ; ALY 10c écarté. */
export default function UsersPage() {
  const { user: me, refresh } = useApp();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [form, setForm] = useState({ fullName: '', phone: '', country: 'TG' as CountryCode, role: 'agent' as Role, agencyId: '' });
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<{ data: Staff[] }>('/admin/users').then((r) => setStaff(r.data)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const agencies = AGENCIES.filter((a) => a.country === form.country);
  const fail = (e: unknown) => setMsg({ tone: 'danger', text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Erreur inattendue' });

  const update = async (u: Staff, body: { active?: boolean; unlock?: boolean }) => {
    setMsg(undefined);
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body }); await load(); await refresh(); } catch (e) { fail(e); }
  };

  const create = async () => {
    setBusy(true); setMsg(undefined);
    try {
      const dial = countryOf(form.country).dialCode;
      const r = await api<{ data: Staff; temporaryPassword: string }>('/admin/users', { body: { ...form, phone: `${dial}${form.phone.replace(/\D/g, '')}`, agencyId: form.agencyId || null } });
      setMsg({ tone: 'success', text: `Compte créé pour ${r.data.fullName}. Mot de passe provisoire : ${r.temporaryPassword} (à transmettre par SMS).` });
      setForm({ ...form, fullName: '', phone: '' });
      await load(); await refresh();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Utilisateurs & accès" subtitle="Comptes, rôles et périmètre pays" />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Card>
          <DataTable rows={staff} rowKey={(u) => u.id} columns={[
            { key: 'n', header: 'Nom', render: (u) => <div><p className="font-medium">{u.fullName}</p><p className="text-xs text-ink-subtle num">{u.phone}</p></div> },
            { key: 'r', header: 'Rôle', render: (u) => <Badge tone="info">{ROLE_LABEL[u.role]}</Badge> },
            { key: 'p', header: 'Pays', render: (u) => <span className="flex items-center gap-1.5"><Flag code={u.country} className="h-3 w-[18px]" />{u.country}</span> },
            { key: 'a', header: 'Agence', render: (u) => (u.agencyId && agencyById(u.agencyId)?.name) || '—' },
            { key: 's', header: 'Statut', render: (u) => u.locked ? <Badge tone="danger">Bloqué</Badge> : u.active ? <Badge tone="success">Actif</Badge> : <Badge>Désactivé</Badge> },
            { key: 'x', header: '', align: 'right', render: (u) => u.id === me.id ? <span className="text-xs text-ink-subtle">Vous</span> : (
              <div className="flex justify-end gap-1">
                {u.locked && <Button size="sm" variant="ghost" icon={<KeyRound size={14} />} onClick={() => update(u, { unlock: true })}>Débloquer</Button>}
                <Button size="sm" variant="ghost" className={u.active ? 'text-danger' : ''} onClick={() => update(u, { active: !u.active })}>{u.active ? 'Désactiver' : 'Réactiver'}</Button>
              </div>) },
          ]} />
        </Card>
        <Card className="h-fit">
          <CardHeader title="Créer un compte" subtitle="Un mot de passe provisoire est généré" />
          <CardBody className="space-y-4">
            <Field label="Nom complet" required><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="Téléphone" required><PhoneInput dialCode={countryOf(form.country).dialCode} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pays" required><Select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value as CountryCode, agencyId: '' })}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></Field>
              <Field label="Rôle" required><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>{COLS.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
            </div>
            <Field label="Agence" hint="Obligatoire pour un agent ou un superviseur"><Select value={form.agencyId} onChange={(e) => setForm({ ...form, agencyId: e.target.value })}><option value="">Aucune</option>{agencies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            <Button block icon={<UserPlus size={16} />} disabled={busy || !form.fullName || !form.phone} onClick={create}>{busy ? 'Création…' : 'Créer le compte'}</Button>
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Matrice des permissions" subtitle="Toutes les permissions sont en plus limitées au pays du compte, sauf vue consolidée" />
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-surface"><tr><th className="th">Permission</th>{COLS.map((r) => <th key={r} className="th text-center">{ROLE_LABEL[r]}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {MATRIX.map((m) => (
                <tr key={m.perm}><td className="td">{m.perm}</td>{COLS.map((r) => <td key={r} className="td text-center">{m.roles.includes(r) ? <Check size={16} className="mx-auto text-success" /> : <Minus size={16} className="mx-auto text-line-strong" />}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
