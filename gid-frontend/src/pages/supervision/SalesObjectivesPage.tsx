import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Card, Field, Modal, ModalFooter, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fcfa, num, pct } from '@/lib/format';
import { OPERATIONS, PROSPECT_ACTIVITIES, PROSPECTS, SALES_TARGETS } from '@/data/store';
import { agencyById } from '@/data/selectors';
import { agentsInScope } from './fieldData';
import type { Agent } from '@/types/domain';

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monthLabel = (k: string) => new Date(`${k}-15T00:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

interface Row {
  agent: Agent;
  prospectsReal: number; prospectsTarget: number;
  convReal: number; convTarget: number;
  amountReal: number; amountTarget: number;
  rate: number; delay: number | null;
}

/** Écran 61 — Objectifs et performance (maquette Stitch). */
export default function SalesObjectivesPage() {
  const { scope, refresh } = useApp();
  const periods = useMemo(() => {
    const now = new Date();
    return [0, 1, 2].map((i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); return monthKey(d); });
  }, []);
  const [period, setPeriod] = useState(monthKey(new Date()));
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ agentId: '', prospects: 50, conversions: 15, amount: 2_000_000 });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const rows = useMemo<Row[]>(() => agentsInScope(scope).map((agent) => {
    const t = SALES_TARGETS.find((x) => x.agentId === agent.id && x.period === period);
    const prospectsReal = PROSPECT_ACTIVITIES.filter((a) => a.kind === 'creation' && a.userId === agent.id && a.at.startsWith(period)).length
      || PROSPECTS.filter((p) => p.agentId === agent.id && p.createdAt.startsWith(period)).length;
    const convIds = new Set(PROSPECT_ACTIVITIES.filter((a) => a.kind === 'etape' && a.stageTo === 'converti' && a.at.startsWith(period)).map((a) => a.prospectId));
    const convReal = PROSPECTS.filter((p) => p.agentId === agent.id && convIds.has(p.id)).length;
    const amountReal = OPERATIONS.filter((o) => o.agentId === agent.id && o.capturedAt?.startsWith(period)).reduce((s, o) => s + o.amount, 0);
    // Délai moyen création → conversion (jours)
    const delays = [...convIds].map((pid) => {
      const p = PROSPECTS.find((x) => x.id === pid);
      const conv = PROSPECT_ACTIVITIES.filter((a) => a.prospectId === pid && a.kind === 'etape' && a.stageTo === 'converti').sort((x, y) => y.at.localeCompare(x.at))[0];
      return p && conv ? (new Date(conv.at).getTime() - new Date(p.createdAt).getTime()) / 86_400_000 : null;
    }).filter((d): d is number => d != null && d >= 0);
    const delay = delays.length ? delays.reduce((s, d) => s + d, 0) / delays.length : null;
    return {
      agent,
      prospectsReal, prospectsTarget: t?.prospectsTarget ?? 0,
      convReal, convTarget: t?.conversionsTarget ?? 0,
      amountReal, amountTarget: t?.amountTarget ?? 0,
      rate: prospectsReal ? (convReal / prospectsReal) * 100 : 0,
      delay,
    };
  }), [scope, period]);

  const totals = rows.reduce((s, r) => ({
    p: s.p + r.prospectsReal, pt: s.pt + r.prospectsTarget,
    c: s.c + r.convReal, ct: s.ct + r.convTarget,
    a: s.a + r.amountReal, at: s.at + r.amountTarget,
  }), { p: 0, pt: 0, c: 0, ct: 0, a: 0, at: 0 });

  const save = async () => {
    if (!form.agentId) { setError('Sélectionnez un commercial.'); return; }
    setSaving(true); setError('');
    try {
      await api('/prospection/targets', {
        body: { agentId: Number(form.agentId), period, prospectsTarget: form.prospects, conversionsTarget: form.conversions, amountTarget: form.amount },
      });
      setModal(false);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Erreur lors de l’enregistrement.');
    } finally { setSaving(false); }
  };

  const Bar = ({ real, target, tone }: { real: number; target: number; tone: 'action' | 'success' | 'brand' | 'warning' | 'danger' }) => {
    const pctv = target > 0 ? Math.min(100, (real / target) * 100) : 0;
    const bar = { action: 'bg-action', success: 'bg-success', brand: 'bg-brand', warning: 'bg-warning', danger: 'bg-danger' }[tone];
    const txt = pctv >= 80 ? 'text-success' : pctv >= 50 ? 'text-ink-muted' : 'text-warning';
    return (
      <div className="min-w-[170px]">
        <div className="mb-1 flex justify-between text-xs num">
          <span className="font-medium text-ink">{num(real)} / {num(target)}</span>
          <span className={txt}>{Math.round(pctv)} %</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
          <div className={cn('h-full rounded-full', bar)} style={{ width: `${pctv}%` }} />
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Objectifs et performance"
        subtitle={`Suivi mensuel des objectifs par commercial · ${monthLabel(period).replace(/^./, (c) => c.toUpperCase())}`}
        actions={
          <div className="flex items-center gap-3">
            <Select value={period} onChange={(e) => setPeriod(e.target.value)}>
              {periods.map((p) => <option key={p} value={p}>{monthLabel(p)}</option>)}
            </Select>
            <Button icon={<Plus size={16} />} onClick={() => { setForm({ agentId: agentsInScope(scope)[0]?.id ?? '', prospects: 50, conversions: 15, amount: 2_000_000 }); setModal(true); }}>
              Définir les objectifs du mois
            </Button>
          </div>
        }
      />

      {/* KPI globaux */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <KpiMini label="Prospects créés (équipe)" value={`${num(totals.p)} / ${num(totals.pt)}`} pct={totals.pt ? (totals.p / totals.pt) * 100 : 0} />
        <KpiMini label="Conversions réalisées" value={`${num(totals.c)} / ${num(totals.ct)}`} pct={totals.ct ? (totals.c / totals.ct) * 100 : 0} tone="success" />
        <KpiMini label="Total encaissé" value={`${fcfa(totals.a)}`} sub={totals.at ? `Obj. ${fcfa(totals.at)}` : 'Aucun objectif'} pct={totals.at ? (totals.a / totals.at) * 100 : 0} />
        <KpiMini label="Taux de conversion" value={totals.p ? pct((totals.c / totals.p) * 100, 1) : '—'} sub="prospects → clients" />
      </div>

      {/* Tableau */}
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface">
              <th className="th">Commercial</th>
              <th className="th">Prospects (réal. / obj.)</th>
              <th className="th">Conversions (réal. / obj.)</th>
              <th className="th">Encaissé (FCFA)</th>
              <th className="th text-right">Taux conv.</th>
              <th className="th text-right">Délai moyen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.agent.id} className="hover:bg-surface">
                <td className="td">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-ink">{r.agent.fullName}</span>
                    <span className="text-xs text-ink-subtle">{agencyName(r.agent.agencyId)}</span>
                  </div>
                </td>
                <td className="td"><Bar real={r.prospectsReal} target={r.prospectsTarget} tone="action" /></td>
                <td className="td"><Bar real={r.convReal} target={r.convTarget} tone="success" /></td>
                <td className="td"><Bar real={r.amountReal} target={r.amountTarget} tone="brand" /></td>
                <td className={cn('td text-right text-sm num', r.rate >= 25 ? 'text-success' : r.rate >= 15 ? 'text-ink' : 'text-warning')}>{pct(r.rate, 1)}</td>
                <td className="td text-right text-sm text-ink num">{r.delay != null ? `${r.delay.toFixed(1).replace('.', ',')} j` : '—'}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-subtle">Aucun commercial dans ce périmètre.</td></tr>}
          </tbody>
        </table>
      </Card>

      {/* Modal objectifs */}
      <Modal open={modal} onClose={() => setModal(false)} title={`Définir les objectifs · ${monthLabel(period)}`}>
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="Commercial" required>
            <Select value={form.agentId} onChange={(e) => setForm({ ...form, agentId: e.target.value })}>
              {agentsInScope(scope).map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Objectif prospects">
              <input type="number" min={0} className="input num" value={form.prospects} onChange={(e) => setForm({ ...form, prospects: Number(e.target.value) })} />
            </Field>
            <Field label="Objectif conversions">
              <input type="number" min={0} className="input num" value={form.conversions} onChange={(e) => setForm({ ...form, conversions: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Objectif encaissement (FCFA)">
            <input type="number" min={0} className="input num" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Annuler</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer les objectifs'}</Button>
          </ModalFooter>
        </form>
      </Modal>
    </>
  );
}

function agencyName(id: string) { return agencyById(id)?.name ?? ''; }

function KpiMini({ label, value, sub, pct: p, tone = 'default' }: { label: string; value: string; sub?: string; pct?: number; tone?: 'success' | 'default' }) {
  return (
    <Card className="flex flex-col gap-1 p-5">
      <span className="text-xs font-medium text-ink-subtle">{label}</span>
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-ink num">{value}</span>
        {p != null && <span className={cn('text-sm font-semibold num', tone === 'success' ? 'text-success' : 'text-action')}>{Math.round(p)} %</span>}
      </div>
      {sub && <span className="text-xs text-ink-subtle">{sub}</span>}
      {p != null && (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
          <div className={cn('h-full rounded-full', tone === 'success' ? 'bg-success' : 'bg-action')} style={{ width: `${Math.min(100, p)}%` }} />
        </div>
      )}
    </Card>
  );
}
