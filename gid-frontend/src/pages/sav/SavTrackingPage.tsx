/** Écran 91 — Suivi de mes tickets SAV (client, mobile) : tickets réels, historique visible client, garantie. */
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Plus, Wrench } from 'lucide-react';
import { Button, Card, CardBody, PageHeader } from '@/components/ui';
import { SavCategoryBadge, SavStatusBadge, SavTimeline, WarrantyBadge } from '@/components/sav';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApiResource } from '@/hooks/useApiResource';
import { savApi } from '@/lib/sav-api';
import type { SavTicket } from '@/types/assistant6';

export default function SavTrackingPage() {
  const { data, loading, error, retry } = useApiResource(useCallback(() => savApi.clientTracking({}), []));
  const tickets = data?.tickets ?? [];
  const open = tickets.filter((t) => t.status !== 'clos');
  const closed = tickets.filter((t) => t.status === 'clos');

  return (
    <>
      <PageHeader title="Service après-vente" subtitle="Suivi de vos demandes de réparation"
        actions={<Link to="/client/sav/nouveau"><Button icon={<Plus size={16} />}>Signaler un problème</Button></Link>} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-sm font-semibold text-ink-muted">En cours ({open.length})</h2>
            {open.length === 0 && (
              <Card><CardBody className="py-8 text-center text-sm text-ink-subtle">
                <Wrench size={32} className="mx-auto mb-2 opacity-30" />Aucune demande en cours.
              </CardBody></Card>
            )}
            <div className="space-y-3">{open.map((t) => <TicketItem key={t.id} ticket={t} />)}</div>
          </section>
          {closed.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-ink-muted">Terminées ({closed.length})</h2>
              <div className="space-y-3">{closed.map((t) => <TicketItem key={t.id} ticket={t} />)}</div>
            </section>
          )}
        </div>
      </ModuleLPageState>
    </>
  );
}

function TicketItem({ ticket: t }: { ticket: SavTicket }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <button type="button" className="w-full text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <CardBody className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-ink-subtle">{t.ref}</span>
            <SavStatusBadge status={t.status} />
          </div>
          <p className="font-medium">{t.itemName} <span className="font-mono text-xs text-ink-subtle">· {t.serialValue}</span></p>
          <p className="line-clamp-2 text-sm text-ink-muted">{t.description}</p>
          <div className="flex flex-wrap items-center gap-2">
            <SavCategoryBadge category={t.category} />
            <WarrantyBadge warranty={t.warranty} warrantyEnd={t.warrantyEnd} />
            <span className="ml-auto flex items-center gap-1 text-xs text-action">Historique <ChevronDown size={14} className={open ? 'rotate-180' : ''} /></span>
          </div>
        </CardBody>
      </button>
      {open && <TicketHistory id={t.id} />}
    </Card>
  );
}

function TicketHistory({ id }: { id: string }) {
  const { data, loading, error, retry } = useApiResource(useCallback(() => savApi.ticketDetail(id), [id]));
  return (
    <CardBody className="border-t border-line">
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        {/* Les notes internes du SAV ne sont pas montrées au client */}
        {data ? <SavTimeline actions={data.actions.filter((a) => !a.isInternal)} /> : <></>}
      </ModuleLPageState>
    </CardBody>
  );
}
