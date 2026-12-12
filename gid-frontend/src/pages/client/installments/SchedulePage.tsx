import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarClock, Info } from 'lucide-react';
import { Button, Card, Notice, PageHeader, Progress, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { InstallmentStatusBadge } from '@/features/installments/components/InstallmentStatusBadge';
import { BackLink, LoadError, Loading } from '@/features/installments/components/States';
import { PAYMENT_SCREEN_READY, paths } from '@/features/installments/paths';
import { listContracts, resetDemo } from '@/features/installments/service';
import type { ContractView } from '@/features/installments/types';
import { useAsync } from '@/features/installments/useAsync';
import { cn } from '@/lib/cn';
import { date, fcfa } from '@/lib/format';

const day = (iso: string) => date(`${iso}T00:00`);

/** Écran 67 — Mon échéancier (client). */
export default function SchedulePage() {
  const { contractId } = useParams();
  const { user, country } = useApp();
  const nav = useNavigate();
  const { data, error, loading, reload } = useAsync(() => listContracts(user.id, country), [user.id, country]);
  const contract = contractId ? data?.find((c) => c.id === contractId) : data?.[0];

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Mon échéancier" />
      {loading && <Loading />}
      {error && (
        <LoadError message={error} onRetry={reload}
          extra={<Button variant="ghost" block onClick={() => { resetDemo(user.id); reload(); }}>Réinitialiser les données de démonstration</Button>} />
      )}
      {data && !contract && (
        <Card className="p-6 text-center">
          <CalendarClock size={28} className="mx-auto text-ink-subtle" />
          <p className="mt-3 font-semibold">{contractId ? 'Échéancier introuvable' : 'Aucun échéancier en cours'}</p>
          <p className="mt-1 text-sm text-ink-muted">Choisissez un article et payez-le en plusieurs fois.</p>
          {contractId && <BackLink to={paths.schedule()}>Mes échéanciers</BackLink>}
          <Link to="/client/catalogue" className="mt-4 block"><Button size="lg" block>Voir le catalogue</Button></Link>
        </Card>
      )}
      {data && contract && (
        <>
          {data.length > 1 && (
            <Select aria-label="Échéancier affiché" className="mb-3" value={contract.id} onChange={(e) => nav(paths.schedule(e.target.value), { replace: true })}>
              {data.map((c) => <option key={c.id} value={c.id}>{c.productName} · {c.planName} · signé le {date(c.signedAt)}</option>)}
            </Select>
          )}
          <Schedule key={contract.id} c={contract} />
        </>
      )}
    </div>
  );
}

function Schedule({ c }: { c: ContractView }) {
  const nav = useNavigate();
  const [notReady, setNotReady] = useState(false);
  const pay = () => (PAYMENT_SCREEN_READY ? nav(paths.pay(c.id)) : setNotReady(true));
  const next = c.next;
  const late = !c.awaitingDownPayment && next !== undefined && next.daysLate > 0;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <p className="font-semibold">{c.productName}</p>
        <p className="text-xs text-ink-subtle">{c.planName} · signé le {date(c.signedAt)}</p>
        <div className="mt-3 flex items-baseline justify-between">
          <p className="text-2xl font-semibold text-brand num">{c.progress} %</p>
          <p className="text-xs text-ink-muted">remboursé</p>
        </div>
        <Progress value={c.progress} tone="success" className="mt-1" />
        <div className="mt-2 flex justify-between gap-3 text-xs num">
          <span>Payé {fcfa(c.paidTotal)}</span><span className="text-ink-subtle">Reste {fcfa(c.remainingTotal)}</span>
        </div>
      </Card>

      {next ? (
        <Card className={cn('p-4 text-white', late ? 'border-danger !bg-danger' : 'border-brand !bg-brand')}>
          <p className="text-sm text-white/80">
            {c.awaitingDownPayment ? 'Apport à régler' : `Prochaine échéance · n° ${next.n}`}
          </p>
          <p className="text-3xl font-semibold num">{fcfa(c.awaitingDownPayment ? c.downPayment.amount - c.downPayment.paid : next.remaining)}</p>
          <p className="mt-1 text-sm text-white/80">
            {c.awaitingDownPayment ? "L'article sera réservé après validation comptable."
              : late ? `Prévue le ${day(next.dueDate)}, en retard de ${next.daysLate} jours`
              : next.status === 'due' ? "À régler aujourd'hui" : `À régler avant le ${day(next.dueDate)}`}
          </p>
          {!c.awaitingDownPayment && c.dueNow > next.remaining && (
            <p className="mt-1 text-sm font-medium">Total arrivé à échéance : <span className="num">{fcfa(c.dueNow)}</span></p>
          )}
          <Button size="lg" variant="secondary" block className="mt-3" onClick={pay}>Payer maintenant</Button>
        </Card>
      ) : <Notice tone="success" title="Échéancier soldé">Toutes les échéances sont payées.</Notice>}

      {notReady && (
        <Notice tone="info" icon={<Info size={18} />} title="Paiement Mobile Money bientôt disponible">
          En attendant, réglez en espèces auprès de votre agent.
        </Notice>
      )}

      <Card>
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Échéances</h2>
        <ul className="divide-y divide-line">
          <li className="flex items-center justify-between gap-3 px-4 py-3">
            <div><p className="font-medium">Apport</p><p className="text-xs text-ink-subtle">À la signature</p></div>
            <div className="text-right">
              <p className="font-semibold num">{fcfa(c.downPayment.amount)}</p>
              <InstallmentStatusBadge status={c.awaitingDownPayment ? 'due' : 'payee'} />
            </div>
          </li>
          {c.installments.map((i) => (
            <li key={i.n} aria-current={next?.n === i.n ? 'step' : undefined}
              className={cn('flex items-center justify-between gap-3 px-4 py-3', next?.n === i.n && !c.awaitingDownPayment && 'bg-action-soft')}>
              <div className="min-w-0">
                <p className="font-medium">Échéance {i.n}</p>
                <p className="text-xs text-ink-subtle num">{day(i.dueDate)}</p>
                {i.status === 'partielle' && <p className="text-xs text-warning-ink num">Payé {fcfa(i.paid)}, reste {fcfa(i.remaining)}</p>}
                {i.daysLate > 0 && <p className="text-xs text-danger num">{i.daysLate} jours de retard</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold num">{fcfa(i.amount)}</p>
                <InstallmentStatusBadge status={i.status} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-xs text-ink-subtle">
        Données de démonstration. Un versement s'ajoute à l'échéancier après validation par la comptabilité ; il règle d'abord l'échéance la plus ancienne.
        Pénalité de retard : {fcfa(c.penalty.amount)} après {c.penalty.graceDays} jours.
      </p>
    </div>
  );
}
