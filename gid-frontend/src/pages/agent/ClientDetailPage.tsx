import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, MapPin, Phone, PlusCircle } from 'lucide-react';
import { Avatar, Badge, Button, Card, CardHeader, Progress, Stat, SyncBadge, ValidationBadge } from '@/components/ui';
import { CLIENTS, OPERATIONS, productById } from '@/data/store';
import { progress, remaining } from '@/data/selectors';
import { date, fcfa } from '@/lib/format';
import { VISIT_BADGE } from './ClientsPage';

/** Écran 19 — Dossier client côté agent (plusieurs achats, historique). Source : Camara fiche_client, version terrain. */
export default function ClientDetailPage() {
  const { id = '' } = useParams();
  const c = CLIENTS.find((x) => x.id === id) ?? CLIENTS[0];
  const ops = OPERATIONS.filter((o) => o.clientId === c.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  return (
    <>
      <Link to="/agent/clients" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />Mes clients</Link>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Avatar name={c.fullName} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-lg font-semibold">{c.fullName}</h1><Badge tone={VISIT_BADGE[c.visitStatus].tone}>{VISIT_BADGE[c.visitStatus].label}</Badge></div>
          <p className="text-xs text-ink-subtle">Dossier {c.dossier} · {c.accountLinked ? 'Application installée' : "N'a pas encore l'application"}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
            <a href={`tel:${c.phone}`} className="flex items-center gap-1.5 num"><Phone size={14} />{c.phone}</a>
            <span className="flex items-center gap-1.5"><MapPin size={14} />{c.district}</span>
          </div>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Link to={`/agent/vente/article?client=${c.id}`} className="flex-1 sm:flex-none"><Button variant="secondary" block icon={<PlusCircle size={16} />}>Nouvel achat</Button></Link>
          <Link to={`/agent/paiement?client=${c.id}`} className="flex-1 sm:flex-none"><Button block icon={<Banknote size={16} />}>Encaisser</Button></Link>
        </div>
      </Card>

      <h2 className="mb-3 mt-6 text-sm font-semibold">Achats en cours ({c.purchases.length})</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {c.purchases.map((pu) => (
          <Card key={pu.id} className="p-4">
            <div className="flex justify-between"><p className="font-semibold">{productById(pu.productId).name}</p><span className="text-sm font-semibold text-action">{progress(pu)} %</span></div>
            <Progress value={progress(pu)} className="mt-2" />
            <div className="mt-3 grid grid-cols-3 gap-2"><Stat label="Prix" value={fcfa(pu.price)} /><Stat label="Validé" value={fcfa(pu.paidValidated)} /><Stat label="Reste" value={fcfa(remaining(pu))} /></div>
            {pu.pending > 0 && <p className="mt-2 text-xs text-warning">{fcfa(pu.pending)} en attente de validation</p>}
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title="Opérations" />
        <ul className="divide-y divide-line">
          {ops.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
              <div className="min-w-0 flex-1"><p className="text-sm font-medium num">{fcfa(o.amount)}</p><p className="text-xs text-ink-subtle">Reçu {o.receiptNumber} · {date(o.capturedAt)}</p></div>
              <SyncBadge status={o.sync} /><ValidationBadge status={o.validation} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
