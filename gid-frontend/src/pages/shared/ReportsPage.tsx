import { CalendarDays, CalendarRange, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, DataTable, PageHeader, Select } from '@/components/ui';

const HISTORY = [
  { id: 'r1', name: 'Rapport mensuel — novembre 2026', scope: 'Consolidé', at: '01/12/2026 08:00', by: 'Automatique' },
  { id: 'r2', name: 'Rapport trimestriel — T3 2026', scope: 'Togo', at: '02/10/2026 09:12', by: 'Komlan Agbo' },
  { id: 'r3', name: 'Rapport mensuel — octobre 2026', scope: 'Consolidé', at: '01/11/2026 08:00', by: 'Automatique' },
];

/** Écran 40 — Rapports mensuels, trimestriels, annuels + export (sections H, I). Fusionne AZO tableaudebord_05 + compta_05. */
export default function ReportsPage() {
  const kinds = [
    { icon: CalendarDays, t: 'Rapport mensuel', d: 'Recettes, déclaré / validé, clients, agents.' },
    { icon: CalendarRange, t: 'Rapport trimestriel', d: 'Évolution, performances agences, produits.' },
    { icon: FileText, t: 'Rapport annuel', d: 'Synthèse consolidée de l\'exercice.' },
  ];
  return (
    <>
      <PageHeader title="Rapports" subtitle="Seuls les rapports autorisés pour votre profil sont exportables" />
      <div className="grid gap-4 md:grid-cols-3">
        {kinds.map(({ icon: I, t, d }) => (
          <Card key={t}><CardBody>
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-action-soft text-action"><I size={18} /></span>
            <p className="mt-3 font-semibold">{t}</p><p className="text-sm text-ink-muted">{d}</p>
            <Select className="mt-4 h-9"><option>Décembre 2026</option><option>Novembre 2026</option></Select>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant="secondary" icon={<FileText size={14} />}>PDF</Button>
              <Button size="sm" variant="secondary" icon={<FileSpreadsheet size={14} />}>Excel</Button>
            </div>
          </CardBody></Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader title="Rapports générés" />
        <DataTable rows={HISTORY} rowKey={(r) => r.id} columns={[
          { key: 'n', header: 'Rapport', render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 's', header: 'Périmètre', render: (r) => r.scope },
          { key: 'a', header: 'Généré le', render: (r) => <span className="num">{r.at}</span> },
          { key: 'b', header: 'Par', render: (r) => r.by },
          { key: 'x', header: '', align: 'right', render: () => <Button size="sm" variant="ghost" icon={<Download size={14} />}>Télécharger</Button> },
        ]} />
      </Card>
    </>
  );
}
