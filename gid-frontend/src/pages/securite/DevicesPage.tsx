import { useCallback, useEffect, useState } from 'react';
import { Eraser, Lock, LockOpen, Smartphone } from 'lucide-react';
import { Badge, Button, Card, DataTable, Kpi, Notice, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ApiError, api, askReason } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { DeviceOut, Page } from '@/lib/security-api';

type Filter = 'all' | 'active' | 'locked' | 'wiped';

const STATUS = {
  active: <Badge tone="success">Actif</Badge>,
  locked: <Badge tone="warning" icon={<Lock size={11} />}>Verrouillé</Badge>,
  wiped: <Badge tone="danger" icon={<Eraser size={11} />}>Effacé</Badge>,
};

/** Appareils enregistrés (SEC-05) : verrouillage et effacement à distance, avec motif journalisé. */
export default function DevicesPage() {
  const { dataVersion } = useApp();
  const [rows, setRows] = useState<DeviceOut[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();

  const load = useCallback(() => api<Page<DeviceOut>>('/devices?size=500').then((r) => setRows(r.items)).catch((e) => setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Chargement impossible.' })), []);
  useEffect(() => { load(); }, [load, dataVersion]);

  const act = async (d: DeviceOut, action: 'lock' | 'unlock' | 'wipe') => {
    const verb = { lock: 'Verrouiller', unlock: 'Déverrouiller', wipe: 'Effacer à distance' }[action];
    const reason = askReason(`${verb} l'appareil « ${d.label} » de ${d.userLabel ?? 'cet utilisateur'} ?${action === 'wipe' ? "\nL'application supprimera ses données locales à la prochaine connexion. Action définitive." : ''}`);
    if (!reason) return;
    setMsg(undefined);
    try {
      await api(`/devices/${d.id}/${action}`, { body: { reason } });
      setMsg({ tone: 'success', text: `${verb} : fait pour « ${d.label} ».` });
      await load();
    } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Action impossible.' }); }
  };

  const count = (s: DeviceOut['status']) => rows.filter((d) => d.status === s).length;

  return (
    <>
      <PageHeader title="Appareils" subtitle="Téléphones et tablettes autorisés à se connecter" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Appareils" value={rows.length} icon={<Smartphone size={16} />} />
        <Kpi label="Actifs" value={count('active')} tone="success" />
        <Kpi label="Verrouillés" value={count('locked')} tone="warning" />
        <Kpi label="Effacés" value={count('wiped')} tone="danger" />
      </div>
      <Notice className="mb-4">
        Un appareil verrouillé ne peut plus se connecter ni synchroniser. Pour autoriser le nouveau téléphone d'un agent,
        verrouillez ou effacez l'ancien : le nouveau sera enregistré à sa prochaine connexion.
      </Notice>
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <Card>
        <div className="border-b border-line p-3">
          <Segmented value={filter} onChange={setFilter} options={[
            { value: 'all', label: 'Tous', count: rows.length }, { value: 'active', label: 'Actifs', count: count('active') },
            { value: 'locked', label: 'Verrouillés', count: count('locked') }, { value: 'wiped', label: 'Effacés', count: count('wiped') },
          ]} />
        </div>
        <DataTable rows={filter === 'all' ? rows : rows.filter((d) => d.status === filter)} rowKey={(d) => d.id} empty="Aucun appareil enregistré." columns={[
          { key: 'u', header: 'Utilisateur', render: (d) => <span className="font-medium">{d.userLabel ?? '—'}</span> },
          { key: 'a', header: 'Appareil', render: (d) => <div><p>{d.label}</p><p className="font-mono text-xs text-ink-subtle" title={d.fingerprint}>{d.platform ?? 'inconnu'} · {d.fingerprint.slice(0, 14)}…</p></div> },
          { key: 's', header: 'État', render: (d) => STATUS[d.status] },
          { key: 'l', header: 'Dernière activité', render: (d) => <span className="num text-sm">{d.lastSeenAt ? dateTime(d.lastSeenAt) : '—'}</span> },
          { key: 'c', header: 'Enregistré le', render: (d) => <span className="num text-sm text-ink-muted">{dateTime(d.createdAt)}</span> },
          { key: 'x', header: '', align: 'right', render: (d) => (
            <div className="flex justify-end gap-1">
              {d.status === 'active' && <Button size="sm" variant="ghost" icon={<Lock size={14} />} onClick={() => act(d, 'lock')}>Verrouiller</Button>}
              {d.status === 'locked' && <Button size="sm" variant="ghost" icon={<LockOpen size={14} />} onClick={() => act(d, 'unlock')}>Déverrouiller</Button>}
              {d.status !== 'wiped' && <Button size="sm" variant="ghost" className="text-danger" icon={<Eraser size={14} />} onClick={() => act(d, 'wipe')}>Effacer</Button>}
            </div>) },
        ]} />
      </Card>
    </>
  );
}
