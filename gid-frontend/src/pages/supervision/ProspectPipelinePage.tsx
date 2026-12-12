import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KanbanSquare, List } from 'lucide-react';
import { Badge, Card, DataTable, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { fcfa, num } from '@/lib/format';
import {
  agentById, daysWithoutAction, HEAT_META, prospectsIn, SOURCE_LABEL, STAGE_META, STAGE_ORDER,
  useFieldData, zoneNameOfAgent,
} from './fieldData';
import type { Prospect, ProspectStage } from '@/types/supervision';

const STAGE_TONE_BG: Record<ProspectStage, string> = {
  converti: 'border-success', perdu: '', nouveau: '', contacte: '', interesse: '', negociation: '',
};

/** Écran 59 — Pipeline des prospects, kanban 6 colonnes + vue tableau (maquette Stitch). */
export default function ProspectPipelinePage() {
  const { scope } = useApp();
  const data = useFieldData();
  const navigate = useNavigate();
  const [view, setView] = useState<'kanban' | 'tableau'>('kanban');
  const [agencyId, setAgencyId] = useState('all');
  const [agentId, setAgentId] = useState('all');
  const [zoneId, setZoneId] = useState('all');
  const [source, setSource] = useState('all');
  const [heat, setHeat] = useState('all');

  const all = useMemo(() => prospectsIn(scope), [scope, data]);
  const rows = useMemo(() => all.filter((p) =>
    (agencyId === 'all' || agentById(p.agentId)?.agencyId === agencyId) &&
    (agentId === 'all' || p.agentId === agentId) &&
    (zoneId === 'all' || zoneNameOfAgent(p.agentId) === zoneId) &&
    (source === 'all' || p.source === source) &&
    (heat === 'all' || p.heat === heat),
  ), [all, agencyId, agentId, zoneId, source, heat, data]);

  const potential = rows.filter((p) => p.stage !== 'perdu').reduce((s, p) => s + p.estimatedAmount, 0);
  const zones = [...new Set(all.map((p) => zoneNameOfAgent(p.agentId)).filter((z) => z !== '—'))];
  const agents = [...new Set(all.map((p) => p.agentId))];
  // Agences déduites des commerciaux du périmètre (id + nom).
  const agencies = [...new Map(
    data.agents.filter((a) => scope === 'ALL' || a.country === scope)
      .map((a) => [a.agencyId, { id: a.agencyId, name: a.agencyName, country: a.country }]),
  ).values()].filter((a) => a.id);
  const shortName = (id: string) => agentById(id)?.fullName.split(' ')[0] ?? '—';

  return (
    <>
      <PageHeader
        title="Pipeline des prospects"
        subtitle={`${rows.length} prospects actifs · Volume potentiel : ${fcfa(potential)}`}
        actions={
          <div className="inline-flex gap-1 rounded border border-line bg-surface-card p-1" role="group">
            <button onClick={() => setView('kanban')}
              className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium', view === 'kanban' ? 'bg-brand text-white' : 'text-ink-muted hover:bg-surface-muted')}>
              <KanbanSquare size={14} /> Vue Kanban
            </button>
            <button onClick={() => setView('tableau')}
              className={cn('flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium', view === 'tableau' ? 'bg-brand text-white' : 'text-ink-muted hover:bg-surface-muted')}>
              <List size={14} /> Vue Tableau
            </button>
          </div>
        }
      />

      {/* Filtres */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="px-1 text-xs font-semibold text-ink-subtle">Filtres :</span>
          <Select className="w-auto" value={agencyId} onChange={(e) => setAgencyId(e.target.value)}>
            <option value="all">Toutes les agences</option>
            {agencies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
          <Select className="w-auto" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
            <option value="all">Tous les commerciaux</option>
            {agents.map((id) => <option key={id} value={id}>{agentById(id)?.fullName}</option>)}
          </Select>
          <Select className="w-auto" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
            <option value="all">Toutes les zones</option>
            {zones.map((z) => <option key={z} value={z}>{z}</option>)}
          </Select>
          <Select className="w-auto" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">Toutes les sources</option>
            {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select className="w-auto" value={heat} onChange={(e) => setHeat(e.target.value)}>
            <option value="all">Tous les scores</option>
            <option value="chaud">Chaud</option><option value="tiede">Tiède</option><option value="froid">Froid</option>
          </Select>
        </div>
      </Card>

      {view === 'kanban' ? (
        <div className="grid grid-cols-1 items-start gap-4 pb-4 md:grid-cols-2 xl:grid-cols-6">
          {STAGE_ORDER.map((stage) => {
            const items = rows.filter((p) => p.stage === stage);
            const volume = items.reduce((s, p) => s + p.estimatedAmount, 0);
            return (
              <div key={stage} className="flex flex-col gap-3 rounded-card border border-line bg-surface-muted p-3">
                <header className="flex flex-col gap-1 border-b border-line pb-2">
                  <div className="flex items-center justify-between">
                    <h2 className={cn('flex items-center gap-1.5 text-sm font-semibold', stage === 'perdu' ? 'text-ink-subtle' : 'text-ink')}>
                      {stage === 'converti' && <span className="h-2 w-2 rounded-full bg-success" />}
                      {STAGE_META[stage].label}
                    </h2>
                    <span className={cn('rounded-full px-2 py-0.5 text-xs num', stage === 'converti' ? 'bg-success-soft text-success-ink' : 'bg-surface-card text-ink')}>{items.length}</span>
                  </div>
                  <span className="text-xs text-ink-subtle num">{num(volume)} FCFA</span>
                </header>
                <div className="flex flex-col gap-2">
                  {items.map((p) => <KanbanCard key={p.id} p={p} agentName={shortName(p.agentId)} />)}
                  {items.length === 0 && <p className="py-6 text-center text-xs text-ink-subtle">Aucun prospect</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <DataTable
            rows={rows}
            rowKey={(p) => p.id}
            onRowClick={(p) => navigate(`/supervision/prospects/${p.id}`)}
            columns={[
              { key: 'n', header: 'Prospect', render: (p) => <Link to={`/supervision/prospects/${p.id}`} className="font-semibold text-action hover:underline" onClick={(e) => e.stopPropagation()}>{p.fullName}</Link> },
              { key: 'a', header: "Article d'intérêt", render: (p) => p.productInterest ?? '—' },
              { key: 'e', header: 'Étape', render: (p) => <Badge tone={STAGE_META[p.stage].tone}>{STAGE_META[p.stage].label}</Badge> },
              { key: 's', header: 'Score', render: (p) => <Badge tone={HEAT_META[p.heat].tone}>{HEAT_META[p.heat].label}</Badge> },
              { key: 'c', header: 'Commercial', render: (p) => agentById(p.agentId)?.fullName ?? '—' },
              { key: 'm', header: 'Montant estimé', align: 'right', render: (p) => <span className="num">{fcfa(p.estimatedAmount)}</span> },
              { key: 'i', header: 'Inactivité', align: 'right', render: (p) => {
                const d = daysWithoutAction(p);
                return <span className={cn('num', d >= 7 ? 'font-semibold text-warning' : 'text-ink-muted')}>{d === 0 ? "Aujourd'hui" : `${d} jours`}</span>;
              } },
            ]}
          />
        </Card>
      )}
    </>
  );
}

function KanbanCard({ p, agentName }: { p: Prospect; agentName: string }) {
  const days = daysWithoutAction(p);
  const lost = p.stage === 'perdu';
  return (
    <Link to={`/supervision/prospects/${p.id}`}
      className={cn('block rounded border bg-surface-card p-3 shadow-sm transition-colors',
        lost ? 'border-line' : STAGE_TONE_BG[p.stage] === 'border-success' ? 'border-line hover:border-success' : 'border-line hover:border-action')}>
      <div className="mb-1 flex items-start justify-between gap-1">
        <span className="text-xs font-semibold text-ink">{p.fullName}</span>
        {lost
          ? <Badge tone="neutral">{p.lostReason ?? 'Perdu'}</Badge>
          : days >= 7
            ? <Badge tone="warning">{days}j sans act.</Badge>
            : <Badge tone={HEAT_META[p.heat].tone}>{HEAT_META[p.heat].label}</Badge>}
      </div>
      <p className="mb-2 text-xs text-ink-muted">{p.productInterest ?? p.district}</p>
      <div className="flex items-center justify-between">
        <span className={cn('text-xs font-semibold num', lost ? 'text-ink-subtle' : p.stage === 'converti' ? 'text-success' : 'text-action')}>{fcfa(p.estimatedAmount)}</span>
        <span className="text-[11px] text-ink-subtle">{agentName}</span>
      </div>
    </Link>
  );
}
