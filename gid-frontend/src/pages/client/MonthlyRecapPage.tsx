import { Download } from 'lucide-react';
import { Button, Card, CardHeader, Kpi, PageHeader, Select, ValidationBadge } from '@/components/ui';
import { useCurrentClient } from '@/data/hooks';
import { escapeHtml, printDocument } from '@/lib/export';
import { date, fcfa } from '@/lib/format';

/** Écran 15 — Récapitulatif mensuel des paiements et du solde. Source : AZO client_12 + ALY 9c (doublons pays écartés). */
export default function MonthlyRecapPage() {
  const { client, operations } = useCurrentClient();
  const month = operations.filter((o) => o.capturedAt.startsWith('2026-11'));
  const validated = month.filter((o) => o.validation === 'valide').reduce((s, o) => s + o.amount, 0);
  const balance = client.purchases.reduce((s, p) => s + p.price - p.paidValidated, 0);
  return (
    <>
      <PageHeader title="Récapitulatif mensuel" subtitle="Envoyé automatiquement le 1er de chaque mois"
        actions={<><Select className="h-10 w-40" defaultValue="2026-11"><option value="2026-11">Novembre 2026</option><option value="2026-10">Octobre 2026</option></Select>
          <Button variant="secondary" icon={<Download size={16} />} onClick={() => printDocument(`Récapitulatif ${month.length ? 'novembre' : ''} 2026`,
            `<h1>GID — Récapitulatif mensuel</h1><div class="sub">${escapeHtml(client.fullName)} · ${escapeHtml(client.phone)} · Novembre 2026</div>
             <table>
               <tr><td>Versé ce mois (validé)</td><td class="num"><b>${fcfa(validated)}</b></td></tr>
               <tr><td>Nombre de versements</td><td class="num">${month.length}</td></tr>
               <tr><td>Rejeté</td><td class="num">${fcfa(month.filter((o) => o.validation === 'rejete').reduce((s, o) => s + o.amount, 0))}</td></tr>
               <tr><td>Solde restant au 30/11</td><td class="num"><b>${fcfa(balance)}</b></td></tr>
             </table>
             <h1 style="font-size:15px;margin-top:24px">Détail des versements</h1>
             <table>${month.map((o) => `<tr><td>${escapeHtml(date(o.capturedAt))} · Reçu ${escapeHtml(o.receiptNumber)}</td><td class="num">${fcfa(o.amount)}</td><td class="num">${o.validation === 'valide' ? 'Validé' : o.validation === 'rejete' ? 'Rejeté' : 'En attente'}</td></tr>`).join('') || '<tr><td>Aucun versement</td></tr>'}</table>
             <div class="foot">Document généré par GID — envoyé automatiquement le 1er de chaque mois</div>`)}>PDF</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Versé ce mois (validé)" value={fcfa(validated)} tone="success" />
        <Kpi label="Nombre de versements" value={month.length} />
        <Kpi label="Rejeté" value={fcfa(month.filter((o) => o.validation === 'rejete').reduce((s, o) => s + o.amount, 0))} tone="danger" />
        <Kpi label="Solde restant au 30/11" value={fcfa(balance)} tone="brand" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Détail des versements — novembre 2026" />
        <ul className="divide-y divide-line">
          {month.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div><p className="font-medium num">{fcfa(o.amount)}</p><p className="text-xs text-ink-subtle">Reçu {o.receiptNumber} · {date(o.capturedAt)}</p></div>
              <ValidationBadge status={o.validation} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
