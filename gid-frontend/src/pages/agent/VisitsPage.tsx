import { useState } from 'react';
import { CheckCircle2, MapPin, XCircle } from 'lucide-react';
import { Button, Card, Field, Notice, PageHeader, Progress, Select, Textarea } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { clientById } from '@/data/store';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useAgentData } from './_agent';

export const VISIT_REASONS = ['Client absent lors du passage', 'Boutique / domicile fermé', 'Client a demandé un report', 'Adresse introuvable', 'Refus de paiement', 'Autre'];

/** Écran 24 — Visites du jour + motif de non-visite (sections C, G). Source : AZO agent_07_visites_motif. */
export default function VisitsPage() {
  const { visits } = useAgentData();
  const { refresh } = useApp();
  const [state, setState] = useState<Record<string, boolean | undefined>>(Object.fromEntries(visits.map((v) => [v.id, v.done || (v.reason ? false : undefined)])));
  const [reasons, setReasons] = useState<Record<string, string>>(Object.fromEntries(visits.map((v) => [v.id, v.reason?.split(' — ')[0] ?? ''])));
  const [comments, setComments] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [busy, setBusy] = useState(false);
  const done = Object.values(state).filter((v) => v === true).length;

  const save = async () => {
    const answered = visits.filter((v) => state[v.id] !== undefined);
    if (answered.some((v) => state[v.id] === false && !reasons[v.id])) return setMsg({ tone: 'danger', text: 'Indiquez le motif de chaque visite non effectuée.' });
    setBusy(true); setMsg(undefined);
    try {
      await api('/visits', { body: { visits: answered.map((v) => ({
        id: v.id, done: state[v.id],
        reason: state[v.id] ? null : [reasons[v.id], comments[v.id]].filter(Boolean).join(' — ').slice(0, 200),
      })) } });
      await refresh();
      setMsg({ tone: 'success', text: `${answered.length} visite(s) enregistrée(s).` });
    } catch (e) { setMsg({ tone: 'danger', text: e instanceof ApiError ? e.message : 'Erreur inattendue' }); }
    finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Visites du jour" subtitle={`${done} sur ${visits.length} visites effectuées`} />
      <Progress value={visits.length ? (done / visits.length) * 100 : 0} className="mb-5" />
      {visits.length === 0 && <Card className="p-6 text-center text-sm text-ink-subtle">Aucune visite planifiée aujourd'hui.</Card>}
      <div className="space-y-3">
        {visits.map((v) => {
          const c = clientById(v.clientId)!;
          const s = state[v.id];
          return (
            <Card key={v.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold">{c.fullName}</p><p className="flex items-center gap-1 text-xs text-ink-subtle"><MapPin size={12} />{c.district}</p></div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setState({ ...state, [v.id]: true })} className={cn('flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium', s === true ? 'border-success bg-success-soft text-success-ink' : 'border-line')}><CheckCircle2 size={16} />Visité</button>
                <button type="button" onClick={() => setState({ ...state, [v.id]: false })} className={cn('flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium', s === false ? 'border-danger bg-danger-soft text-danger-ink' : 'border-line')}><XCircle size={16} />Non visité</button>
              </div>
              {s === false && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Motif" required><Select value={reasons[v.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [v.id]: e.target.value })}><option value="" disabled>Choisir un motif</option>{VISIT_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
                  <Field label="Commentaire"><Textarea className="min-h-[44px]" placeholder="Ex. rappel prévu demain 9 h" value={comments[v.id] ?? ''} onChange={(e) => setComments({ ...comments, [v.id]: e.target.value })} /></Field>
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {msg && <Notice tone={msg.tone} className="mt-5">{msg.text}</Notice>}
      <Button size="lg" block className="mt-5" disabled={busy || visits.length === 0} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer les visites'}</Button>
    </>
  );
}
