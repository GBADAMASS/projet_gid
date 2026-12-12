import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Share2 } from 'lucide-react';
import { Button, Card, Notice, ValidationBadge } from '@/components/ui';
import { CLIENTS, OPERATIONS, productById } from '@/data/store';
import { agencyById, agentById, remaining } from '@/data/selectors';
import { escapeHtml, printDocument, shareText } from '@/lib/export';
import { dateTime, fcfa } from '@/lib/format';

/** Écran 13 — Détail d'un reçu. Source : Onboarding client_05. */
export default function ReceiptPage() {
  const { id = '' } = useParams();
  const o = OPERATIONS.find((x) => x.id === id) ?? OPERATIONS[0];
  const client = CLIENTS.find((c) => c.id === o.clientId)!;
  const pu = client.purchases.find((p) => p.id === o.purchaseId)!;
  const rows: [string, string][] = [
    ['N° de reçu physique', o.receiptNumber],
    ['Article', productById(pu.productId).name],
    ['Mode', o.method === 'especes' ? 'Espèces' : 'Mobile Money'],
    ['Encaissé le', dateTime(o.capturedAt)],
    ['Agent', agentById(o.agentId)?.fullName ?? ''],
    ['Agence', agencyById(o.agencyId)?.name ?? ''],
    ...(o.validatedAt ? [['Décision comptable', dateTime(o.validatedAt)] as [string, string]] : []),
  ];
  return (
    <div className="mx-auto max-w-lg">
      <Link to="/client/historique" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Historique</Link>
      <Card className="overflow-hidden">
        <div className="border-b border-dashed border-line-strong bg-surface px-6 py-6 text-center">
          <ValidationBadge status={o.validation} />
          <p className="mt-3 text-xs text-ink-subtle">Montant du versement</p>
          <p className="mt-1 text-3xl font-semibold num">{fcfa(o.amount)}</p>
        </div>
        <dl className="divide-y divide-line px-6">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3 text-sm"><dt className="text-ink-subtle">{k}</dt><dd className="text-right font-medium num">{v}</dd></div>)}
        </dl>
        <div className="mx-6 mb-6 flex items-center justify-between rounded-lg bg-action-soft px-4 py-3 text-sm">
          <span className="text-ink-muted">Solde restant</span><span className="font-semibold text-action num">{fcfa(remaining(pu))}</span>
        </div>
      </Card>
      {o.validation === 'rejete' && <Notice tone="danger" className="mt-4" title="Versement rejeté">{o.rejectReason}. Rapprochez-vous de votre agent.</Notice>}
      {o.validation === 'en_attente' && <Notice tone="warning" className="mt-4">Ce montant sera ajouté à votre portefeuille après validation comptable.</Notice>}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="secondary" icon={<Share2 size={16} />} onClick={() => shareText(`Reçu ${o.receiptNumber} — GID\n${fcfa(o.amount)} · ${productById(pu.productId).name}\n${o.validation === 'valide' ? 'Validé' : o.validation === 'rejete' ? 'Rejeté' : 'En attente de validation'}\nSolde restant : ${fcfa(remaining(pu))}`)}>Partager</Button>
        <Button icon={<Download size={16} />} disabled={o.validation !== 'valide'} onClick={() => printDocument(`Reçu ${o.receiptNumber}`,
          `<h1>GID — Reçu de versement</h1><div class="sub">N° ${escapeHtml(o.receiptNumber)} · ${escapeHtml(dateTime(o.capturedAt))}</div>
           <div class="amount">${fcfa(o.amount)}</div>
           <table>${rows.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td class="num">${escapeHtml(v)}</td></tr>`).join('')}
           <tr><td>Solde restant</td><td class="num"><b>${fcfa(remaining(pu))}</b></td></tr></table>
           <div class="foot">Document généré par GID — vente à crédit Togo · Niger · Mali</div>`)}>Reçu PDF</Button>
      </div>
    </div>
  );
}
