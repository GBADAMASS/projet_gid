import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownUp, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { fcfa as formatFcfa } from '@/lib/format';
import { date, today } from '@/lib/format';
import type { CountryCode } from '@/types/domain';
import type { InstallmentContractRecord } from '@/types/moduleL';

type CountryFilter = 'ALL' | CountryCode;
type SortKey = 'clientName' | 'balance' | 'nextDue';

function nextDueFor(contract: InstallmentContractRecord): string {
  return contract.installments
    .filter((installment) => installment.balance > 0)
    .map((installment) => installment.dueDate)
    .sort()[0] ?? '';
}

export default function OutstandingPage() {
  const { scope } = useApp();
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<CountryFilter>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('nextDue');
  const [descending, setDescending] = useState(false);
  const [selected, setSelected] = useState<InstallmentContractRecord>();
  const [amount, setAmount] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);
  const load = useCallback(
    () => moduleLApi.installmentContracts({
      countryCode: scope === 'ALL' ? undefined : scope,
      status: 'actif',
    }).then((response) => response.data),
    [scope],
  );
  const { data = [], loading, error, retry, reload } = useApiResource(load);

  const rows = useMemo(() => data
    .filter((contract) => country === 'ALL' || contract.countryCode === country)
    .filter((contract) => !query || `${contract.clientName ?? ''} ${contract.dossier ?? ''} ${contract.productName ?? ''}`.toLowerCase().includes(query.toLowerCase()))
    .map((contract) => ({ ...contract, nextDue: nextDueFor(contract) }))
    .sort((a, b) => {
      const left = a[sortKey] ?? '';
      const right = b[sortKey] ?? '';
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'fr');
      return descending ? -comparison : comparison;
    }), [country, data, descending, query, sortKey]);

  const totalOutstanding = rows.reduce((sum, row) => sum + row.balance, 0);
  const todayDate = new Date(`${today()}T00:00:00`);
  const dueSoon = rows.reduce((sum, row) => sum + row.installments.reduce((dueSum, installment) => {
    const daysUntil = Math.floor((new Date(`${installment.dueDate}T00:00:00`).getTime() - todayDate.getTime()) / 86_400_000);
    return daysUntil >= 0 && daysUntil <= 7 ? dueSum + installment.balance : dueSum;
  }, 0), 0);
  const overduePlans = rows.filter((row) => row.installments.some((item) => item.status === 'en_retard')).length;

  const sortButton = (label: string, key: SortKey) => (
    <button className="inline-flex items-center gap-1.5 hover:text-action" onClick={() => {
      if (sortKey === key) setDescending(!descending);
      else { setSortKey(key); setDescending(false); }
    }}>{label}<ArrowDownUp size={12} aria-hidden="true" /></button>
  );

  const recordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const paymentAmount = Number(amount);
    if (!Number.isInteger(paymentAmount) || paymentAmount <= 0 || paymentAmount > selected.balance) {
      setActionError(`Saisissez un montant entier entre 1 et ${selected.balance} FCFA.`);
      return;
    }

    setSaving(true);
    setActionError('');
    try {
      await moduleLApi.recordInstallmentPayment(selected.id, paymentAmount);
      await reload();
      setSelected(undefined);
      setAmount('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Le paiement n’a pas pu être enregistré.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Encours et échéances" subtitle="Encours et prochaines dates de règlement fournis par l’API comptable." breadcrumb={['Comptabilité', 'Crédit']} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            <Kpi label="Solde total dû" value={formatFcfa(totalOutstanding)} tone="brand" hint={`${rows.length} plans actifs`} />
            <Kpi label="Échéances à 7 jours" value={formatFcfa(dueSoon)} />
            <Kpi label="Plans avec retard" value={overduePlans} tone={overduePlans ? 'warning' : 'success'} />
          </div>
          <Card className="mt-6">
            <CardHeader title="Portefeuille actif" subtitle="Les soldes de chaque échéancier sont ceux renvoyés par le serveur." />
            <CardBody className="flex flex-wrap gap-3 border-b border-line">
              <label className="relative min-w-56 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Client, dossier ou article" aria-label="Rechercher un plan" />
              </label>
              {scope === 'ALL' && <select className="input w-auto min-w-40" value={country} onChange={(event) => setCountry(event.target.value as CountryFilter)} aria-label="Filtrer par pays">
                <option value="ALL">Tous les pays</option><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option>
              </select>}
            </CardBody>
            <DataTable rows={rows} rowKey={(row) => String(row.id)} empty="Aucun plan actif ne correspond à ces filtres." columns={[
              { key: 'client', header: sortButton('Client / dossier', 'clientName'), render: (row) => <div><p className="font-medium">{row.clientName ?? '—'}</p><p className="text-xs text-ink-subtle">{row.dossier ?? '—'} · {row.countryCode}</p></div> },
              { key: 'product', header: 'Article / fréquence', render: (row) => <div><p>{row.productName ?? '—'}</p><p className="text-xs text-ink-subtle">{row.frequency} · {row.installmentCount} échéances</p></div> },
              { key: 'due', header: sortButton('Prochaine échéance', 'nextDue'), render: (row) => row.nextDue ? <div><p>{date(row.nextDue)}</p><p className="text-xs text-ink-subtle">{formatFcfa(row.installments.find((item) => item.dueDate === row.nextDue)?.balance ?? 0)}</p></div> : <Badge tone="success">Aucune à venir</Badge> },
              { key: 'balance', header: sortButton('Solde restant dû', 'balance'), align: 'right', render: (row) => <span className="font-semibold num">{formatFcfa(row.balance)}</span> },
              { key: 'status', header: 'Situation', render: (row) => row.installments.some((item) => item.status === 'en_retard') ? <Badge tone="warning">Retard</Badge> : <Badge tone="success">À jour</Badge> },
              { key: 'actions', header: '', align: 'right', render: (row) => <div className="flex items-center justify-end gap-3"><Button size="sm" variant="secondary" disabled={row.balance <= 0} onClick={() => { setSelected(row); setActionError(''); }}>Saisir paiement</Button><Link to={`/compta/echeanciers/${row.id}`} className="text-xs font-medium text-action hover:underline">Détail</Link></div> },
            ]} />
          </Card>
        </>
      </ModuleLPageState>

      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-brand/40 p-4">
          <Card className="w-full max-w-md" role="dialog" aria-modal="true" aria-labelledby="payment-title">
            <CardHeader title={<span id="payment-title">Enregistrer un paiement</span>} subtitle={`${selected.clientName ?? 'Client'} · ${selected.dossier ?? ''}`} />
            <CardBody>
              <form className="space-y-4" onSubmit={recordPayment}>
                <p className="text-sm text-ink-muted">Solde restant : <strong className="text-ink">{formatFcfa(selected.balance)}</strong>. Le serveur affectera le montant aux échéances les plus anciennes.</p>
                <label><span className="label">Montant reçu (FCFA)</span><input className="input" type="number" min="1" step="1" max={selected.balance} autoFocus required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
                {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}
                <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={saving} onClick={() => setSelected(undefined)}>Annuler</Button><Button type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le paiement'}</Button></div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
