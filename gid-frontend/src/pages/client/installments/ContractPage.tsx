import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CloudOff } from 'lucide-react';
import { Button, Card, Field, Input, Notice, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { ArticleSummary } from '@/features/installments/components/ArticleSummary';
import { SignaturePad } from '@/features/installments/components/SignaturePad';
import { BackLink, LoadError, Loading } from '@/features/installments/components/States';
import { paths } from '@/features/installments/paths';
import { getSimulationContext, requestOtp, signContract, simulate, type SimulationContext } from '@/features/installments/service';
import type { ContractView, SignatureMethod } from '@/features/installments/types';
import { useAsync } from '@/features/installments/useAsync';
import { cn } from '@/lib/cn';
import { date, fcfa } from '@/lib/format';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Erreur inattendue');

/** Écran 66 — Contrat d'échéancier : résumé, acceptation, code SMS ou signature au doigt. */
export default function ContractPage() {
  const { id = '' } = useParams();
  const { country } = useApp();
  const [params] = useSearchParams();
  const { data, error, loading, reload } = useAsync(() => getSimulationContext(id, country), [id, country]);
  const [signed, setSigned] = useState<ContractView>();
  const apport = params.get('apport');
  const quote = data && simulate(data, params.get('plan'), apport === null ? undefined : Number(apport));

  if (signed) return (
    <div className="mx-auto max-w-md space-y-4" role="status">
      <Card className="p-6 text-center">
        <CheckCircle2 size={44} className="mx-auto text-success" />
        <h1 className="mt-3 text-xl font-semibold">Contrat accepté</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {signed.productName}, {signed.planName}. Réglez l'apport de <span className="num">{fcfa(signed.downPayment.amount)}</span> : l'article sera réservé après sa validation par la comptabilité.
        </p>
      </Card>
      <Link to={paths.schedule(signed.id)} className="block"><Button size="lg" block>Voir mon échéancier</Button></Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-md">
      <BackLink to={quote ? paths.simulator(id, quote.plan.id, quote.downPayment) : paths.simulator(id)}>Simulateur</BackLink>
      <PageHeader title="Votre contrat d'échéancier" />
      {loading && <Loading />}
      {error && <LoadError message={error} onRetry={reload} />}
      {data && quote && <ContractForm ctx={data} planId={quote.plan.id} downPayment={quote.downPayment} onSigned={setSigned} />}
    </div>
  );
}

function ContractForm({ ctx, planId, downPayment, onSigned }: {
  ctx: SimulationContext; planId: ContractView['planId']; downPayment: number; onSigned: (c: ContractView) => void;
}) {
  const { user, country, online } = useApp();
  const q = simulate(ctx, planId, downPayment);
  const [accepted, setAccepted] = useState(false);
  const [method, setMethod] = useState<SignatureMethod>('otp');
  const [demoCode, setDemoCode] = useState<string>();
  const [otp, setOtp] = useState('');
  const [drawn, setDrawn] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState<'send' | 'sign'>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (ctx.availability.status === 'rupture') return <Notice tone="warning">Article en rupture de stock : le contrat ne peut pas être établi.</Notice>;

  const send = async () => {
    setBusy('send'); setError(undefined);
    try { setDemoCode((await requestOtp(user.phone)).demoCode); setOtp(''); setWait(30); }
    catch (e) { setError(message(e)); }
    finally { setBusy(undefined); }
  };

  const proofReady = method === 'otp' ? !!demoCode && otp.length === 6 : drawn;

  const submit = async () => {
    setBusy('sign'); setError(undefined);
    try {
      onSigned(await signContract({ userId: user.id, country, productId: ctx.product.id, planId, downPayment: q.downPayment, method, otp }));
    } catch (e) { setError(message(e)); }
    finally { setBusy(undefined); }
  };

  const first = q.lines[0];
  const lastLine = q.lines[q.lines.length - 1];
  const rows: [string, string][] = [
    ['Plan', q.plan.name],
    ['Apport, à la signature', fcfa(q.downPayment)],
    [`${q.lines.length - 1} échéances ${q.plan.frequency}s de`, fcfa(first.amount)],
    ['Dernière échéance', fcfa(lastLine.amount)],
    ['Première date', date(`${first.dueDate}T00:00`)],
    ['Dernière date', date(`${lastLine.dueDate}T00:00`)],
    ['Frais de dossier', fcfa(q.fees)],
    ['Coût total', fcfa(q.totalCost)],
  ];

  return (
    <div className="space-y-4">
      <ArticleSummary product={ctx.product} price={ctx.price} />
      <Card className="p-4">
        <dl className="space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3"><dt className="text-ink-muted">{label}</dt><dd className="text-right font-medium num">{value}</dd></div>
          ))}
        </dl>
      </Card>
      <Notice tone="warning" title="Pénalité de retard">
        {fcfa(ctx.penalty.amount)} par échéance non réglée {ctx.penalty.graceDays} jours après sa date.
      </Notice>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-card border border-line bg-white p-4 text-sm">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-action" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        J'ai lu le résumé et j'accepte l'échéancier et la pénalité de retard.
      </label>

      {!online && <Notice tone="offline" icon={<CloudOff size={18} />}>Vous êtes hors ligne. La validation du contrat demande une connexion.</Notice>}

      {accepted && (
        <Card className="space-y-3 p-4">
          <div role="group" aria-label="Mode de validation" className="grid grid-cols-2 gap-2">
            {([['otp', 'Code par SMS'], ['signature', 'Signature au doigt']] as const).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={method === k} onClick={() => { setMethod(k); setDrawn(false); setError(undefined); }}
                className={cn('min-h-11 rounded-lg border px-2 text-xs font-medium', method === k ? 'border-action bg-action-soft text-action' : 'border-line')}>
                {label}
              </button>
            ))}
          </div>

          {method === 'signature' ? <SignaturePad onChange={setDrawn} /> : (
            <>
              <p className="text-sm text-ink-muted">Le code est envoyé au <span className="font-medium text-ink num">{user.phone}</span>.</p>
              {demoCode && (
                <>
                  <Notice tone="info">Démonstration (aucun SMS envoyé) : code <b className="num">{demoCode}</b></Notice>
                  <Field label="Code à 6 chiffres">
                    <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} className="text-center text-xl font-semibold tracking-[0.4em] num"
                      onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '')); setError(undefined); }} />
                  </Field>
                </>
              )}
              <Button variant="secondary" size="lg" block onClick={send} disabled={!online || !!busy || wait > 0}>
                {busy === 'send' ? 'Envoi…' : wait > 0 ? `Renvoyer le code dans ${wait} s` : demoCode ? 'Renvoyer le code' : 'Recevoir le code'}
              </Button>
            </>
          )}
        </Card>
      )}

      {error && <p role="alert" className="flex items-center gap-1.5 text-sm text-danger"><AlertCircle size={15} />{error}</p>}
      <Button size="lg" block onClick={submit} disabled={!accepted || !proofReady || !online || !!busy}>
        {busy === 'sign' ? 'Validation…' : 'Valider le contrat'}
      </Button>
    </div>
  );
}
