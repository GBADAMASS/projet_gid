import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownUp, Check, Search } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, Notice, PageHeader } from '@/components/ui';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { date, fcfa, today } from '@/lib/format';
import type { CountryCode } from '@/types/domain';
import type { CommissionRecord } from '@/types/moduleL';

type CountryFilter = 'ALL' | CountryCode;
type SortKey = 'agentName' | 'eligibleSales' | 'commissionRate' | 'commissionAmount';

function monthStart() {
  return `${today().slice(0, 7)}-01`;
}

function monthEnd() {
  const [year, month] = today().split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

const statusLabels = { brouillon: 'Brouillon', valide: 'Validée', paye: 'Payée' } as const;
const statusTones = { brouillon: 'neutral', valide: 'info', paye: 'success' } as const;

export default function CommissionsPage() {
  const { scope, user } = useApp();
  const [country, setCountry] = useState<CountryFilter>('ALL');
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('tous');
  const [sortKey, setSortKey] = useState<SortKey>('commissionAmount');
  const [descending, setDescending] = useState(true);
  const [calculateOpen, setCalculateOpen] = useState(false);
  const [periodStart, setPeriodStart] = useState(monthStart());
  const [periodEnd, setPeriodEnd] = useState(monthEnd());
  const [commissionRate, setCommissionRate] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState<string | number>('');
  const load = useCallback(
    () => moduleLApi.commissions({ countryCode: scope === 'ALL' ? undefined : scope }).then((response) => response.data),
    [scope],
  );
  const { data = [], loading, error, retry, reload } = useApiResource(load);

  const periods = Array.from(new Set(data.map((entry) => `${entry.periodStart}..${entry.periodEnd}`))).sort().reverse();
  const rows = useMemo(() => data
    .filter((entry) => country === 'ALL' || entry.countryCode === country)
    .filter((entry) => period === 'tous' || `${entry.periodStart}..${entry.periodEnd}` === period)
    .filter((entry) => !query || (entry.agentName ?? '').toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const left = a[sortKey] ?? '';
      const right = b[sortKey] ?? '';
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'fr');
      return descending ? -comparison : comparison;
    }), [country, data, descending, period, query, sortKey]);

  const totalSales = rows.reduce((sum, row) => sum + row.eligibleSales, 0);
  const totalCommission = rows.reduce((sum, row) => sum + row.commissionAmount, 0);
  const unpaid = rows.filter((row) => row.status !== 'paye').reduce((sum, row) => sum + row.commissionAmount, 0);

  const sortButton = (label: string, key: SortKey) => (
    <button className="inline-flex items-center gap-1.5 hover:text-action" onClick={() => {
      if (sortKey === key) setDescending(!descending);
      else { setSortKey(key); setDescending(false); }
    }}>{label}<ArrowDownUp size={12} aria-hidden="true" /></button>
  );

  const calculate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rate = Number(commissionRate);
    if (!periodStart || !periodEnd || periodEnd < periodStart || !Number.isFinite(rate) || rate < 0 || rate > 999.99) {
      setActionError('Vérifiez la période et saisissez un taux valide.');
      return;
    }

    setSavingId('calculate');
    setActionError('');
    try {
      await moduleLApi.calculateCommissions({
        periodStart,
        periodEnd,
        countryCode: scope === 'ALL' && country !== 'ALL' ? country : scope === 'ALL' ? undefined : scope,
        commissionRate: rate,
      });
      await reload();
      setCalculateOpen(false);
      setCommissionRate('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Le calcul des commissions a échoué.');
    } finally {
      setSavingId('');
    }
  };

  const transition = async (row: CommissionRecord, action: 'validate' | 'pay') => {
    setSavingId(row.id);
    setActionError('');
    try {
      if (action === 'validate') await moduleLApi.validateCommission(row.id);
      else await moduleLApi.payCommission(row.id);
      await reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'La commission n’a pas pu être mise à jour.');
    } finally {
      setSavingId('');
    }
  };

  const canCalculate = user.role === 'admin' || user.role === 'direction';
  const canValidate = ['comptable', 'direction', 'admin'].includes(user.role);

  return (
    <>
      <PageHeader
        title="Commissions des commerciaux"
        subtitle="Montants et statuts calculés et conservés par l’API comptable."
        breadcrumb={['Comptabilité', 'Rémunérations']}
        actions={canCalculate ? <Button onClick={() => { setActionError(''); setCalculateOpen(true); }}>Calculer les commissions</Button> : undefined}
      />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Kpi label="Ventes éligibles" value={fcfa(totalSales)} />
            <Kpi label="Commissions calculées" value={fcfa(totalCommission)} tone="brand" />
            <Kpi label="À verser" value={fcfa(unpaid)} tone={unpaid ? 'warning' : 'success'} />
            <Kpi label="Commerciaux" value={rows.length} hint="Dans la sélection" />
          </div>
          <Card className="mt-6">
            <CardHeader title="Détail des commissions" subtitle="Conversions, encaissements éligibles et commissions proviennent du serveur." />
            {actionError && <Notice tone="danger" className="mx-5 mt-4">{actionError}</Notice>}
            <CardBody className="flex flex-wrap gap-3 border-b border-line">
              <label className="relative min-w-56 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un commercial" aria-label="Rechercher une commission" />
              </label>
              {scope === 'ALL' && <select className="input w-auto min-w-40" value={country} onChange={(event) => setCountry(event.target.value as CountryFilter)} aria-label="Filtrer par pays">
                <option value="ALL">Tous les pays</option><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option>
              </select>}
              <select className="input w-auto min-w-52" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Filtrer par période">
                <option value="tous">Toutes les périodes</option>{periods.map((value) => <option key={value} value={value}>{value.slice(0, 10)} — {value.slice(12)}</option>)}
              </select>
            </CardBody>
            <DataTable rows={rows} rowKey={(row) => String(row.id)} empty="Aucune commission enregistrée pour cette sélection." columns={[
              { key: 'agent', header: sortButton('Commercial', 'agentName'), render: (row) => <div><p className="font-medium">{row.agentName ?? '—'}</p><p className="text-xs text-ink-subtle">{row.countryCode}</p></div> },
              { key: 'period', header: 'Période', render: (row) => `${date(row.periodStart)} — ${date(row.periodEnd)}` },
              { key: 'conversions', header: 'Conversions', align: 'right', render: (row) => <span className="num">{fcfa(row.conversionAmount)}</span> },
              { key: 'collections', header: 'Encaissements', align: 'right', render: (row) => <span className="num">{fcfa(row.collectionAmount)}</span> },
              { key: 'sales', header: sortButton('Base éligible', 'eligibleSales'), align: 'right', render: (row) => <span className="num">{fcfa(row.eligibleSales)}</span> },
              { key: 'rate', header: sortButton('Taux', 'commissionRate'), align: 'right', render: (row) => <span className="num">{row.commissionRate.toLocaleString('fr-FR')} %</span> },
              { key: 'commission', header: sortButton('Commission', 'commissionAmount'), align: 'right', render: (row) => <span className="font-semibold num">{fcfa(row.commissionAmount)}</span> },
              { key: 'status', header: 'Statut', render: (row) => <Badge tone={statusTones[row.status]}>{statusLabels[row.status]}</Badge> },
              { key: 'action', header: '', align: 'right', render: (row) => {
                if (savingId === row.id) return <span className="text-xs text-ink-subtle">En cours…</span>;
                if (row.status === 'brouillon' && canValidate) return <Button size="sm" variant="secondary" icon={<Check size={14} />} onClick={() => void transition(row, 'validate')}>Valider</Button>;
                if (row.status === 'valide' && user.role === 'comptable') return <Button size="sm" variant="secondary" icon={<Check size={14} />} onClick={() => void transition(row, 'pay')}>Marquer payée</Button>;
                return row.status === 'paye' && row.paidAt ? <span className="text-xs text-success">Payée le {date(row.paidAt)}</span> : null;
              } },
            ]} />
            <CardBody className="border-t border-line py-3">
              <p className="text-xs text-ink-subtle">Montants API en FCFA, sans décimales · Le calcul applique le taux choisi aux conversions et encaissements validés.</p>
            </CardBody>
          </Card>
        </>
      </ModuleLPageState>

      {calculateOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-brand/40 p-4">
          <Card className="w-full max-w-lg" role="dialog" aria-modal="true" aria-labelledby="calculate-commission-title">
            <CardHeader title={<span id="calculate-commission-title">Calculer les commissions</span>} subtitle="Le serveur agrège les conversions et encaissements validés pour la période." />
            <CardBody>
              <form className="space-y-4" onSubmit={calculate}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label><span className="label">Début de période</span><input className="input" type="date" required value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></label>
                  <label><span className="label">Fin de période</span><input className="input" type="date" min={periodStart} required value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></label>
                </div>
                <label><span className="label">Taux de commission (%)</span><input className="input" type="number" min="0" max="999.99" step="0.01" required value={commissionRate} onChange={(event) => setCommissionRate(event.target.value)} /></label>
                {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}
                <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={savingId === 'calculate'} onClick={() => setCalculateOpen(false)}>Annuler</Button><Button type="submit" disabled={savingId === 'calculate'}>{savingId === 'calculate' ? 'Calcul…' : 'Calculer via l’API'}</Button></div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
