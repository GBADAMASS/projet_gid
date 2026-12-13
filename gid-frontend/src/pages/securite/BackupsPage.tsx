import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, DatabaseBackup, Loader2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, Card, CardHeader, DataTable, Kpi, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { formatBytes, type BackupOut } from '@/lib/security-api';

type Policy = { schedule: string; retentionDays: number; keepMin: number; restoreTest: boolean };

const STATUS = (b: BackupOut) => {
  if (b.status === 'running') return <Badge tone="info" icon={<Loader2 size={12} className="animate-spin" />}>En cours</Badge>;
  if (b.status === 'succeeded') return <Badge tone="success" icon={<CheckCircle2 size={12} />}>Réussie</Badge>;
  return <Badge tone="danger" icon={<XCircle size={12} />}>Échec</Badge>;
};

const duration = (b: BackupOut) => {
  if (!b.finishedAt) return '—';
  const s = Math.max(1, Math.round((new Date(b.finishedAt).getTime() - new Date(b.startedAt).getTime()) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

/** Écran 48 — Sauvegardes (SEC-08) : pg_dump chaque nuit, restauration de contrôle dans une base temporaire. */
export default function BackupsPage() {
  const { dataVersion } = useApp();
  const [rows, setRows] = useState<BackupOut[]>([]);
  const [policy, setPolicy] = useState<Policy>();
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger' | 'info'; text: string }>();
  const [busy, setBusy] = useState(false);
  const poll = useRef<number>();

  const load = useCallback(() => api<BackupOut[]>('/admin/backups').then((r) => { setRows(r); return r; }), []);
  useEffect(() => {
    load().catch((e) => setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Chargement impossible.' }));
    api<Policy>('/admin/backups/policy').then(setPolicy).catch(() => {});
    return () => window.clearInterval(poll.current);
  }, [load, dataVersion]);

  // Tant qu'une sauvegarde tourne, on rafraîchit toutes les 3 secondes.
  const running = rows.some((b) => b.status === 'running');
  useEffect(() => {
    window.clearInterval(poll.current);
    if (running) poll.current = window.setInterval(() => { load().catch(() => {}); }, 3000);
    return () => window.clearInterval(poll.current);
  }, [running, load]);

  const start = async () => {
    setBusy(true); setMsg(undefined);
    try {
      const r = await api<{ detail: string }>('/admin/backups', { method: 'POST' });
      setMsg({ tone: 'info', text: r.detail });
      window.setTimeout(() => { load().catch(() => {}); }, 1500);
    } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Lancement impossible.' }); }
    finally { setBusy(false); }
  };

  const last = rows.find((b) => b.status !== 'running');
  const lastOk = rows.find((b) => b.status === 'succeeded');
  return (
    <>
      <PageHeader title="Sauvegardes" subtitle="Base du pays (et base centrale), restauration de contrôle à chaque sauvegarde"
        actions={<div className="flex gap-2">
          <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => load().catch(() => {})}>Actualiser</Button>
          <Button icon={<DatabaseBackup size={16} />} disabled={busy || running} onClick={start}>{running ? 'Sauvegarde en cours…' : 'Lancer une sauvegarde'}</Button>
        </div>} />
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Dernière sauvegarde" value={last ? dateTime(last.startedAt) : '—'} tone={last?.status === 'succeeded' ? 'success' : last ? 'danger' : 'default'}
          hint={last ? (last.status === 'succeeded' ? 'Réussie' : 'En échec') : 'Aucune pour le moment'} />
        <Kpi label="Fréquence" value="Quotidienne" hint={policy?.schedule} />
        <Kpi label="Rétention" value={policy ? `${policy.retentionDays} jours` : '—'} hint={policy && `${policy.keepMin} dernières toujours gardées`} />
        <Kpi label="Test de restauration" value={lastOk ? 'Réussi' : '—'} icon={<ShieldCheck size={16} />} tone={lastOk ? 'success' : 'default'}
          hint={lastOk ? `${dateTime(lastOk.startedAt)} · ${duration(lastOk)}` : 'Fait à chaque sauvegarde'} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Historique" subtitle="30 dernières sauvegardes du pays" />
        <DataTable rows={rows} rowKey={(b) => String(b.id)} empty="Aucune sauvegarde pour le moment." columns={[
          { key: 'd', header: 'Début', render: (b) => <span className="num">{dateTime(b.startedAt)}</span> },
          { key: 'e', header: 'État', render: STATUS },
          { key: 'r', header: 'Restauration testée', render: (b) => b.restoreTested ? (b.restoreOk ? <Badge tone="success">Exploitable</Badge> : <Badge tone="danger">Échec</Badge>) : '—' },
          { key: 's', header: 'Taille', render: (b) => <span className="num">{formatBytes(b.sizeBytes)}</span> },
          { key: 't', header: 'Durée', render: (b) => <span className="num">{duration(b)}</span> },
          { key: 'm', header: 'Détail', render: (b) => <span className="text-sm text-ink-muted">{b.message ?? '—'}</span> },
        ]} />
      </Card>
      <p className="mt-3 text-xs text-ink-subtle">La restauration d'une base en production se fait par l'administrateur serveur (pg_restore), après décision tracée.</p>
    </>
  );
}
