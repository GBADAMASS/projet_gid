import { useState } from 'react';
import { CalendarDays, CalendarRange, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, PageHeader, Select } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { CASH_SUMMARY, COUNTRIES, MONTHLY_REVENUE } from '@/data/store';
import { downloadCsv, escapeHtml, printDocument } from '@/lib/export';
import { fcfa } from '@/lib/format';

type Generated = { id: string; name: string; scope: string; at: string; by: string };

const KINDS = [
  { key: 'mensuel', icon: CalendarDays, t: 'Rapport mensuel', d: 'Recettes, déclaré / validé, clients, agents.', months: ['Novembre 2026', 'Octobre 2026', 'Septembre 2026'] },
  { key: 'trimestriel', icon: CalendarRange, t: 'Rapport trimestriel', d: 'Évolution, performances agences, produits.', months: ['T4 2026', 'T3 2026', 'T2 2026'] },
  { key: 'annuel', icon: FileText, t: 'Rapport annuel', d: 'Synthèse consolidée de la période.', months: ['Année 2026', 'Année 2025'] },
];

/** Données réelles du rapport : recettes par pays + évolution mensuelle consolidée. */
function reportRows(scope: string) {
  const countries = COUNTRIES.filter((c) => scope === 'ALL' || c.code === scope);
  const rows = countries.map((c) => ({ name: c.name, ...CASH_SUMMARY[c.code] }));
  const tot = rows.reduce((a, r) => ({ declared: a.declared + r.declared, received: a.received + r.received, validated: a.validated + r.validated }), { declared: 0, received: 0, validated: 0 });
  return { rows, tot, hasAll: scope === 'ALL' };
}

function reportCsv(kind: string, period: string, scope: string) {
  const { rows, tot, hasAll } = reportRows(scope);
  const data: (string | number)[][] = [
    ...rows.map((r) => [r.name, r.declared, r.received, r.validated]),
    ...(hasAll ? [['Total consolidé', tot.declared, tot.received, tot.validated] as (string | number)[]] : []),
  ];
  downloadCsv(`rapport-${kind}-${period}-${scope}.csv`, ['Pays', 'Déclaré', 'Reçu', 'Validé'], data);
}

function reportPdf(kind: string, period: string, scope: string, by: string) {
  const { rows, tot, hasAll } = reportRows(scope);
  const scopeName = scope === 'ALL' ? 'Consolidé Togo · Niger · Mali' : COUNTRIES.find((c) => c.code === scope)?.name ?? scope;
  const monthly = MONTHLY_REVENUE.map((m) => `<tr><td>${escapeHtml(m.month)}</td>${COUNTRIES.map((c) => `<td class="num">${fcfa((m as Record<string, unknown>)[c.code] as number)}</td>`).join('')}</tr>`).join('');
  printDocument(`Rapport ${kind} — ${period}`, `
    <h1>GID — Rapport ${KINDS.find((k) => k.key === kind)?.t.toLowerCase()}</h1>
    <div class="sub">${escapeHtml(period)} · ${escapeHtml(scopeName)} · Généré par ${escapeHtml(by)}</div>
    <table><tr><td>Pays</td><td class="num">Déclaré</td><td class="num">Reçu</td><td class="num">Validé</td></tr>
    ${rows.map((r) => `<tr><td>${escapeHtml(r.name)}</td><td class="num">${fcfa(r.declared)}</td><td class="num">${fcfa(r.received)}</td><td class="num">${fcfa(r.validated)}</td></tr>`).join('')}
    ${hasAll ? `<tr><td><b>Total consolidé</b></td><td class="num"><b>${fcfa(tot.declared)}</b></td><td class="num"><b>${fcfa(tot.received)}</b></td><td class="num"><b>${fcfa(tot.validated)}</b></td></tr>` : ''}</table>
    <h1 style="font-size:15px;margin-top:24px">Recettes validées mensuelles (consolidé)</h1>
    <table><tr><td>Mois</td>${COUNTRIES.map((c) => `<td class="num">${c.name}</td>`).join('')}</tr>${monthly}</table>
    <div class="foot">Document généré par GID — ${new Date().toLocaleDateString('fr-FR')}</div>`);
}

/** Écran 40 — Rapports mensuels, trimestriels, annuels + export (sections H, I). Fusionne AZO tableaudebord_05 + compta_05. */
export default function ReportsPage() {
  const { scope, user } = useApp();
  const [history, setHistory] = useState<Generated[]>([
    { id: 'r1', name: 'Rapport mensuel — novembre 2026', scope: 'Consolidé', at: '01/12/2026 08:00', by: 'Automatique' },
    { id: 'r2', name: 'Rapport trimestriel — T3 2026', scope: 'Togo', at: '02/10/2026 09:12', by: 'Komlan Agbo' },
    { id: 'r3', name: 'Rapport mensuel — octobre 2026', scope: 'Consolidé', at: '01/11/2026 08:00', by: 'Automatique' },
  ]);
  const [periods, setPeriods] = useState<Record<string, string>>({ mensuel: 'Novembre 2026', trimestriel: 'T4 2026', annuel: 'Année 2026' });
  const scopeName = scope === 'ALL' ? 'Consolidé' : COUNTRIES.find((c) => c.code === scope)?.name ?? scope;

  const track = (kind: string, period: string) => setHistory((h) => [{
    id: `g${Date.now()}`, name: `Rapport ${KINDS.find((k) => k.key === kind)?.t.toLowerCase()} — ${period}`,
    scope: scopeName, at: new Date().toLocaleString('fr-FR'), by: user.fullName,
  }, ...h]);

  return (
    <>
      <PageHeader title="Rapports" subtitle="Seuls les rapports autorisés pour votre profil sont exportables" />
      <div className="grid gap-4 md:grid-cols-3">
        {KINDS.map(({ key, icon: I, t, d, months }) => (
          <Card key={key}><CardBody>
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-action-soft text-action"><I size={18} /></span>
            <p className="mt-3 font-semibold">{t}</p><p className="text-sm text-ink-muted">{d}</p>
            <Select className="mt-4 h-9" value={periods[key]} onChange={(e) => setPeriods((p) => ({ ...p, [key]: e.target.value }))}>
              {months.map((m) => <option key={m}>{m}</option>)}
            </Select>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" icon={<FileText size={14} />} onClick={() => { reportPdf(key, periods[key], scope, user.fullName); track(key, periods[key]); }}>PDF</Button>
              <Button size="sm" variant="secondary" icon={<FileSpreadsheet size={14} />} onClick={() => { reportCsv(key, periods[key], scope); track(key, periods[key]); }}>Excel</Button>
            </div>
          </CardBody></Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader title="Rapports générés" />
        <DataTable rows={history} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Rapport', render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 's', header: 'Périmètre', render: (r) => <Badge>{r.scope}</Badge> },
          { key: 'a', header: 'Généré le', render: (r) => <span className="num">{r.at}</span> },
          { key: 'b', header: 'Par', render: (r) => r.by },
          { key: 'x', header: '', align: 'right', render: () => <Button size="sm" variant="ghost" icon={<Download size={14} />}>Retélécharger</Button> },
        ]} />
      </Card>
    </>
  );
}
