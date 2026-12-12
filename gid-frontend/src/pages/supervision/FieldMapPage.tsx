import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { fcfa, initials, time, today } from '@/lib/format';
import { FIELD_CHECKINS } from '@/data/store';
import {
  agentsWithZone, lastCheckIn, todayStats, workDayStatus,
} from './fieldData';
import type { CountryCode } from '@/types/domain';
import type { Tone } from '@/components/ui/Badge';

type Status = 'en_tournee' | 'termine' | 'pas_demarre';
const STATUS_META: Record<Status, { label: string; tone: Tone }> = {
  en_tournee: { label: 'En tournée', tone: 'success' },
  termine: { label: 'Terminé', tone: 'info' },
  pas_demarre: { label: 'Pas démarré', tone: 'neutral' },
};

/** Projection équirectangulaire simplifiée par pays vers la carte SVG 900×580. */
const BOUNDS: Record<CountryCode, { latMin: number; latMax: number; lngMin: number; lngMax: number; city: string }> = {
  TG: { latMin: 6.05, latMax: 6.45, lngMin: 0.95, lngMax: 1.35, city: 'Lomé' },
  NE: { latMin: 13.25, latMax: 14.0, lngMin: 1.9, lngMax: 3.4, city: 'Niamey' },
  ML: { latMin: 12.25, latMax: 13.25, lngMin: -8.5, lngMax: -6.7, city: 'Bamako' },
};
const project = (lat: number, lng: number, country: CountryCode) => {
  const b = BOUNDS[country];
  return {
    x: ((lng - b.lngMin) / (b.lngMax - b.lngMin)) * 860 + 20,
    y: ((b.latMax - lat) / (b.latMax - b.latMin)) * 520 + 30,
  };
};

const AGENT_COLOR: Record<Status, string> = { en_tournee: '#0F8442', termine: '#1B365D', pas_demarre: '#64748B' };
const checkinsOf = (agentId: string, day: string) =>
  FIELD_CHECKINS.filter((c) => c.agentId === agentId && c.at.startsWith(day)).sort((a, b) => a.at.localeCompare(b.at));

