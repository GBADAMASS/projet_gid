import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, Phone, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Button, Card, CardBody, CardHeader, Kpi, Notice, PageHeader } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { fcfa } from '@/lib/format';
import { date, today } from '@/lib/format';
import type { CollectionStatus } from '@/types/moduleL';

const labels: Record<CollectionStatus, string> = {
  a_traiter: 'À traiter', promesse: 'Promesse', en_cours: 'En cours',
  contentieux: 'Contentieux', solde: 'Soldé',
};
const tones: Record<CollectionStatus, 'warning' | 'info' | 'neutral' | 'danger' | 'success'> = {
  a_traiter: 'warning', promesse: 'info', en_cours: 'neutral', contentieux: 'danger', solde: 'success',
};
const transitions: Record<CollectionStatus, CollectionStatus[]> = {
  a_traiter: ['en_cours', 'contentieux'],
  promesse: ['a_traiter', 'en_cours', 'contentieux'],
  en_cours: ['a_traiter', 'contentieux'],
  contentieux: ['en_cours'],
  solde: [],
};

export default function RecoveryCasePage() {
  const { id = '' } = useParams();
  const load = useCallback(async () => {
    const { data: collectionCase } = await moduleLApi.collectionCase(id);
    const [client, contract, aging] = await Promise.all([
      moduleLApi.client(collectionCase.clientId),
      moduleLApi.installmentContract(collectionCase.installmentContractId),
      moduleLApi.aging({ countryCode: collectionCase.countryCode }),
    ]);
    return {
      collectionCase,
      client: client.data,
      contract: contract.data,
      daysOverdue: aging.data.find((item) => item.contractId === String(collectionCase.installmentContractId))?.oldestDaysOverdue ?? 0,
    };
  }, [id]);
  const { data, loading, error: loadError, retry, reload } = useApiResource(load);
  const dossier = data?.collectionCase;
  const [promiseDate, setPromiseDate] = useState('');
  const [promiseAmount, setPromiseAmount] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!dossier) return;
    setPromiseDate(dossier.promiseDate ?? today());
    setPromiseAmount(String(dossier.promiseAmount ?? dossier.balance));
  }, [dossier?.id]);

  const savePromise = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dossier) return;
    const amount = Number(promiseAmount);
    if (!promiseDate || promiseDate < today() || !Number.isInteger(amount) || amount <= 0 || amount > dossier.balance) {
      setError('Choisissez une date à venir et un montant entier entre 1 et le solde dû.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await moduleLApi.transitionCollectionCase(dossier.id, {
        status: 'promesse',
        promiseDate,
        promiseAmount: amount,
        notes: `Promesse de ${fcfa(amount)} pour le ${date(promiseDate)}.`,
      });
      await reload();
      setMessage('Promesse de règlement enregistrée.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La promesse n’a pas pu être enregistrée.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (nextStatus: CollectionStatus) => {
    if (!dossier) return;
    setSaving(true);
    setError('');
    try {
      await moduleLApi.transitionCollectionCase(dossier.id, { status: nextStatus });
      await reload();
      setMessage(`Statut mis à jour : ${labels[nextStatus]}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le statut n’a pas pu être mis à jour.');
    } finally {
      setSaving(false);
    }
  };

  const recordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dossier) return;
    const amount = Number(paymentAmount);
    if (!Number.isInteger(amount) || amount <= 0 || amount > dossier.balance) {
      setError(`Saisissez un montant entier entre 1 et ${dossier.balance} FCFA.`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await moduleLApi.recordInstallmentPayment(dossier.installmentContractId, amount);
      await reload();
      setPaymentAmount('');
      setMessage('Règlement enregistré et échéancier actualisé par le serveur.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Le règlement n’a pas pu être enregistré.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title={dossier ? `Dossier de recouvrement · ${dossier.dossier ?? dossier.id}` : 'Dossier de recouvrement'}
        subtitle={dossier ? `${dossier.clientName ?? 'Client'} · ${data?.contract.productName ?? 'Échéancier'}` : undefined}
        breadcrumb={['Comptabilité', 'File de recouvrement']}
        actions={<Link to="/compta/recouvrement" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium hover:bg-surface-muted"><ArrowLeft size={15} /> Retour à la file</Link>}
      />
      <ModuleLPageState loading={loading} error={loadError} onRetry={retry}>
        {dossier && data && (
          <>
            {message && <Notice tone="success" icon={<CheckCircle2 size={16} />} className="mb-5">{message}</Notice>}
            {error && <Notice tone="danger" icon={<ShieldAlert size={16} />} className="mb-5">{error}</Notice>}

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Kpi label="Solde à recouvrer" value={fcfa(dossier.balance)} tone={dossier.balance > 0 ? 'warning' : 'success'} />
              <Kpi label="Retard" value={`${data.daysOverdue} jours`} />
              <Kpi label="Statut du dossier" value={<Badge tone={tones[dossier.status]}>{labels[dossier.status]}</Badge>} />
              <Kpi label="Dernier contact" value={dossier.lastContactAt ? date(dossier.lastContactAt) : 'Aucun'} />
            </div>

            <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
              <div className="space-y-5">
                <Card>
                  <CardHeader title="Informations client" subtitle="Coordonnées et rattachement au portefeuille terrain." />
                  <CardBody className="grid gap-5 sm:grid-cols-2">
                    <div><p className="text-xs text-ink-subtle">Client</p><p className="mt-1 font-semibold">{data.client.fullName}</p></div>
                    <div><p className="text-xs text-ink-subtle">N° de dossier</p><p className="mt-1 font-medium">{data.client.dossier}</p></div>
                    <div><p className="text-xs text-ink-subtle">Téléphone</p><a className="mt-1 inline-flex items-center gap-2 font-medium text-action hover:underline" href={`tel:${data.client.phone.replace(/\s/g, '')}`}><Phone size={14} />{data.client.phone}</a></div>
                    <div><p className="text-xs text-ink-subtle">Pays</p><p className="mt-1 font-medium">{data.client.country}</p></div>
                    <div><p className="text-xs text-ink-subtle">Agence</p><p className="mt-1 font-medium">{dossier.agencyName ?? '—'}</p></div>
                    <div><p className="text-xs text-ink-subtle">Agent référent</p><p className="mt-1 font-medium">{dossier.agentName ?? '—'}</p></div>
                    <div><p className="text-xs text-ink-subtle">Article financé</p><p className="mt-1 font-medium">{data.contract.productName ?? '—'}</p></div>
                    <div><p className="text-xs text-ink-subtle">Prochaine promesse</p><p className="mt-1 font-medium">{dossier.promiseDate ? date(dossier.promiseDate) : 'Aucune enregistrée'}</p></div>
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="Historique du suivi" subtitle="Dernière note enregistrée au dossier." />
                  <CardBody className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-action-soft text-action"><CalendarDays size={17} /></span>
                    <div><p className="text-sm font-medium">{dossier.lastContactAt ? date(dossier.lastContactAt) : '—'} · {dossier.agentName ?? '—'}</p><p className="mt-1 text-sm text-ink-muted">{dossier.notes ?? 'Aucune note.'}</p></div>
                  </CardBody>
                </Card>
              </div>

              <div className="space-y-5">
                <Card>
                  <CardHeader title="Mettre à jour le statut" subtitle="Le serveur contrôle les transitions autorisées." />
                  <CardBody className="space-y-3">
                    {transitions[dossier.status].map((next) => (
                      <Button key={next} block disabled={saving} variant={next === 'contentieux' ? 'danger' : 'secondary'} onClick={() => void changeStatus(next)}>
                        Passer à « {labels[next]} »
                      </Button>
                    ))}
                    {dossier.status === 'solde' && <p className="text-sm text-success">Dossier soldé et clôturé.</p>}
                  </CardBody>
                </Card>
                {dossier.status !== 'solde' && (
                  <Card>
                    <CardHeader title="Enregistrer une promesse" subtitle="Une date future et un montant sont requis." />
                    <CardBody>
                      <form className="space-y-4" onSubmit={savePromise}>
                        <label><span className="label">Date convenue</span><input className="input" type="date" min={today()} required value={promiseDate} onChange={(event) => setPromiseDate(event.target.value)} /></label>
                        <label><span className="label">Montant promis (FCFA)</span><input className="input" type="number" min="1" max={dossier.balance} step="1" required value={promiseAmount} onChange={(event) => setPromiseAmount(event.target.value)} /></label>
                        <Button block type="submit" disabled={saving}>Enregistrer la promesse</Button>
                      </form>
                    </CardBody>
                  </Card>
                )}
                {dossier.status !== 'solde' && dossier.balance > 0 && (
                  <Card>
                    <CardHeader title="Enregistrer un règlement" subtitle="L’échéancier et le dossier seront actualisés par le serveur." />
                    <CardBody>
                      <form className="space-y-4" onSubmit={recordPayment}>
                        <label><span className="label">Montant reçu (FCFA)</span><input className="input" type="number" min="1" max={dossier.balance} step="1" required value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></label>
                        <Button block type="submit" variant="success" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le règlement'}</Button>
                      </form>
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          </>
        )}
      </ModuleLPageState>
    </>
  );
}
