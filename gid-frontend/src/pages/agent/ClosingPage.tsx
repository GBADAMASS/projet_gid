import { AlertTriangle, Lock } from 'lucide-react';
import { Button, Card, CardHeader, Field, Kpi, Notice, PageHeader, Select } from '@/components/ui';
import { clientById } from '@/data/store';
import { fcfa } from '@/lib/format';
import { useAgentData } from './_agent';
import { VISIT_REASONS } from './VisitsPage';

/** Écran 25 — Clôture de journée (section G). Source : Camara clôture mobile + ALY 7 (motif obligatoire). */
export default function ClosingPage() {
  const { today, visits, pendingSync } = useAgentData();
  const notVisited = visits.filter((v) => !v.done);
  return (
    <>
      <PageHeader title="Clôture de journée" subtitle="Mercredi 9 décembre 2026" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Visites effectuées" value={`${visits.filter((v) => v.done).length} / ${visits.length}`} />
        <Kpi label="Encaissements déclarés" value={fcfa(today.reduce((s, o) => s + o.amount, 0))} tone="brand" />
        <Kpi label="Dont espèces à remettre" value={fcfa(today.filter((o) => o.method === 'especes').reduce((s, o) => s + o.amount, 0))} />
        <Kpi label="Non synchronisées" value={pendingSync.length} tone={pendingSync.length ? 'warning' : 'success'} />
      </div>
      {pendingSync.length > 0 && <Notice tone="warning" icon={<AlertTriangle size={18} />} className="mt-5" title="Synchronisez avant de clôturer">{pendingSync.length} opération(s) sont encore sur l'appareil.</Notice>}
      <Card className="mt-5">
        <CardHeader title="Clients non visités" subtitle="Un motif est obligatoire. Votre superviseur sera notifié." />
        <div className="divide-y divide-line">
          {notVisited.map((v) => (
            <div key={v.id} className="grid items-center gap-3 px-5 py-4 sm:grid-cols-[1fr_280px]">
              <div><p className="font-medium">{clientById(v.clientId)?.fullName}</p><p className="text-xs text-ink-subtle">{clientById(v.clientId)?.district}</p></div>
              <Field label="Motif" required><Select defaultValue={v.reason ?? ''}><option value="" disabled>Choisir…</option>{VISIT_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
            </div>
          ))}
        </div>
      </Card>
      <Button size="lg" block className="mt-5" icon={<Lock size={16} />}>Clôturer ma journée</Button>
    </>
  );
}
