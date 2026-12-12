import { useMemo, useState } from 'react';
import { Badge, Card, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { fcfa, num, pct } from '@/lib/format';
import { OPERATIONS, PROSPECTS, PROSPECT_ACTIVITIES } from '@/data/store';
import { agencyById } from '@/data/selectors';
import { agentsInScope } from './fieldData';
import { Flag } from '@/components/ui';
import type { Agent } from '@/types/domain';

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

interface Perf { agent: Agent; prospects: number; conversions: number; amount: number; delay: number | null }

function perfOf(agent: Agent, period: string): Perf {
  const convIds = new Set(PROSPECT_ACTIVITIES.filter((a) => a.kind === 'etape' && a.stageTo === 'converti' && a.at.startsWith(period)).map((a) => a.prospectId));
  const owned = PROSPECTS.filter((p) => p.agentId === agent.id);
  const prospects = PROSPECT_ACTIVITIES.filter((a) => a.kind === 'creation' && a.userId === agent.id && a.at.startsWith(period)).length
    || owned.filter((p) => p.createdAt.startsWith(period)).length;
  const conversions = owned.filter((p) => convIds.has(p.id)).length;
  const amount = OPERATIONS.filter((o) => o.agentId === agent.id && o.capturedAt?.startsWith(period)).reduce((s, o) => s + o.amount, 0);
  const delays = owned.filter((p) => convIds.has(p.id)).map((p) => {
    const conv = PROSPECT_ACTIVITIES.filter((a) => a.prospectId === p.id && a.kind === 'etape' && a.stageTo === 'converti').sort((x, y) => y.at.localeCompare(x.at))[0];
    return conv ? (new Date(conv.at).getTime() - new Date(p.createdAt).getTime()) / 86_400_000 : null;
  }).filter((d): d is number => d != null && d >= 0);
  return { agent, prospects, conversions, amount, delay: delays.length ? delays.reduce((s, d) => s + d, 0) / delays.length : null };
}

const rankBy = (list: Perf[], key: 'amount' | 'rate' | 'conversions') =>
  [...list].sort((a, b) => {
    if (key === 'amount') return b.amount - a.amount;
    if (key === 'conversions') return b.conversions - a.conversions;
    const ra = a.prospects ? a.conversions / a.prospects : 0;
    const rb = b.prospects ? b.conversions / b.prospects : 0;
    return rb - ra;
  });

/** Écran 62 — Classement des commerciaux (maquette Stitch). */
export default function SalesRankingPage() {
  const { scope } = useApp();
  const [criterion, setCriterion] = useState<'amount' | 'rate' | 'conversions'>('amount');
  const now = new Date();
  const cur = monthKey(now);
  const prev = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));

  const { ranked } = useMemo(() => {
    const agents = agentsInScope(scope);
    const curList = rankBy(agents.map((a) => perfOf(a, cur)), criterion);
    const prevList = rankBy(agents.map((a) => perfOf(a, prev)), criterion);
    const prevMap = new Map(prevList.map((p, i) => [p.agent.id, i + 1]));
    return {
      ranked: curList.map((p, i) => ({ ...p, rank: i + 1, delta: (prevMap.get(p.agent.id) ?? i + 1) - (i + 1) })),
    };
  }, [scope, criterion, cur, prev]);

  const top3 = ranked.slice(0, 3);
  // Podium : 2e, 1er, 3e (comme la maquette)
  const podium = top3.length === 3 ? [top3[1], top3[0], top3[2]] : ranked;

  const DeltaBadge = ({ delta }: { delta: number }) => {
    if (delta === 0) return <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-subtle">Stable (=)</span>;
    return (
      <Badge tone={delta > 0 ? 'success' : 'danger'}>
        {delta > 0 ? `+${delta} place` : `${delta} place`}
      </Badge>
    );
  };

  return (
    <>
      <PageHeader
        title="Classement des commerciaux"
        subtitle={`Comparatif par agence et par pays · ${new Date(`${cur}-15T00:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`}
        actions={
          <Select className="w-auto" value={criterion} onChange={(e) => setCriterion(e.target.value as typeof criterion)}>
            <option value="amount">Classer par encaissé</option>
            <option value="rate">Classer par taux de conversion</option>
            <option value="conversions">Classer par conversions</option>
          </Select>
        }
      />

      {/* Podium */}
      <section className="mb-6 grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
        {podium.map((r) => {
          const isFirst = r.rank === 1;
          const ag = agencyById(r.agent.agencyId);
          return (
            <Card key={r.agent.id} className={cn('flex flex-col justify-between gap-4 p-5', isFirst && 'border-2 border-brand')}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={cn('grid h-10 w-10 place-items-center rounded-full text-lg font-bold num',
                    isFirst ? 'bg-brand text-white' : 'bg-surface-muted text-ink')}>
                    {r.rank}
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-ink">{r.agent.fullName}</h2>
                    <p className="flex items-center gap-1.5 text-sm text-ink-muted">
                      <Flag code={r.agent.country} /> {ag?.name ?? ''}
                    </p>
                  </div>
                </div>
                <DeltaBadge delta={r.delta} />
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
                <div>
                  <span className="block text-xs text-ink-subtle">Encaissé</span>
                  <span className={cn('text-xl font-bold num', isFirst ? 'text-brand' : 'text-ink')}>{fcfa(r.amount)}</span>
                </div>
                <div className="text-right">
                  <span className="block text-xs text-ink-subtle">Conversion</span>
                  <span className="text-xl font-bold text-success num">{r.prospects ? pct((r.conversions / r.prospects) * 100, 1) : '—'}</span>
                </div>
              </div>
            </Card>
          );
        })}
        {ranked.length === 0 && <p className="col-span-3 py-8 text-center text-sm text-ink-subtle">Aucune donnée de classement.</p>}
      </section>

      {/* Tableau */}
      <Card className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface">
              <th className="th">Rang</th><th className="th">Évolution</th><th className="th">Commercial</th>
              <th className="th">Agence & Pays</th>
              <th className="th text-right">Prospects</th><th className="th text-right">Conversions</th>
              <th className="th text-right">Délai moyen</th><th className="th text-right">Encaissé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ranked.map((r) => {
              const ag = agencyById(r.agent.agencyId);
              return (
                <tr key={r.agent.id} className="hover:bg-surface">
                  <td className={cn('td text-xl font-bold num', r.rank === 1 ? 'text-brand' : 'text-ink')}>{r.rank}</td>
                  <td className="td text-sm num">
                    {r.delta === 0 ? <span className="text-ink-subtle">=</span> : <span className={r.delta > 0 ? 'text-success' : 'text-danger'}>{r.delta > 0 ? `+${r.delta}` : r.delta}</span>}
                  </td>
                  <td className="td text-sm font-semibold text-ink">{r.agent.fullName}</td>
                  <td className="td">
                    <span className="flex items-center gap-1.5 text-sm text-ink-muted"><Flag code={r.agent.country} />{ag?.name ?? ''} ({r.agent.country})</span>
                  </td>
                  <td className="td text-right text-sm text-ink num">{num(r.prospects)}</td>
                  <td className="td text-right text-sm text-ink num">{num(r.conversions)}</td>
                  <td className="td text-right text-sm text-ink num">{r.delay != null ? `${r.delay.toFixed(1).replace('.', ',')} j` : '—'}</td>
                  <td className="td text-right text-sm font-semibold text-ink num">{fcfa(r.amount)}</td>
                </tr>
              );
            })}
            {ranked.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-ink-subtle">Aucune donnée.</td></tr>}
          </tbody>
        </table>
      </Card>
    </>
  );
}
