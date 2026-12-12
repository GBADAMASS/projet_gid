import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Maximize2, User } from 'lucide-react';
import { Badge, Card, Kpi, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { date, fcfa, num, time, today } from '@/lib/format';
import { FIELD_CHECKINS } from '@/data/store';
import { agentStats, agentsWithZone, fieldEvents } from './fieldData';
import type { CountryCode } from '@/types/domain';

const TONE_DOT: Record<string, string> = {
  primary: 'bg-brand text-white', action: 'bg-action-soft text-action',
  success: 'bg-success-soft text-success-ink', warning: 'bg-warning-soft text-warning-ink', muted: 'bg-surface-muted text-ink',
};
const EVENT_ICON: Record<string, string> = {
  pointage: '●', checkin: '◆', ecart: '▲', prospect: '✚', versement: '₣',
};

const BOUNDS: Record<CountryCode, { latMin: number; latMax: number; lngMin: number; lngMax: number }> = {
  TG: { latMin: 6.05, latMax: 6.45, lngMin: 0.95, lngMax: 1.35 },
  NE: { latMin: 13.25, latMax: 14.0, lngMin: 1.9, lngMax: 3.4 },
  ML: { latMin: 12.25, latMax: 13.25, lngMin: -8.5, lngMax: -6.7 },
};
const haversine = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

/** Écran 58 — Fil d'activité d'un commercial (maquette Stitch). */
export default function FieldActivityPage() {
  const { scope } = useApp();
  const agents = useMemo(() => agentsWithZone(scope), [scope]);
  const [agentId, setAgentId] = useState('');
  const [day, setDay] = useState(today());
  const agent = agents.find((a) => a.id === agentId) ?? agents[0];

  const stats = agent ? agentStats(agent.id, day) : null;
  const events = useMemo(() => (agent ? fieldEvents(agent.id, day) : []), [agent, day]);

  const checks = agent ? FIELD_CHECKINS.filter((c) => c.agentId === agent.id && c.at.startsWith(day)).sort((a, b) => a.at.localeCompare(b.at)) : [];
  const distance = checks.length > 1
    ? checks.slice(1).reduce((s, c, i) => s + haversine(checks[i], c), 0)
    : 0;
  const durationMin = checks.length > 1 ? (new Date(checks[checks.length - 1].at).getTime() - new Date(checks[0].at).getTime()) / 60000 : 0;
  const pendingSync = checks.filter((c) => c.sync === 'local').length;

  // Mini-carte : projection des check-ins du jour
  const country: CountryCode = agent?.country ?? (scope === 'ALL' ? 'TG' : scope);
  const b = BOUNDS[country];
  const pts = checks.map((c) => ({
    x: 20 + ((c.lng - b.lngMin) / (b.lngMax - b.lngMin)) * 420,
    y: 250 - ((c.lat - b.latMin) / (b.latMax - b.latMin)) * 230,
  }));
  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <>
      <PageHeader
        title="Fil d'activité d'un commercial"
        subtitle="Chronologie détaillée des pointages, visites, prospects créés, versements et relances"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded border border-line bg-surface-card px-3 py-1.5">
              <User size={16} className="text-ink-subtle" />
              <Select className="border-0 bg-transparent p-0 text-sm focus:ring-0" value={agent?.id ?? ''} onChange={(e) => setAgentId(e.target.value)}>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName} · {a.zone}</option>)}
              </Select>
            </label>
            <label className="flex items-center gap-2 rounded border border-line bg-surface-card px-3 py-1.5">
              <CalendarDays size={16} className="text-ink-subtle" />
              <input type="date" className="border-0 bg-transparent p-0 text-sm focus:ring-0" value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
          </div>
        }
      />

      {/* KPI du jour */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Prospects créés" value={num(stats?.prospectsCreated ?? 0)} icon="＋" hint="Objectif : 4/jour" tone={ (stats?.prospectsCreated ?? 0) >= 4 ? 'success' : 'default'} />
        <Kpi label="Visites géolocalisées" value={num(stats?.visits ?? 0)} icon="◎" hint={stats?.gaps ? `${stats.gaps} écart > 200 m` : undefined} tone={stats?.gaps ? 'warning' : 'default'} />
        <Kpi label="Versements encaissés" value={fcfa(stats?.collected ?? 0)} icon="₣" hint={`${stats?.receipts ?? 0} reçu${(stats?.receipts ?? 0) > 1 ? 's' : ''}`} />
        <Kpi label="Relances traitées" value={num(stats?.relances ?? 0)} icon="✉" hint="WhatsApp / appels" />
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Chronologie */}
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="text-base font-semibold text-ink">Chronologie de la tournée</h2>
            <Badge tone="success">Tout synchronisé</Badge>
          </div>
          <div className="px-6 py-5">
            {events.length === 0 && <p className="py-8 text-center text-sm text-ink-subtle">Aucun événement le {date(`${day}T00:00:00`)}.</p>}
            <ol className="flex flex-col">
              {events.map((e, i) => (
                <li key={i} className="flex gap-4">
                  <div className="w-14 shrink-0 pt-1 text-right">
                    <span className="text-xs font-medium text-ink-subtle num">{time(e.at)}</span>
                  </div>
                  <div className="relative flex flex-col items-center">
                    <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs', TONE_DOT[e.tone])}>
                      <span className="text-[13px]">{EVENT_ICON[e.kind]}</span>
                    </div>
                    {i < events.length - 1 && <div className="mt-1 w-px flex-1 bg-line" />}
                  </div>
                  <div className={cn('flex-1', i < events.length - 1 && 'pb-6')}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">{e.title}</h3>
                      {e.kind === 'versement' && <span className="text-sm font-semibold text-success num">{e.detail.match(/\d[\d\s]*FCFA/)?.[0] ?? ''}</span>}
                    </div>
                    <p className="mt-0.5 text-sm text-ink-muted">{e.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Card>

        {/* Mini-carte + résumé */}
        <aside className="flex flex-col gap-6 lg:col-span-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="text-base font-semibold text-ink">Parcours du jour</h2>
              <Link to="/supervision/carte-terrain" className="flex items-center gap-1 text-xs font-medium text-action hover:underline">
                <Maximize2 size={12} /> Agrandir
              </Link>
            </div>
            <div className="bg-surface-muted">
              <svg viewBox="0 0 460 280" className="block h-auto w-full" role="img" aria-label="Mini-carte du parcours">
                <rect width="460" height="280" fill="#F1F5F9" />
                <path d="M20 80 L440 75" stroke="#fff" strokeWidth="6" />
                <path d="M30 190 L440 200" stroke="#fff" strokeWidth="7" />
                <path d="M160 15 L150 265" stroke="#fff" strokeWidth="7" />
                <path d="M320 15 L330 265" stroke="#fff" strokeWidth="6" />
                {pts.length > 1 && <polyline points={polyline} fill="none" stroke="#2563EB" strokeWidth="3" strokeDasharray="6 4" />}
                {pts.map((p, i) => (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r={i === pts.length - 1 ? 11 : 10} fill={i === pts.length - 1 ? '#2563EB' : i % 2 === 0 ? '#1B365D' : '#0F8442'} stroke="#fff" strokeWidth="2" />
                    <text x={p.x} y={p.y + 3.5} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">{i + 1}</text>
                  </g>
                ))}
              </svg>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t border-line px-6 py-4 text-sm">
              <div><span className="block text-xs text-ink-subtle">Distance</span><span className="font-semibold num">{distance.toFixed(1).replace('.', ',')} km</span></div>
              <div><span className="block text-xs text-ink-subtle">Durée active</span><span className="font-semibold num">{durationMin >= 60 ? `${Math.floor(durationMin / 60)}h ${Math.round(durationMin % 60)}min` : `${Math.round(durationMin)} min`}</span></div>
              <div><span className="block text-xs text-ink-subtle">Hors ligne</span><span className="font-semibold text-success num">{pendingSync} en attente</span></div>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
