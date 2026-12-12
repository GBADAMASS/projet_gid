import { useCallback, useMemo, useState } from 'react';
import { ArrowDownUp, Download, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { moduleLApi } from '@/lib/api';
import { csvCell } from '@/lib/csv';
import { fcfa as formatFcfa } from '@/lib/format';
import type { AgingApiRecord } from '@/types/moduleL';

type CountryFilter = 'ALL' | 'TG' | 'NE' | 'ML';
type Bucket = 'all' | '1-30' | '31-60' | '61-90' | '90+';
type SortKey = 'clientName' | 'totalDue' | 'oldestDaysOverdue' | 'agencyName';

function exportCsv(rows: AgingApiRecord[]) {
  const lines = [
    ['Dossier', 'Client', 'Pays', 'Agence', 'Encours en retard', 'Plus ancien retard (jours)', '1-30 jours', '31-60 jours', '61-90 jours', '90+ jours'],
    ...rows.map((row) => [row.dossier, row.clientName, row.countryCode, row.agencyName ?? '', row.totalDue, row.oldestDaysOverdue, row.days1To30, row.days31To60, row.days61To90, row.daysOver90]),
  ];
  const content = lines.map((line) => line.map(csvCell).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'balance-agee.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export default function AgingPage() {
  const { scope } = useApp();
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<CountryFilter>('ALL');
  const [bucket, setBucket] = useState<Bucket>('all');
  const [sortKey, setSortKey] = useState<SortKey>('oldestDaysOverdue');
  const [descending, setDescending] = useState(true);
  const load = useCallback(
    () => moduleLApi.aging({ countryCode: scope === 'ALL' ? undefined : scope }).then((response) => response.data),
    [scope],
  );
  const { data = [], loading, error, retry } = useApiResource(load);

  const rows = useMemo(() => data
    .filter((row) => country === 'ALL' || row.countryCode === country)
    .filter((row) => !query || `${row.clientName} ${row.dossier} ${row.agentName ?? ''}`.toLowerCase().includes(query.toLowerCase()))
    .filter((row) => {
      if (bucket === 'all') return true;
      if (bucket === '1-30') return row.days1To30 > 0;
      if (bucket === '31-60') return row.days31To60 > 0;
      if (bucket === '61-90') return row.days61To90 > 0;
      return row.daysOver90 > 0;
    })
    .sort((a, b) => {
      const left = a[sortKey] ?? '';
      const right = b[sortKey] ?? '';
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'fr');
      return descending ? -comparison : comparison;
    }), [bucket, country, data, descending, query, sortKey]);

  const totals = rows.reduce((acc, row) => ({
    balance: acc.balance + row.totalDue,
    overdue30: acc.overdue30 + row.days1To30,
    overdue60: acc.overdue60 + row.days31To60,
    severe: acc.severe + row.days61To90 + row.daysOver90,
  }), { balance: 0, overdue30: 0, overdue60: 0, severe: 0 });

  const sortButton = (label: string, key: SortKey) => (
    <button className="inline-flex items-center gap-1.5 hover:text-action" onClick={() => {
      if (sortKey === key) setDescending(!descending);
      else { setSortKey(key); setDescending(false); }
    }}>
      {label}<ArrowDownUp size={12} aria-hidden="true" />
    </button>
  );

  return (
    <>
      <PageHeader
        title="Balance âgée des retards"
        subtitle="Montants et ancienneté fournis par le serveur comptable."
        breadcrumb={['Comptabilité', 'Crédit']}
        actions={<Button variant="secondary" icon={<Download size={15} />} onClick={() => exportCsv(rows)} disabled={loading || !!error}>Exporter CSV</Button>}
      />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Kpi label="Encours en retard" value={formatFcfa(totals.balance)} tone="danger" />
            <Kpi label="Retard de 1 à 30 jours" value={formatFcfa(totals.overdue30)} />
            <Kpi label="Retard de 31 à 60 jours" value={formatFcfa(totals.overdue60)} tone="warning" />
            <Kpi label="Plus de 60 jours" value={formatFcfa(totals.severe)} tone="danger" hint={`${rows.length} dossiers concernés`} />
          </div>

          <Card className="mt-6">
            <CardHeader
              title="Dossiers en retard"
              subtitle="Les tranches et soldes affichés sont calculés par l’API."
              action={<Badge tone="info">{rows.length} dossiers</Badge>}
            />
            <CardBody className="flex flex-wrap gap-3 border-b border-line">
              <label className="relative min-w-56 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Client, dossier ou agent" aria-label="Rechercher un dossier" />
              </label>
              {scope === 'ALL' && <select className="input w-auto min-w-40" value={country} onChange={(event) => setCountry(event.target.value as CountryFilter)} aria-label="Filtrer par pays">
                <option value="ALL">Tous les pays</option><option value="TG">Togo</option><option value="NE">Niger</option><option value="ML">Mali</option>
              </select>}
              <select className="input w-auto min-w-48" value={bucket} onChange={(event) => setBucket(event.target.value as Bucket)} aria-label="Filtrer par ancienneté">
                <option value="all">Toutes les anciennetés</option><option value="1-30">1 à 30 jours</option><option value="31-60">31 à 60 jours</option><option value="61-90">61 à 90 jours</option><option value="90+">Plus de 90 jours</option>
              </select>
            </CardBody>
            <DataTable rows={rows} rowKey={(row) => row.contractId} empty="Aucun retard ne correspond à ces filtres." columns={[
              { key: 'client', header: sortButton('Client / dossier', 'clientName'), render: (row) => <Link to={`/compta/echeanciers/${row.contractId}`} className="block hover:text-action"><p className="font-medium">{row.clientName}</p><p className="text-xs text-ink-subtle">{row.dossier} · {row.countryCode}</p></Link> },
              { key: 'agency', header: sortButton('Agence', 'agencyName'), render: (row) => <div><p>{row.agencyName ?? '—'}</p><p className="text-xs text-ink-subtle">Agent : {row.agentName ?? '—'}</p></div> },
              { key: 'oldest', header: sortButton('Retard le plus ancien', 'oldestDaysOverdue'), render: (row) => <Badge tone={row.oldestDaysOverdue > 60 ? 'danger' : 'warning'}>{row.oldestDaysOverdue} jours</Badge> },
              { key: '1-30', header: '1–30 jours', align: 'right', render: (row) => <span className="num">{formatFcfa(row.days1To30)}</span> },
              { key: '31-60', header: '31–60 jours', align: 'right', render: (row) => <span className="num">{formatFcfa(row.days31To60)}</span> },
              { key: '61-90', header: '61–90 jours', align: 'right', render: (row) => <span className="num">{formatFcfa(row.days61To90)}</span> },
              { key: '90+', header: '90+ jours', align: 'right', render: (row) => <span className={row.daysOver90 > 0 ? 'font-semibold text-danger num' : 'num'}>{formatFcfa(row.daysOver90)}</span> },
              { key: 'total', header: sortButton('Total dû', 'totalDue'), align: 'right', render: (row) => <span className="font-semibold num">{formatFcfa(row.totalDue)}</span> },
            ]} />
          </Card>
        </>
      </ModuleLPageState>
    </>
  );
}
