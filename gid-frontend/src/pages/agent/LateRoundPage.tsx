import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Phone, RefreshCw } from 'lucide-react';
import { LoadState, useLoad } from '@/components/echeances/shared';
import { Button, Card, Notice, PageHeader, Segmented, SyncBadge } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { balance, fetchClients, payments, syncPayments } from '@/data/services/echeanceService';
import { fcfa, num } from '@/lib/format';

const link = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-line-strong font-medium';
const daysSince = (day: string) => Math.round((Date.parse(new Date().toLocaleDateString('en-CA')) - Date.parse(day)) / 86_400_000);

/** Écran 71 — Retards de ma tournée. */
export default function LateRoundPage() {
  const { country, online } = useApp();
  const { data, error, reload } = useLoad(() => fetchClients(country), country);
  const [sort, setSort] = useState<'age' | 'amount'>('age');
  const [sync, setSync] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  if (!data) return <LoadState error={error} retry={reload} />;

  const all = payments();
  const rows = data
    .map((c) => {
      const { due, next } = balance(c);
      const mine = all.filter((p) => p.clientId === c.id);
      const status = mine.some((p) => p.sync === 'local') ? 'local' as const : sync === 'done' ? 'synchronise' as const : c.sync;
      return { ...c, due, days: next ? daysSince(next.dueDate) : 0, status };
    })
    .filter((c) => c.days > 0)
    .sort((a, b) => (sort === 'age' ? b.days - a.days : b.due - a.due));

  const synchronise = async () => {
    setSync('busy');
    try { await syncPayments(); setSync('done'); } catch { setSync('error'); }
  };

  return (
    <div className="mx-auto max-w-md space-y-3">
      <PageHeader title="Retards de ma tournée" subtitle={`${rows.length} client(s) · ${fcfa(rows.reduce((s, c) => s + c.due, 0))}`}
        actions={<Link to="/agent/echeances/encaisser"><Button>Encaisser une échéance</Button></Link>} />
      {!online && <Notice tone="offline">Hors ligne : les encaissements restent sur l'appareil.</Notice>}
      {sync === 'done' && <Notice tone="success">Synchronisation terminée (simulation).</Notice>}
      {sync === 'error' && <Notice tone="danger">La synchronisation a échoué. Réessayez.</Notice>}
      <div className="flex flex-wrap justify-between gap-2">
        <Segmented value={sort} onChange={setSort} options={[{ value: 'age', label: 'Ancienneté' }, { value: 'amount', label: 'Montant' }]} />
        <Button variant="secondary" disabled={!online || sync === 'busy'} icon={<RefreshCw size={16} />} onClick={synchronise}>{sync === 'busy' ? 'Envoi…' : 'Synchroniser'}</Button>
      </div>
      {rows.length === 0 && <Card className="p-6 text-center text-ink-subtle">Aucun client en retard.</Card>}
      {rows.map((c) => (
        <Card key={c.id} className="space-y-3 p-4">
          <div className="flex justify-between gap-3">
            <div><p className="font-semibold">{c.name}</p><p className="text-xs text-ink-subtle">{c.district} · {c.distance < 1000 ? `${c.distance} m` : `${num(c.distance / 1000)} km`}</p></div>
            <div className="text-right"><p className="font-semibold num">{fcfa(c.due)}</p><p className="text-xs font-medium text-danger">{c.days} j de retard</p></div>
          </div>
          <SyncBadge status={c.status} />
          <div className="grid grid-cols-3 gap-2">
            <a className={link} href={`tel:${c.phone}`}><Phone size={15} />Appeler</a>
            <a className={link} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`}><Navigation size={15} />Itinéraire</a>
            <Link className="inline-flex h-11 items-center justify-center rounded-lg bg-action font-medium text-white" to={`/agent/echeances/encaisser?client=${c.id}`}>Encaisser</Link>
          </div>
        </Card>
      ))}
    </div>
  );
}
