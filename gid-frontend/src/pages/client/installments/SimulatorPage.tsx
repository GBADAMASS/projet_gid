import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Button, Card, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ArticleSummary } from '@/features/installments/components/ArticleSummary';
import { BackLink, LoadError, Loading } from '@/features/installments/components/States';
import { paths } from '@/features/installments/paths';
import { getSimulationContext, simulate, type SimulationContext } from '@/features/installments/service';
import { useAsync } from '@/features/installments/useAsync';
import { cn } from '@/lib/cn';
import { date, fcfa } from '@/lib/format';

/** Écran 65 — Simulateur d'échéancier. Le choix est gardé dans l'adresse (retour, rechargement). */
export default function SimulatorPage() {
  const { id = '' } = useParams();
  const { country } = useApp();
  const { data, error, loading, reload } = useAsync(() => getSimulationContext(id, country), [id, country]);

  return (
    <div className="mx-auto max-w-md">
      <BackLink to={paths.choice(id)}>Mode de paiement</BackLink>
      <PageHeader title="Simulez votre échéancier" />
      {loading && <Loading />}
      {error && <LoadError message={error} onRetry={reload} />}
      {data && <Simulator id={id} ctx={data} />}
    </div>
  );
}

function Simulator({ id, ctx }: { id: string; ctx: SimulationContext }) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('apport');
  const q = simulate(ctx, params.get('plan'), wanted === null ? undefined : Number(wanted));
  const choose = (plan: string, apport?: number) =>
    setParams(apport === undefined ? { plan } : { plan, apport: String(apport) }, { replace: true });
  const soldOut = ctx.availability.status === 'rupture';

  return (
    <div className="space-y-4">
      <ArticleSummary product={ctx.product} price={ctx.price} availability={ctx.availability} />

      <Notice tone="info" icon={<ShieldCheck size={18} />} title={`Score client ${ctx.profile.score}`}>
        Crédit plafonné à {fcfa(ctx.profile.ceiling)}, {ctx.profile.maxInstallments} échéances au maximum.
        {q.raisedByCeiling && ' Ce plafond augmente votre apport minimum.'}
      </Notice>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Plan de paiement</legend>
        <div className="grid grid-cols-3 gap-2">
          {ctx.plans.map((p) => (
            <label key={p.id} className={cn('grid min-h-14 cursor-pointer place-items-center rounded-lg border p-2 text-center text-xs font-medium focus-within:ring-2 focus-within:ring-action/40',
              q.plan.id === p.id ? 'border-action bg-action-soft text-action' : 'border-line bg-white')}>
              <input type="radio" name="plan" className="sr-only" checked={q.plan.id === p.id}
                onChange={() => choose(p.id, wanted === null ? undefined : q.downPayment)} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>

      <Card className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="apport" className="text-sm font-semibold">Apport</label>
          <output htmlFor="apport" className="text-lg font-semibold text-brand num">{fcfa(q.downPayment)}</output>
        </div>
        <input id="apport" type="range" className="h-11 w-full accent-action" step={1000}
          min={q.minDownPayment} max={q.maxDownPayment} value={q.downPayment}
          aria-valuetext={fcfa(q.downPayment)} onChange={(e) => choose(q.plan.id, Number(e.target.value))} />
        <div className="flex justify-between text-xs text-ink-subtle num">
          <span>Min. {fcfa(q.minDownPayment)}</span><span>Max. {fcfa(q.maxDownPayment)}</span>
        </div>
      </Card>

      <Card className="border-brand !bg-brand p-4 text-white">
        <p className="text-sm text-white/70">Coût total</p>
        <p className="text-3xl font-semibold num">{fcfa(q.totalCost)}</p>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-white/70">Prix de l'article</dt><dd className="num">{fcfa(q.price)}</dd></div>
          <div className="flex justify-between"><dt className="text-white/70">Frais de dossier</dt><dd className="num">{fcfa(q.fees)}</dd></div>
        </dl>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full">
          <caption className="border-b border-line px-4 py-3 text-left text-sm font-semibold">{q.lines.length} échéances après l'apport</caption>
          <thead className="border-b border-line"><tr><th className="th">N°</th><th className="th">Date</th><th className="th !text-right">Montant</th></tr></thead>
          <tbody className="divide-y divide-line">
            <tr><td className="td">—</td><td className="td">Apport, à la signature</td><td className="td whitespace-nowrap !text-right num">{fcfa(q.downPayment)}</td></tr>
            {q.lines.map((l) => (
              <tr key={l.n}><td className="td num">{l.n}</td><td className="td num">{date(`${l.dueDate}T00:00`)}</td><td className="td whitespace-nowrap !text-right num">{fcfa(l.amount)}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-ink-subtle">Simulation de démonstration. Les dates partent d'une signature aujourd'hui.</p>

      {soldOut
        ? <Notice tone="warning">Article en rupture de stock : le contrat ne peut pas être établi.</Notice>
        : <Link to={paths.contract(id, q.plan.id, q.downPayment)} className="block"><Button size="lg" block>Continuer vers le contrat</Button></Link>}
    </div>
  );
}
