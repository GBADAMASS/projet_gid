import { Fragment, useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Lock, ShieldCheck, ShieldX } from 'lucide-react';
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, api, apiDownload } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dateTime } from '@/lib/format';
import { AUDIT_ACTION_LABEL, auditLabel, type AuditOut, type ChainOut, type Page } from '@/lib/security-api';

const SIZE = 50;
// Familles d'actions proposées dans le filtre (préfixe envoyé au serveur).
const FAMILIES = [...new Set(Object.keys(AUDIT_ACTION_LABEL).map((a) => a.split('.')[0]))];
const FAMILY_LABEL: Record<string, string> = {
  auth: 'Connexions', user: 'Comptes', role: 'Rôles', device: 'Appareils', audit: 'Journal', backup: 'Sauvegardes',
  settings: 'Paramètres', recycle_bin: 'Corbeille', api_client: "Clés d'API", webhook: 'Webhooks',
};

function Diff({ e }: { e: AuditOut }) {
  const keys = [...new Set([...Object.keys(e.before ?? {}), ...Object.keys(e.after ?? {})])];
  const show = (v: unknown) => (v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return (
    <div className="space-y-3 bg-surface px-4 py-3 text-sm">
      {e.reason && <p><span className="font-semibold">Motif :</span> {e.reason}</p>}
      {keys.length > 0 && (
        <table className="w-full text-xs">
          <thead><tr className="text-left text-ink-subtle"><th className="py-1 pr-3">Champ</th><th className="py-1 pr-3">Avant</th><th className="py-1">Après</th></tr></thead>
          <tbody>
            {keys.map((k) => {
              const b = show(e.before?.[k]); const a = show(e.after?.[k]);
              return (
                <tr key={k} className={cn('align-top', b !== a && 'font-medium')}>
                  <td className="py-1 pr-3 font-mono">{k}</td>
                  <td className="break-all py-1 pr-3 text-ink-muted">{b}</td>
                  <td className={cn('break-all py-1', b !== a && 'text-action')}>{a}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="break-all font-mono text-[11px] text-ink-subtle">Empreinte : {e.hash}{e.deviceId && ` · appareil ${e.deviceId}`}</p>
    </div>
  );
}

/** Écran 47 — Journal d'audit (SEC-06) : chaîné, non modifiable, vérifiable et exportable. */
export default function AuditPage() {
  const { dataVersion } = useApp();
  const [data, setData] = useState<Page<AuditOut>>();
  const [page, setPage] = useState(1);
  const [family, setFamily] = useState('');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const [open, setOpen] = useState<number>();
  const [chain, setChain] = useState<ChainOut>();
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);

  const query = useCallback((extra: Record<string, string> = {}) => {
    const q = new URLSearchParams(extra);
    if (family) q.set('action', `${family}.`);
    if (since) q.set('since', `${since}T00:00:00Z`);
    if (until) q.set('until', `${until}T23:59:59Z`);
    return q.toString();
  }, [family, since, until]);

  useEffect(() => {
    api<Page<AuditOut>>(`/audit?${query({ page: String(page), size: String(SIZE) })}`)
      .then(setData).catch((e) => setMsg(e instanceof ApiError ? e.message : 'Chargement impossible.'));
  }, [query, page, dataVersion]);
  useEffect(() => { setPage(1); setChain(undefined); }, [family, since, until, dataVersion]);

  const verify = async () => {
    setBusy(true);
    try { setChain(await api<ChainOut>('/audit/verify')); } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Vérification impossible.'); }
    finally { setBusy(false); }
  };
  const exportCsv = async () => {
    try { await apiDownload(`/audit/export?${query()}`, `journal-audit-${new Date().toISOString().slice(0, 10)}.csv`); }
    catch (e) { setMsg(e instanceof ApiError ? e.message : 'Export impossible.'); }
  };

  const rows = data?.items ?? [];
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3">Journal d'audit <Badge icon={<Lock size={12} />}>Non modifiable</Badge></span>}
        subtitle="Chaque ligne est chaînée à la précédente : une modification ou une suppression est détectée"
        actions={<div className="flex gap-2">
          <Button variant="secondary" icon={<ShieldCheck size={16} />} disabled={busy} onClick={verify}>{busy ? 'Vérification…' : "Vérifier l'intégrité"}</Button>
          <Button variant="secondary" icon={<Download size={16} />} onClick={exportCsv}>Exporter CSV</Button>
        </div>} />
      {chain && (
        <Notice tone={chain.ok ? 'success' : 'danger'} className="mb-4" icon={chain.ok ? <ShieldCheck size={16} /> : <ShieldX size={16} />}>
          {chain.message} {chain.checked} ligne(s) vérifiée(s){chain.brokenAt != null && ` — rupture à la ligne n° ${chain.brokenAt}`}.
        </Notice>
      )}
      {msg && <Notice tone="danger" className="mb-4">{msg}</Notice>}
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
          <Field label="Type d'action">
            <Select value={family} onChange={(e) => setFamily(e.target.value)}>
              <option value="">Toutes</option>
              {FAMILIES.map((f) => <option key={f} value={f}>{FAMILY_LABEL[f] ?? f}</option>)}
            </Select>
          </Field>
          <Field label="Du"><Input type="date" value={since} onChange={(e) => setSince(e.target.value)} /></Field>
          <Field label="Au"><Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></Field>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line bg-surface">
              <tr><th className="th">N°</th><th className="th">Date</th><th className="th">Auteur</th><th className="th">Action</th><th className="th">Objet</th><th className="th">Motif</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-subtle">Aucune entrée.</td></tr>}
              {rows.map((e) => (
                <Fragment key={e.seq}>
                  <tr onClick={() => setOpen(open === e.seq ? undefined : e.seq)} className="cursor-pointer hover:bg-surface">
                    <td className="td num text-xs text-ink-subtle">{e.seq}</td>
                    <td className="td num whitespace-nowrap text-sm">{dateTime(e.occurredAt)}</td>
                    <td className="td font-medium">{e.userLabel ?? 'Système'}</td>
                    <td className="td">{auditLabel(e.action)}<span className="block font-mono text-[11px] text-ink-subtle">{e.action}</span></td>
                    <td className="td text-sm text-ink-muted">{e.objectType}{e.objectId && <span className="block font-mono text-[11px]">{e.objectId.slice(0, 13)}</span>}</td>
                    <td className="td max-w-[240px] truncate text-sm">{e.reason ?? '—'}</td>
                  </tr>
                  {open === e.seq && <tr><td colSpan={6} className="p-0"><Diff e={e} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <span className="text-ink-muted">{data.total} entrée(s) · page {data.page} / {data.pages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon={<ChevronLeft size={14} />} disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédente</Button>
              <Button size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Suivante <ChevronRight size={14} /></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
