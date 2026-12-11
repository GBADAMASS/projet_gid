import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarClock, CalendarPlus, MapPinned, MessageCircle, Navigation, Phone, TrendingDown,
} from 'lucide-react';
import { Avatar, Button, Card, CardBody, CardHeader, Notice, PageHeader } from '@/components/ui';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { date as fmtDate, dateTime, fcfa } from '@/lib/format';
import { EtapeBadge, ProspectSyncBadge, ScoreBadge } from '../components';
import { SOURCE_LABEL } from '../labels';
import { LOST_REASONS } from '../mocks';
import { addProspectEvent, markLost, prospectById, useProspection } from '../store';

/** Écran 55 — Fiche prospect : score + étape, actions rapides, chronologie, « marquer perdu ». */
export default function ProspectDetailPage() {
  const { id } = useParams();
  useProspection(); // re-render à chaque mutation du store
  const p = prospectById(id ?? '');
  const [lostOpen, setLostOpen] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [notice, setNotice] = useState<string>();

  if (!p) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium">Prospect introuvable</p>
        <Link to="/prospection/prospects" className="mt-3 inline-block"><Button size="sm" variant="secondary" className="h-11">Retour à la liste</Button></Link>
      </Card>
    );
  }

  const c = countryOf(p.country);
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.position.lat},${p.position.lng}`;
  const waUrl = `https://wa.me/${c.dialCode.replace('+', '')}${p.phone}`;

  const quickActions = [
    { label: 'Appeler', icon: Phone, href: `tel:${c.dialCode}${p.phone}`, external: true },
    { label: 'WhatsApp', icon: MessageCircle, href: waUrl, external: true },
    { label: 'Itinéraire', icon: Navigation, href: mapsUrl, external: true },
    { label: 'Enregistrer une visite', icon: MapPinned, to: `/prospection/prospects/${p.id}/visite` },
  ];

  const confirmLost = () => {
    if (!lostReason) return;
    markLost(p.id, LOST_REASONS.find((r) => r.value === lostReason)?.label ?? lostReason);
    setLostOpen(false);
    setLostReason('');
  };

  return (
    <>
      <PageHeader title={p.fullName} subtitle={`${p.district} · ${c.name}`}
        breadcrumb={['Mes prospects', p.fullName]}
        actions={<Link to={`/prospection/prospects/${p.id}/visite`}><Button size="sm" className="h-11">Visite</Button></Link>} />

      {/* En-tête : identité, score, étape, synchro */}
      <Card className="mb-4 p-5">
        <div className="flex items-start gap-4">
          <Avatar name={p.fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <EtapeBadge etape={p.etape} />
              <ScoreBadge score={p.score} />
              <ProspectSyncBadge sync={p.sync} />
            </div>
            <p className="mt-1.5 text-xs text-ink-subtle">
              {c.dialCode} {p.phone} · Source : {SOURCE_LABEL[p.source]}
              {p.category && <> · {p.category}{p.productInterest ? ` — ${p.productInterest}` : ''}</>}
            </p>
            {p.budget != null && <p className="mt-0.5 text-xs text-ink-muted num">Budget : {fcfa(p.budget)}{p.payment === 'echelonne' ? ' · échelonné' : p.payment === 'comptant' ? ' · comptant' : ''}</p>}
            {p.lostReason && <Notice tone="danger" className="mt-3" icon={<TrendingDown size={16} />} title="Prospect perdu">Motif : {p.lostReason}</Notice>}
          </div>
        </div>
        {p.nextAction && p.etape !== 'perdu' && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2.5 text-xs">
            <CalendarClock size={14} className="shrink-0 text-action" />
            <span className="text-ink-muted">Prochaine action : <span className="font-medium text-ink">{p.nextAction.label}</span> · <span className="num">{fmtDate(p.nextAction.at)}</span></span>
          </div>
        )}
      </Card>

      {/* Actions rapides */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {quickActions.map(({ label, icon: I, href, to, external }) => {
          const cls = 'flex min-h-[44px] flex-col items-center justify-center gap-1.5 rounded-card border border-line bg-white px-2 py-3 text-xs font-medium text-ink hover:border-action hover:text-action';
          return to ? (
            <Link key={label} to={to} className={cls}><I size={18} />{label}</Link>
          ) : (
            <a key={label} href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} className={cls}>
              <I size={18} />{label}
            </a>
          );
        })}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" className="h-11" icon={<CalendarPlus size={15} />}
          onClick={() => { addProspectEvent(p.id, 'note', 'Relance planifiée'); setNotice('Relance ajoutée à la chronologie.'); }}>
          Planifier une relance
        </Button>
        <Link to={`/prospection/prospects/${p.id}/echeancier`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink">
          Simuler un échéancier
        </Link>
        {p.etape !== 'perdu' && p.etape !== 'converti' && (
          <Button variant="danger" size="sm" className="ml-auto h-11" icon={<TrendingDown size={15} />} onClick={() => setLostOpen(true)}>Marquer perdu</Button>
        )}
      </div>
      {notice && <Notice tone="success" className="mb-4">{notice}</Notice>}

      {/* Chronologie */}
      <Card>
        <CardHeader title="Chronologie des échanges" subtitle="Visites, appels et WhatsApp" />
        <CardBody>
          <ol className="relative space-y-4 border-l border-line pl-5">
            {[...p.events].sort((a, b) => b.at.localeCompare(a.at)).map((e) => (
              <li key={e.id} className="relative">
                <span className={cn('absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white',
                  e.kind === 'visite' ? 'bg-action' : e.kind === 'creation' ? 'bg-ink-subtle' : 'bg-line-strong')} />
                <p className="text-sm font-medium">{e.label}</p>
                <p className="text-xs text-ink-subtle">{dateTime(e.at)}</p>
                {e.detail && <p className="mt-0.5 text-xs text-ink-muted">{e.detail}</p>}
              </li>
            ))}
          </ol>
        </CardBody>
      </Card>

      {/* Panneau « Marquer perdu » */}
      {lostOpen && (
        <div className="fixed inset-0 z-40 grid place-items-end bg-ink/40 sm:place-items-center" role="dialog" aria-modal="true" aria-label="Marquer le prospect perdu">
          <Card className="w-full max-w-md rounded-b-none p-5 sm:rounded-card">
            <h2 className="text-base font-semibold">Marquer {p.fullName} comme perdu</h2>
            <p className="mt-1 text-xs text-ink-subtle">Le motif est obligatoire pour alimenter les statistiques.</p>
            <div className="mt-4 space-y-2">
              {LOST_REASONS.map((r) => (
                <label key={r.value} className={cn('flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm',
                  lostReason === r.value ? 'border-danger bg-danger-soft font-medium text-danger-ink' : 'border-line')}>
                  <input type="radio" name="lost-reason" className="accent-[#DC2626]" checked={lostReason === r.value} onChange={() => setLostReason(r.value)} />
                  {r.label}
                </label>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <Button variant="secondary" block className="h-11" onClick={() => { setLostOpen(false); setLostReason(''); }}>Annuler</Button>
              <Button variant="danger" block className="h-11" disabled={!lostReason} onClick={confirmLost}>Confirmer</Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
