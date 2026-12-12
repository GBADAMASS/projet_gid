import { useState } from 'react';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, Select, Textarea } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { date } from '@/lib/format';
import { HEAT_META, prospects, STAGE_META } from './fieldData';

const history = [
  { at: '2026-12-11T09:38', action: 'Prospect créé par Afi Mensah', detail: 'Source : porte-à-porte · consentement enregistré' },
  { at: '2026-12-11T10:05', action: 'Check-in GPS', detail: 'Précision 12 m · écart acceptable' },
  { at: '2026-12-10T16:20', action: 'Étape modifiée', detail: 'Contacté → Intéressé' },
  { at: '2026-12-09T14:10', action: 'Relance planifiée', detail: 'Envoyer une proposition d’échéancier' },
];

/** Écran 60 — Fiche prospect côté superviseur. */
export default function ProspectDetailPage() {
  const { scope } = useApp();
  const [prospectId, setProspectId] = useState(prospects(scope)[0]?.id ?? '');
  const prospect = prospects(scope).find((p) => p.id === prospectId) ?? prospects(scope)[0];
  const [reason, setReason] = useState('');
  if (!prospect) return <PageHeader title="Fiche prospect" subtitle="Aucun prospect disponible pour ce périmètre." />;

  return (
    <>
      <PageHeader title={`Fiche prospect — ${prospect.name}`} subtitle={`${prospect.district}, ${prospect.city} · ${prospect.phone}`} actions={<Select className="h-10 w-72" value={prospect.id} onChange={(e) => setProspectId(e.target.value)}>{prospects(scope).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.district}</option>)}</Select>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5"><Card><CardHeader title="Informations du prospect" subtitle="Identité, besoin et consentement" action={<Badge tone={STAGE_META[prospect.stage].tone}>{STAGE_META[prospect.stage].label}</Badge>} /><CardBody className="grid gap-4 sm:grid-cols-2">{[['Téléphone', prospect.phone], ['Commercial', `${prospect.agent} · ${prospect.agency}`], ['Source', prospect.source], ['Zone', prospect.zone], ['Article d’intérêt', prospect.product], ['Montant estimé', `${new Intl.NumberFormat('fr-FR').format(prospect.estimatedAmount)} FCFA`], ['Position', 'Lomé · précision 8 m'], ['Consentement', `Enregistré le ${date('2026-12-11')}`]].map(([k,v]) => <div key={k}><p className="text-xs text-ink-subtle">{k}</p><p className="mt-1 text-sm font-medium">{v}</p></div>)}</CardBody></Card>
          <Card><CardHeader title="Historique et journal" subtitle="Modifications et actions terrain" /><CardBody className="space-y-4">{history.map((h,i) => <div key={i} className="flex gap-3 border-b border-line pb-4 last:border-0"><span className="mt-1 h-2 w-2 rounded-full bg-action" /><div><p className="text-sm font-medium">{h.action}</p><p className="text-xs text-ink-muted">{h.detail}</p><p className="mt-1 text-[11px] text-ink-subtle num">{h.at.replace('T',' · ')}</p></div></div>)}</CardBody></Card>
        </div>
        <div className="space-y-5"><Card><CardHeader title="Score et conversion" subtitle="Évaluation commerciale" /><CardBody className="space-y-4"><div className="flex justify-between"><span className="text-sm text-ink-muted">Niveau de chaleur</span><Badge tone={HEAT_META[prospect.heat].tone}>{HEAT_META[prospect.heat].label}</Badge></div><div className="flex justify-between"><span className="text-sm text-ink-muted">Jours sans action</span><strong className="num">{prospect.daysWithoutAction}</strong></div><div className="flex justify-between"><span className="text-sm text-ink-muted">Prochaine action</span><strong className="text-right text-sm">{prospect.action}</strong></div></CardBody></Card>
          <Card><CardHeader title="Réaffecter le prospect" subtitle="Transfert vers un autre commercial" /><CardBody className="space-y-3"><Select className="w-full"><option>Afi Mensah · Agence Bè</option><option>Moussa Keïta · Agence Hamdallaye</option><option>Fatou Ibrahim · Agence Plateau</option></Select><Textarea placeholder="Motif obligatoire de la réaffectation" value={reason} onChange={(e) => setReason(e.target.value)} /><Button disabled={!reason.trim()}>Réaffecter avec motif</Button><p className="text-xs text-ink-subtle">La réaffectation et son motif seront inscrits dans le journal d’audit.</p></CardBody></Card>
        </div>
      </div>
    </>
  );
}
