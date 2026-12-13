import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, Plus, Save, ShieldAlert, Undo2 } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ACTIONS, MODULE_LABEL, type PermissionOut, type RoleOut } from '@/lib/security-api';

type Screen = { screen: string; module: string; label: string };

/** Rôles et matrice de droits écran × action (SEC-01, SEC-02). Le serveur refuse toute élévation de privilèges. */
export default function RolesPage() {
  const { dataVersion } = useApp();
  const [roles, setRoles] = useState<RoleOut[]>([]);
  const [perms, setPerms] = useState<PermissionOut[]>([]);
  const [selectedId, setSelectedId] = useState<number>();
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState({ code: '', label: '', sensitive: false });

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([api<RoleOut[]>('/roles'), api<PermissionOut[]>('/permissions')]);
    setRoles(r); setPerms(p);
    return r;
  }, []);
  // Rechargé au changement de pays (les rôles sont propres à chaque base pays).
  useEffect(() => { load().then((r) => setSelectedId((id) => (r.some((x) => x.id === id) ? id : r[0]?.id))).catch(() => {}); }, [load, dataVersion]);

  const role = roles.find((r) => r.id === selectedId);
  useEffect(() => { setDraft(new Set(role?.permissions ?? [])); setReason(''); }, [role]);

  const screens = useMemo(() => {
    const map = new Map<string, Screen>();
    perms.forEach((p) => { if (!map.has(p.screen)) map.set(p.screen, { screen: p.screen, module: p.module, label: p.label.split(' — ')[0] }); });
    return [...map.values()];
  }, [perms]);
  const known = useMemo(() => new Set(perms.map((p) => p.code)), [perms]);

  const original = new Set(role?.permissions ?? []);
  const added = [...draft].filter((c) => !original.has(c));
  const removed = [...original].filter((c) => !draft.has(c));
  const dirty = added.length + removed.length > 0;
  const locked = role?.code === 'admin_central';

  const toggle = (codes: string[], on: boolean) => setDraft((d) => {
    const next = new Set(d);
    codes.filter((c) => known.has(c)).forEach((c) => (on ? next.add(c) : next.delete(c)));
    return next;
  });

  const fail = (e: unknown) => setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Erreur inattendue' });

  const save = async () => {
    if (!role) return;
    setBusy(true); setMsg(undefined);
    try {
      await api(`/roles/${role.id}/permissions`, { method: 'PUT', body: { permissions: [...draft].sort(), reason } });
      await load();
      setMsg({ tone: 'success', text: `Droits du rôle « ${role.label} » enregistrés (${added.length} ajout(s), ${removed.length} retrait(s)).` });
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const create = async () => {
    setBusy(true); setMsg(undefined);
    try {
      const r = await api<RoleOut>('/roles', { body: { ...creating, permissions: [] } });
      await load(); setSelectedId(r.id); setCreating({ code: '', label: '', sensitive: false });
      setMsg({ tone: 'success', text: `Rôle « ${r.label} » créé. Cochez maintenant ses droits.` });
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Rôles & droits" subtitle="Chaque rôle donne des droits par écran et par action, appliqués par le serveur" />
      <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Rôles" subtitle={`${roles.length} rôles dans ce pays`} />
            <ul className="max-h-[520px] divide-y divide-line overflow-y-auto">
              {roles.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => { setSelectedId(r.id); setMsg(undefined); }}
                    className={cn('flex min-h-[48px] w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface',
                      r.id === selectedId && 'bg-action-soft font-semibold text-action')}>
                    <span className="flex-1">{r.label}<span className="block text-xs font-normal text-ink-subtle">{r.code} · {r.permissions.length} droits</span></span>
                    {r.sensitive && <Badge tone="warning" icon={<ShieldAlert size={11} />}>2FA</Badge>}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Nouveau rôle" />
            <CardBody className="space-y-3">
              <Field label="Libellé" required><Input value={creating.label} onChange={(e) => setCreating({ ...creating, label: e.target.value })} placeholder="Contrôleur de caisse" /></Field>
              <Field label="Code" required hint="Minuscules, chiffres et « _ »">
                <Input value={creating.code} onChange={(e) => setCreating({ ...creating, code: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} placeholder="controleur_caisse" className="font-mono" />
              </Field>
              <label className="flex min-h-[44px] items-center gap-2 text-sm">
                <input type="checkbox" checked={creating.sensitive} onChange={(e) => setCreating({ ...creating, sensitive: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--action))]" />
                Rôle sensible (double authentification obligatoire)
              </label>
              <Button block variant="secondary" icon={<Plus size={15} />} disabled={busy || creating.code.length < 2 || creating.label.length < 2} onClick={create}>Créer le rôle</Button>
            </CardBody>
          </Card>
        </div>

        <Card>
          <CardHeader title={role ? <span className="flex items-center gap-2">{role.label}{role.system && <Badge>Livré</Badge>}{locked && <Badge icon={<Lock size={11} />}>Non modifiable ici</Badge>}</span> : 'Droits'}
            subtitle="Cochez les actions autorisées. Vous ne pouvez accorder que des droits que vous détenez vous-même." />
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-line bg-surface">
                <tr>
                  <th className="th">Écran</th>
                  {ACTIONS.map((a) => <th key={a.code} className="th text-center">{a.label}</th>)}
                  <th className="th text-right">Ligne</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {screens.map((s, i) => {
                  const codes = ACTIONS.map((a) => `${s.screen}:${a.code}`);
                  const all = codes.filter((c) => known.has(c)).every((c) => draft.has(c));
                  return (
                    <Fragment key={s.screen}>
                      {(i === 0 || screens[i - 1].module !== s.module) && (
                        <tr className="bg-surface/60"><td colSpan={ACTIONS.length + 2} className="td text-xs font-semibold uppercase tracking-wide text-ink-subtle">{MODULE_LABEL[s.module] ?? s.module}</td></tr>
                      )}
                      <tr>
                        <td className="td">{s.label}</td>
                        {codes.map((c, j) => (
                          <td key={c} className={cn('td text-center', added.includes(c) && 'bg-success/10', removed.includes(c) && 'bg-danger/10')}>
                            {known.has(c) && (
                              <input type="checkbox" checked={draft.has(c)} disabled={locked} onChange={(e) => toggle([c], e.target.checked)}
                                aria-label={`${s.label} — ${ACTIONS[j].label}`} className="h-5 w-5 cursor-pointer accent-[rgb(var(--action))] disabled:cursor-not-allowed" />
                            )}
                          </td>
                        ))}
                        <td className="td text-right">
                          <button type="button" disabled={locked} onClick={() => toggle(codes, !all)} className="text-xs font-semibold text-action hover:underline disabled:opacity-40">
                            {all ? 'Aucun' : 'Tout'}
                          </button>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <CardBody className="space-y-3 border-t border-line">
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            {dirty && (
              <>
                <p className="text-sm text-ink-muted"><span className="font-semibold text-success">{added.length} ajout(s)</span> · <span className="font-semibold text-danger">{removed.length} retrait(s)</span> — vert : ajouté, rouge : retiré.</p>
                <Field label="Motif de la modification" required hint="Conservé dans le journal d'audit">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. : la comptabilité valide aussi les remises de caisse" />
                </Field>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button icon={<Save size={15} />} disabled={!dirty || busy || reason.trim().length < 3 || locked} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer les droits'}</Button>
              {dirty && <Button variant="ghost" icon={<Undo2 size={15} />} onClick={() => setDraft(new Set(original))}>Annuler</Button>}
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