/** Écran 57 — Carte terrain en direct (maquette Stitch). */
export default function FieldMapPage() {
  const { scope } = useApp();
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const day = today();

  const enriched = useMemo(() => agentsWithZone(scope).map((a) => {
    const status = workDayStatus(a.id, day);
    const last = lastCheckIn(a.id, day);
    return { ...a, status, last, stats: todayStats(a.id, day), checks: checkinsOf(a.id, day) };
  }), [scope, day]);

  const visible = enriched.filter((a) => filter === 'all' || a.status === filter);
  const selectedAgent = visible.find((a) => a.id === selected) ?? visible.find((a) => a.status === 'en_tournee') ?? visible[0];
  const gaps = enriched.filter((a) => a.last?.gapM != null && a.last.gapM > 200).length;
  const b = BOUNDS[scope === 'ALL' ? 'TG' : scope];

  const tracePoints = selectedAgent
    ? selectedAgent.checks.map((c) => { const p = project(c.lat, c.lng, selectedAgent.country); return `${p.x},${p.y}`; }).join(' ')
    : '';

  return (
    <>
      <PageHeader
        title="Carte terrain en direct"
        subtitle={`Derniers check-ins géolocalisés pendant la tournée pointée · ${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}`}
        actions={
          <>
            {gaps > 0 && <Badge tone="danger" icon={<AlertTriangle size={12} />}>{gaps} écart GPS &gt; 200 m</Badge>}
            <Link to="/supervision/fil-commercial"><Button variant="secondary" icon={<Activity size={16} />}>Voir le fil d'activité</Button></Link>
          </>
        }
      />

      <div className="grid min-h-[680px] flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Carte */}
        <Card className="relative flex flex-col overflow-hidden lg:col-span-8">
          <div className="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-card px-5 py-3">
            <div className="flex flex-wrap items-center gap-5 text-sm text-ink">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-action" />Trace du jour</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-success" />Prospect visité</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-brand" />Client visité</span>
            </div>
            <span className="text-xs text-ink-subtle num">Actualisé à l'instant</span>
          </div>

          <div className="relative min-h-[540px] flex-1 bg-surface-muted">
            <svg viewBox="0 0 900 580" className="block h-full w-full" role="img" aria-label={`Carte des tournées à ${b.city}`}>
              <defs>
                <pattern id="hatched-uncovered" width="12" height="12" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <rect width="12" height="12" fill="#FEF3C7" fillOpacity="0.45" />
                  <line x1="0" y1="0" x2="0" y2="12" stroke="#9F6707" strokeWidth="1.5" strokeOpacity="0.35" />
                </pattern>
              </defs>
              <rect width="900" height="580" fill="#F1F5F9" />
              <path d="M0 515 Q240 495 470 520 T900 505 L900 580 L0 580 Z" fill="#DBEAFE" />
              <text x="600" y="555" fill="#1D4ED8" fontSize="12" fontWeight="600" opacity="0.7">Eau · {b.city}</text>
              <path d="M35 120 L870 110" stroke="#fff" strokeWidth="8" />
              <path d="M110 265 L840 275" stroke="#fff" strokeWidth="10" />
              <path d="M60 465 L880 450" stroke="#fff" strokeWidth="8" />
              <path d="M275 25 L250 510" stroke="#fff" strokeWidth="10" />
              <path d="M525 30 L540 505" stroke="#fff" strokeWidth="8" />
              <polygon points="620,65 845,80 860,235 660,245 605,155" fill="url(#hatched-uncovered)" stroke="#9F6707" strokeWidth="1.5" strokeDasharray="5 4" />
              <rect x="640" y="138" width="180" height="26" rx="6" fill="#fff" stroke="#9F6707" />
              <text x="730" y="155" textAnchor="middle" fill="#9A6307" fontSize="11" fontWeight="600">Zone non couverte</text>
              <text x="145" y="90" fill="#64748B" fontSize="13" fontWeight="600">NORD</text>
              <text x="340" y="185" fill="#64748B" fontSize="13" fontWeight="600">CENTRE</text>
              <text x="595" y="340" fill="#64748B" fontSize="13" fontWeight="600">EST</text>
              <text x="330" y="425" fill="#64748B" fontSize="13" fontWeight="600">SUD</text>

              {tracePoints && (
                <polyline points={tracePoints} fill="none" stroke="#2563EB" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="7 5" />
              )}

              {/* Points visités */}
              {visible.flatMap((a) => a.checks.map((c) => {
                const p = project(c.lat, c.lng, a.country);
                const gap = c.gapM != null && c.gapM > 200;
                return (
                  <g key={c.id}>
                    <circle cx={p.x} cy={p.y} r={gap ? 10 : 6} fill={gap ? '#FEF2F2' : c.kind === 'visite_client' ? '#1B365D' : '#0F8442'} stroke={gap ? '#DC2626' : '#fff'} strokeWidth="2" />
                    {gap && <circle cx={p.x} cy={p.y} r="4" fill="#DC2626" />}
                  </g>
                );
              }))}

              {/* Agents : avatar + heure */}
              {visible.map((a) => {
                if (!a.last) return null;
                const p = project(a.last.lat, a.last.lng, a.country);
                const gap = a.last.gapM != null && a.last.gapM > 200;
                const color = gap ? '#DC2626' : AGENT_COLOR[a.status];
                const isSel = selectedAgent?.id === a.id;
                return (
                  <g key={a.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => setSelected(a.id)}>
                    {isSel && <circle r="26" fill="none" stroke="#2563EB" strokeWidth="2" strokeDasharray="4 3" />}
                    <circle r="18" fill={color} stroke="#fff" strokeWidth="3" />
                    <text y="5" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">{initials(a.fullName)}</text>
                    <rect x={-46} y="22" width="92" height="22" rx="11" fill={isSel ? '#1B365D' : '#fff'} stroke={isSel ? 'none' : '#E2E8F0'} />
                    <text y="37" textAnchor="middle" fill={isSel ? '#fff' : '#0F172A'} fontSize="11" fontWeight="600">
                      {a.fullName.split(' ')[0]} · {time(a.last.at)}{gap ? ' (!)' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Carte flottante du commercial sélectionné */}
            {selectedAgent && (
              <div className="absolute bottom-6 left-6 flex w-[330px] flex-col gap-2 rounded-card border border-line bg-surface-card p-5 shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-ink">{selectedAgent.fullName}</h2>
                    <p className="text-sm text-ink-muted">
                      {selectedAgent.zone} · {selectedAgent.last ? `Dernier check-in à ${time(selectedAgent.last.at)}` : 'Aucun check-in'}
                    </p>
                  </div>
                  <Badge tone={STATUS_META[selectedAgent.status].tone} className="shrink-0">
                    <span className={cn('h-1.5 w-1.5 rounded-full', selectedAgent.status === 'en_tournee' ? 'bg-success' : selectedAgent.status === 'termine' ? 'bg-brand' : 'bg-ink-subtle')} />
                    {STATUS_META[selectedAgent.status].label}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm">
                  <div><span className="block text-xs text-ink-subtle">Visites</span><span className="font-semibold num">{selectedAgent.stats.visits}</span></div>
                  <div><span className="block text-xs text-ink-subtle">Prospects</span><span className="font-semibold num">{selectedAgent.stats.prospects}</span></div>
                  <div><span className="block text-xs text-ink-subtle">Encaissé</span><span className="font-semibold text-action num">{fcfa(selectedAgent.stats.collected)}</span></div>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Panneau latéral */}
        <Card className="flex flex-col overflow-hidden lg:col-span-4">
          <div className="flex flex-col gap-3 border-b border-line p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Équipe terrain ({visible.length})</h2>
              <span className="text-xs text-ink-subtle num">{enriched.filter((a) => a.status === 'en_tournee').length} en tournée</span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {(['all', 'en_tournee', 'pas_demarre', 'termine'] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={cn('rounded-full px-3 py-1 text-xs font-medium',
                    filter === f ? 'bg-brand text-white' : 'bg-surface-muted text-ink-muted hover:bg-line-strong')}>
                  {f === 'all' ? `Tous (${enriched.length})` : `${STATUS_META[f].label} (${enriched.filter((a) => a.status === f).length})`}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 divide-y divide-line overflow-y-auto">
            {visible.map((a) => {
              const gap = a.last?.gapM != null && a.last.gapM > 200;
              const isSel = selectedAgent?.id === a.id;
              return (
                <button key={a.id} onClick={() => setSelected(a.id)}
                  className={cn('flex w-full flex-col gap-1 px-5 py-4 text-left transition-colors',
                    isSel ? 'border-l-2 border-action bg-action-soft/50' : 'hover:bg-surface-muted')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{a.fullName}</span>
                    {gap
                      ? <Badge tone="danger">Écart {a.last!.gapM} m</Badge>
                      : <Badge tone={STATUS_META[a.status].tone}>{STATUS_META[a.status].label}</Badge>}
                  </div>
                  <div className="flex items-center justify-between text-sm text-ink-muted">
                    <span>{a.zone}{a.last ? ` · Check-in ${time(a.last.at)}` : ' · Aucun pointage'}</span>
                    <span className="num">{a.stats.visits} visites · {a.stats.prospects} prosp.</span>
                  </div>
                </button>
              );
            })}
            {visible.length === 0 && <p className="px-5 py-10 text-center text-sm text-ink-subtle">Aucun commercial pour ce périmètre.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
