import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { DemoReceipt, LoadState, useLoad } from '@/components/echeances/shared';
import { Button, Card, Field, Input, Notice, PageHeader, PhoneInput } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { OPERATORS } from '@/data/mock/echeances.mock';
import { balance, fetchClients, payMobileMoney, type Payment } from '@/data/services/echeanceService';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { date, fcfa } from '@/lib/format';

/** Écran 68 — Payer une échéance par Mobile Money. */
export default function MobileMoneyPage() {
  const { country, online } = useApp();
  // Démo : le premier client fictif du pays représente le client connecté.
  const { data, error, reload } = useLoad(async () => (await fetchClients(country))[0], country);
  const [operator, setOperator] = useState('');
  const [typed, setTyped] = useState<string>();
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'saisie' | 'confirmation' | 'attente'>('saisie');
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<Payment>();

  if (done) return <DemoReceipt payment={done}><Link to="/client/rappels"><Button block>Voir mes rappels</Button></Link></DemoReceipt>;
  if (!data) return <LoadState error={error} retry={reload} />;

  const { due, next, total } = balance(data);
  if (!next) return <Notice tone="success">Aucun montant à payer pour le moment.</Notice>;
  const amount = Number(typed ?? (due || next.open));
  const digits = phone.replace(/\s/g, '');

  const check = () => {
    setFailure(!operator ? 'Choisissez un opérateur.'
      : !amount || amount > total ? `Saisissez un montant entre 1 et ${fcfa(total)}.`
      : !/^\d{8}$/.test(digits) ? 'Le numéro doit contenir 8 chiffres.' : undefined);
    if (operator && amount && amount <= total && /^\d{8}$/.test(digits)) setStep('confirmation');
  };
  const pay = async () => {
    setStep('attente'); setFailure(undefined);
    try { setDone(await payMobileMoney(data, amount, operator, digits)); }
    catch (e) { setFailure((e as Error).message); setStep('saisie'); }
  };

  if (step === 'attente') return (
    <div role="status" className="mx-auto max-w-md py-16 text-center">
      <Loader2 size={36} className="mx-auto animate-spin text-action" />
      <h1 className="mt-4 text-lg font-semibold">En attente de confirmation</h1>
      <p className="mt-1 text-ink-muted">Validez la demande {operator} sur votre téléphone. Ne fermez pas cet écran.</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title="Payer par Mobile Money" subtitle={`${data.article} · ${next.label} du ${date(next.dueDate)}`} />
      {!online && <Notice tone="offline">Le paiement Mobile Money nécessite une connexion.</Notice>}
      {failure && <Notice tone="danger">{failure}</Notice>}
      {step === 'confirmation' ? (
        <Card className="space-y-3 p-5 text-center">
          <p className="text-ink-muted">Confirmer le paiement</p>
          <p className="text-3xl font-semibold num">{fcfa(amount)}</p>
          <p>{operator} · <span className="num">{countryOf(country).dialCode} {digits}</span></p>
          <Button block size="lg" disabled={!online} onClick={pay}>Confirmer et payer</Button>
          <Button block variant="ghost" size="lg" onClick={() => setStep('saisie')}>Modifier</Button>
        </Card>
      ) : (
        <Card className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Opérateur">
            {OPERATORS[country].map((o) => (
              <button key={o} type="button" role="radio" aria-checked={operator === o} onClick={() => setOperator(o)}
                className={cn('h-12 rounded-lg border font-medium', operator === o ? 'border-action bg-action-soft text-action' : 'border-line')}>{o}</button>
            ))}
          </div>
          <Field label="Montant (FCFA)" hint={`Montant dû : ${fcfa(due)} · Reste du plan : ${fcfa(total)}`}>
            <Input inputMode="numeric" value={typed ?? String(amount)} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Numéro Mobile Money" hint={import.meta.env.DEV ? 'Démo : un numéro finissant par 00 est refusé.' : undefined}>
            <PhoneInput dialCode={countryOf(country).dialCode} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Button block size="lg" disabled={!online} onClick={check}>Continuer</Button>
        </Card>
      )}
    </div>
  );
}
