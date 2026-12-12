import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Field, PageHeader, Progress, Select, Stat, SyncBadge, ValidationBadge } from '@/components/ui';
import { CLIENTS, OPERATIONS, countryOf, productById } from '@/data/store';
import { useApp } from '@/context/AppContext';
import { agencyById, agentsIn, progress, remaining } from '@/data/selectors';
import { date, dateTime, fcfa } from '@/lib/format';

/** Écran 43 — Fiche dossier client (back-office) : achats multiples, reçus, réaffectation. Source : Camara fiche_client_kofi_mensah. */
export default function ClientFilePage() {
  const { id = '' } = useParams();
  const { user } = useApp();
  const backTo = user.role === 'admin' ? '/admin/clients' : '/operations';
  const c = CLIENTS.find((x) => x.id === id) ?? CLIENTS[0];
  const ops = OPERATIONS.filter((o) => o.clientId === c.id);
  return (
    <>
      <Link to={backTo} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"><ArrowLeft size={16} />{user.role === 'admin' ? 'Dossiers clients' : 'Journal des opérations'}</Link>
      <PageHeader title={<span className="flex items-center gap-3">{c.fullName}{c.accountLinked ? <Badge tone="success">Application rattachée</Badge> : <Badge>Sans application</Badge>}</span>}
        subtitle={`${c.dossier} · créé le ${date(c.createdAt)} · ${countryOf(c.country).name}`} />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card><CardBody className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Téléphone" value={c.phone} /><Stat label="Quartier" value={c.district} />
            <Stat label="Agence" value={agencyById(c.agencyId)?.name} /><Stat label="Solde total" value={fcfa(c.purchases.reduce((s, p) => s + remaining(p), 0))} />
          </CardBody></Card>
          <div className="grid gap-3 md:grid-cols-2">
            {c.purchases.map((pu) => (
              <Card key={pu.id}><CardBody>
                <div className="flex justify-between"><p className="font-semibold">{productById(pu.productId).name}</p><span className="text-sm font-semibold text-action">{progress(pu)} %</span></div>
                <Progress value={progress(pu)} className="mt-2" />
                <div className="mt-3 grid grid-cols-3 gap-2"><Stat label="Prix" value={fcfa(pu.price)} /><Stat label="Validé" value={fcfa(pu.paidValidated)} /><Stat label="Reste" value={fcfa(remaining(pu))} /></div>
              </CardBody></Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Paiements et reçus physiques" />
            <DataTable rows={ops} rowKey={(o) => o.id} columns={[
              { key: 'r', header: 'Reçu', render: (o) => <span className="font-medium num">{o.receiptNumber}</span> },
              { key: 'd', header: 'Saisie', render: (o) => <span className="num">{dateTime(o.capturedAt)}</span> },
              { key: 'm', header: 'Montant', align: 'right', render: (o) => <span className="num">{fcfa(o.amount)}</span> },
              { key: 's', header: 'Synchro', render: (o) => <SyncBadge status={o.sync} /> },
              { key: 'v', header: 'Statut', render: (o) => <ValidationBadge status={o.validation} /> },
            ]} />
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader title="Affectation" />
          <CardBody className="space-y-4">
            <Field label="Agent responsable"><Select defaultValue={c.agentId}>{agentsIn(c.country).map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}</Select></Field>
            <Button block>Réaffecter</Button>
            <p className="text-xs text-ink-subtle">Le nouvel agent verra le dossier à sa prochaine synchronisation.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
