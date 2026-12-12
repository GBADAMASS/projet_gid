import { useCallback, useMemo, useState } from 'react';
import { ArrowDownUp, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, Notice, PageHeader, Segmented } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { date, fcfa } from '@/lib/format';
import type { CollectionStatus } from '@/types/moduleL';

type StatusFilter = 'tous' | CollectionStatus;
type CountryFilter = 'ALL' | 'TG' | 'NE' | 'ML';
type SortKey = 'clientName' | 'balance' | 'daysOverdue' | 'lastContactAt';
type RecoveryQueueRow = Awaited<ReturnType<typeof moduleLApi.collectionCases>>['data'][number] & { daysOverdue: number };

const statusLabels: Record<CollectionStatus, string> = {
  a_traiter: 'À traiter', promesse: 'Promesse', en_cours: 'En cours',
  contentieux: 'Contentieux', solde: 'Soldé',
};
const statusTones: Record<CollectionStatus, 'warning' | 'info' | 'neutral' | 'danger' | 'success'> = {
  a_traiter: 'warning', promesse: 'info', en_cours: 'neutral', contentieux: 'danger', solde: 'success',
};
const transitionOptions: Record<CollectionStatus, CollectionStatus[]> = {
  a_traiter: ['en_cours', 'contentieux'],
  promesse: ['a_traiter', 'en_cours', 'contentieux'],
  en_cours: ['a_traiter', 'contentieux'],
  contentieux: ['en_cours'],
  solde: [],
};

