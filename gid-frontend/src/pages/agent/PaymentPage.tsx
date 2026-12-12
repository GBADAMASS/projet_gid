import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, CheckCircle2, Info, Lock, XCircle } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader, Select, Stat } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CLIENTS, OPERATIONS, countryOf, productById } from '@/data/store';
import { agencyById, remaining } from '@/data/selectors';
import { outbox, localOperations } from '@/data/outbox';
import { ApiError, api } from '@/lib/api';
import { date as fmtDate, fcfa, time as fmtTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const schema = z.object({
  amount: z.string().refine((v) => Number(v.replace(/\D/g, '')) > 0, 'Saisissez le montant encaissé.'),
  receipt: z.string().trim().min(4, 'Saisissez le numéro du reçu physique.'),
});
type FormValues = z.infer<typeof schema>;

/**
 * Écran 22 — Enregistrer un paiement + n° du reçu physique (sections C, E).
 * Source : AZO agent_05 (reçu, photo) + Onboarding agent_04 (mise en page). Doublons ALY 6 ×3 pays et mobile_4 écartés.
 */
export default function PaymentPage() {
  const [params] = useSearchParams();
  const { user, country, online, refresh } = useApp();
  const client = CLIENTS.find((c) => c.id === params.get('client')) ?? CLIENTS[0];
  const [purchaseId, setPurchaseId] = useState(params.get('achat') ?? client?.purchases[0]?.id);
  const [method, setMethod] = useState<'especes' | 'mobile_money'>('especes');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'serveur' | 'appareil'>();
  const [now] = useState(() => new Date().toISOString());
  const nav = useNavigate();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });
  const pu = client?.purchases.find((p) => p.id === purchaseId) ?? client?.purchases[0];
  const receipt = watch('receipt')?.trim() ?? '';
  // Contrôle local des reçus déjà utilisés (section E) — confirmé par le serveur (422 si doublon).
  const used = receipt.length >= 4 && OPERATIONS.some((o) => o.receiptNumber === receipt && o.validation !== 'rejete');

  if (!client || !pu) return <Notice tone="warning">Aucun client ou achat sélectionné.</Notice>;

  const submit = handleSubmit(async (v) => {
    const amountNum = Number(v.amount.replace(/\D/g, ''));
    setError(undefined);
    if (amountNum > remaining(pu)) return setError(`Le montant dépasse le solde restant (${fcfa(remaining(pu))}).`);
    const payment = { uuid: crypto.randomUUID(), clientId: client.id, purchaseId: pu.id, amount: amountNum, method, receiptNumber: v.receipt.trim(), capturedAt: new Date().toISOString() };
    if (!online) {
      outbox.push(payment);
      OPERATIONS.unshift(...localOperations(user).filter((o) => o.id === `local-${payment.uuid}`));
      return setDone('appareil');
    }
    setBusy(true);
    try {
      await api('/operations', { body: payment });
      await refresh();
      setDone('serveur');
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('receiptNumber') ?? e.field('amount') ?? e.message) : 'Erreur inattendue');
    } finally { setBusy(false); }
  });

  if (done) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success"><CheckCircle2 size={28} /></span>
        <h1 className="mt-4 text-xl font-semibold">Paiement enregistré</h1>
        <p className="mt-1 text-sm text-ink-muted">{done === 'serveur' ? 'Envoyé au serveur.' : "Conservé sur l'appareil, envoi automatique au retour du réseau."} Il sera ajouté au portefeuille du client après validation comptable.</p>
        <div className="mt-6 grid grid-cols-2 gap-3"><Button variant="secondary" onClick={() => nav('/agent/operations')}>Mes opérations</Button><Button onClick={() => nav('/agent')}>Ma journée</Button></div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Enregistrer un paiement" breadcrumb={['Clients', client.fullName, 'Paiement']} />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card className="border-brand !bg-brand p-5 text-white">
            <p className="text-xs text-white/60">Client</p>
            <p className="font-semibold">{client.fullName} · {client.dossier}</p>
            <div className="mt-3 flex items-end justify-between"><span className="text-xs text-white/60">Solde restant validé</span><span className="text-2xl font-semibold num">{fcfa(remaining(pu))}</span></div>
          </Card>
          <Card>
            <CardBody className="space-y-4">
              {client.purchases.length > 1 && (
                <Field label="Achat concerné">
                  <Select value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)}>
                    {client.purchases.map((p) => <option key={p.id} value={p.id}>{productById(p.productId).name} — reste {fcfa(remaining(p))}</option>)}
                  </Select>
                </Field>
              )}
              <Field label="Montant encaissé (FCFA)" required error={errors.amount?.message}><Input inputMode="numeric" placeholder="20 000" className="h-14 text-lg font-semibold num" invalid={!!errors.amount} {...register('amount')} /></Field>
              <div>
                <p className="label">Mode de paiement</p>
                <div className="grid grid-cols-2 gap-2">
                  {([['especes', 'Espèces'], ['mobile_money', 'Mobile Money']] as const).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setMethod(v)} className={cn('h-11 rounded-lg border text-sm font-medium', method === v ? 'border-action bg-action-soft text-action' : 'border-line')}>{l}</button>
                  ))}
                </div>
              </div>
              <Field label="N° du reçu physique" required
                error={errors.receipt?.message ?? (used && <span className="flex items-center gap-1"><XCircle size={13} />Ce numéro de reçu a déjà été utilisé.</span>)}
                hint="Recopiez le numéro imprimé sur le carnet de reçus GID.">
                <Input placeholder="Ex. 004584" className="num" invalid={used || !!errors.receipt} {...register('receipt')} />
              </Field>
              <Button variant="secondary" block icon={<Camera size={16} />}>Photographier le reçu (facultatif)</Button>
            </CardBody>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Lock size={14} className="text-ink-subtle" />Informations verrouillées</span>} />
            <CardBody className="grid grid-cols-2 gap-4">
              <Stat label="Date" value={fmtDate(now)} /><Stat label="Heure" value={fmtTime(now)} />
              <Stat label="Pays" value={countryOf(country).name} /><Stat label="Agence" value={agencyById(user.agencyId ?? '')?.name ?? '—'} />
              <Stat label="Agent" value={user.fullName} className="col-span-2" />
            </CardBody>
          </Card>
          <Notice tone="info" icon={<Info size={16} />}>Montant <b>déclaré</b> : il sera crédité au client après validation par la comptabilité.</Notice>
          {error && <Notice tone="danger" icon={<XCircle size={16} />}>{error}</Notice>}
          {!online && <Notice tone="warning">Hors ligne : le paiement sera gardé sur l'appareil et envoyé au retour du réseau.</Notice>}
          <Button size="lg" block disabled={used || busy} onClick={submit}>{busy ? 'Envoi…' : 'Enregistrer le paiement'}</Button>
        </div>
      </div>
    </>
  );
}