export default function RecoveryQueuePage() {
  const { scope } = useApp();
  const [status, setStatus] = useState<StatusFilter>('tous');
  const [country, setCountry] = useState<CountryFilter>('ALL');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('daysOverdue');
  const [descending, setDescending] = useState(true);
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState<string | number>('');
  const load = useCallback(async () => {
    const countryCode = scope === 'ALL' ? undefined : scope;
    const [cases, aging] = await Promise.all([
      moduleLApi.collectionCases({ countryCode }),
      moduleLApi.aging({ countryCode }),
    ]);
    const overdueByContract = new Map(aging.data.map((row) => [row.contractId, row.oldestDaysOverdue]));
    return cases.data.map((item) => ({
      ...item,
      daysOverdue: overdueByContract.get(String(item.installmentContractId)) ?? 0,
    }));
  }, [scope]);
  const { data = [], loading, error, retry, reload } = useApiResource(load);

  const counts = useMemo(() => data.reduce<Record<StatusFilter, number>>((acc, item) => {
    acc[item.status] += 1;
    acc.tous += 1;
    return acc;
  }, { tous: 0, a_traiter: 0, promesse: 0, en_cours: 0, contentieux: 0, solde: 0 }), [data]);

  const rows = useMemo(() => data
    .filter((item) => status === 'tous' || item.status === status)
    .filter((item) => country === 'ALL' || item.countryCode === country)
    .filter((item) => !query || `${item.clientName ?? ''} ${item.dossier ?? ''} ${item.agentName ?? ''} ${item.agencyName ?? ''}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const left = a[sortKey] ?? '';
      const right = b[sortKey] ?? '';
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'fr');
      return descending ? -comparison : comparison;
    }), [country, data, descending, query, sortKey, status]);

  const openCount = data.filter((item) => item.status !== 'solde').length;
  const outstanding = data.reduce((sum, item) => sum + item.balance, 0);
  const promiseCount = data.filter((item) => item.status === 'promesse').length;
  const collectionRate = data.length === 0 ? 0 : Math.round((data.filter((item) => item.status === 'solde').length / data.length) * 100);

  const changeStatus = async (item: RecoveryQueueRow, nextStatus: CollectionStatus) => {
    if (!transitionOptions[item.status].includes(nextStatus)) return;
    setSavingId(item.id);
    setActionError('');
    try {
      await moduleLApi.transitionCollectionCase(item.id, { status: nextStatus });
      await reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Le statut n’a pas pu être mis à jour.');
    } finally {
      setSavingId('');
    }
  };

  const sortButton = (label: string, key: SortKey) => (
    <button className="inline-flex items-center gap-1.5 hover:text-action" onClick={() => {
      if (sortKey === key) setDescending(!descending);
      else { setSortKey(key); setDescending(false); }
    }}>{label}<ArrowDownUp size={12} aria-hidden="true" /></button>
  );

  return (
    <>
      <PageHeader
        title="File de recouvrement"
        subtitle="Dossiers, statuts et soldes renvoyés par l’API de recouvrement."
        breadcrumb={['Comptabilité', 'Recouvrement']}
      />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Kpi label="Dossiers ouverts" value={openCount} hint={`${data.length} dossiers au total`} />
            <Kpi label="Encours à recouvrer" value={fcfa(outstanding)} tone="warning" />
            <Kpi label="Promesses en cours" value={promiseCount} tone="brand" />
            <Kpi label="Dossiers soldés" value={`${collectionRate} %`} tone="success" hint={`${counts.solde} dossiers clôturés`} />
          </div>

          <Card className="mt-6">
            <CardHeader title="Suivi des dossiers" subtitle="Les retards proviennent de l’API de balance âgée." />
            {actionError && <Notice tone="danger" className="mx-5 mt-4">{actionError}</Notice>}
            <CardBody className="space-y-4 border-b border-line">
              <Segmented
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'tous', label: 'Tous', count: counts.tous },
                  { value: 'a_traiter', label: 'À traiter', count: counts.a_traiter },
                  { value: 'promesse', label: 'Promesse', count: counts.promesse },
                  { value: 'en_cours', label: 'En cours', count: counts.en_cours },
                  { value: 'contentieux', label: 'Contentieux', count: counts.contentieux },
                  { value: 'solde', label: 'Soldé', count: counts.solde },
                ]}
              />
              <div className="flex flex-wrap gap-3">
                <label className="relative min-w-56 flex-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                  <input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Client, dossier, agence ou agent" aria-label="Rechercher un dossier" />
                </label>
                {scope === 'ALL' && <select className="input w-auto min-w-40" value={country} onChange={(event) => setCountry(event.target.value as CountryFilter)} aria-label="Filtrer par pays">
                  <option value="ALL">Tous les pays</option><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option>
                </select>}
              </div>
            </CardBody>
            <DataTable rows={rows} rowKey={(row) => String(row.id)} empty="Aucun dossier dans cette file avec ces critères." columns={[
              { key: 'client', header: sortButton('Client / dossier', 'clientName'), render: (row) => <Link className="block hover:text-action" to={`/compta/recouvrement/${row.id}`}><span className="font-medium">{row.clientName ?? '—'}</span><span className="mt-0.5 block text-xs text-ink-subtle">{row.dossier ?? '—'} · {row.countryCode}</span></Link> },
              { key: 'agency', header: 'Agence / agent', render: (row) => <div><p>{row.agencyName ?? '—'}</p><p className="text-xs text-ink-subtle">{row.agentName ?? '—'}</p></div> },
              { key: 'amount', header: sortButton('Montant dû', 'balance'), align: 'right', render: (row) => <span className="font-semibold num">{fcfa(row.balance)}</span> },
              { key: 'delay', header: sortButton('Retard', 'daysOverdue'), render: (row) => row.daysOverdue ? <Badge tone={row.daysOverdue > 90 ? 'danger' : 'warning'}>{row.daysOverdue} j</Badge> : <span className="text-ink-subtle">—</span> },
              { key: 'contact', header: sortButton('Dernier contact', 'lastContactAt'), render: (row) => row.lastContactAt ? date(row.lastContactAt) : '—' },
              { key: 'status', header: 'Statut', render: (row) => <Badge tone={statusTones[row.status]}>{statusLabels[row.status]}</Badge> },
              { key: 'action', header: 'Mettre à jour', render: (row) => {
                const allowed = transitionOptions[row.status];
                return allowed.length > 0 ? (
                  <select
                    className="h-9 max-w-36 rounded-lg border border-line-strong bg-white px-2 text-xs"
                    value=""
                    disabled={savingId === row.id}
                    aria-label={`Changer le statut de ${row.clientName ?? row.id}`}
                    onChange={(event) => void changeStatus(row, event.target.value as CollectionStatus)}
                  >
                    <option value="" disabled>{savingId === row.id ? 'En cours…' : 'Choisir…'}</option>
                    {allowed.map((next) => <option key={next} value={next}>{statusLabels[next]}</option>)}
                  </select>
                ) : <span className="text-xs text-ink-subtle">Clôturé</span>;
              } },
            ]} />
          </Card>
        </>
      </ModuleLPageState>
    </>
  );
}
