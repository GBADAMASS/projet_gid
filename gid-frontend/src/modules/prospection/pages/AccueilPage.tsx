import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Flag, MapPinned, Plus, Route, Square } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { countryOf } from '@/data/store';
import { cn } from '@/lib/cn';
import { date as fmtDate, fcfa, num, time } from '@/lib/format';
import { MONTHLY_OBJECTIVES } from '../mocks';
import { dueToday, prospectsIn } from '../selectors';
import { endTournee, useProspection } from '../store';
import { useApp } from '@/context/AppContext';

/** Anneau de progression SVG (objectif mensuel). */
function Ring({ value, max, size = 92, stroke = 9 }: { value: number; max: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, max ? value / max : 0);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E2E8F0" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#2563EB" strokeWidth={stroke}
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
    </svg>
  );
}

/** Écran 51 — Accueil commercial : objectifs du mois, relances du jour, tournée. */
export default function AccueilPage() {
  const { user, country } = useApp();
  const { prospects, tournee } = useProspection();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const c = countryOf(country);
  const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const mine = prospectsIn(prospects, user.country);
  const relances = dueToday(mine);
  const activeTour = tournee && !tournee.endedAt ? tournee : null;

  return (
    <>
      <PageHeader title={`Bonjour ${user.fullName.split(' ')[0]}`}
        subtitle={`${todayLabel} · ${c.name}`} />

      {/* Objectifs du mois en anneaux */}
      <Card className="mb-4">
        <CardHeader title="Objectifs du mois" subtitle="Prospection et conversions" />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {MONTHLY_OBJECTIVES.map((o) => {
              const pct = Math.round((o.current / o.target) * 100);
              return (
                <div key={o.id} className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    <Ring value={o.current} max={o.target} />
                    <div className="absolute inset-0 grid place-items-center text-center">
                      <span className="text-sm font-semibold num">{pct}%</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-ink-subtle">{o.label}</p>
                    <p className="mt-0.5 text-sm font-semibold num">
                      {o.unit === 'fcfa' ? `${fcfa(o.current)}` : `${num(o.current)} / ${num(o.target)}`}
                    </p>
                    {o.unit === 'fcfa' && <p className="text-[11px] text-ink-subtle num">sur {fcfa(o.target)}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {/* Relances du jour */}
      <Card className="mb-4">
        <CardHeader title="Relances du jour" subtitle={`${relances.length} action(s) prévue(s) aujourd'hui`}
          action={<Link to="/prospection/prospects" className="text-xs font-medium text-action">Tout voir</Link>} />
        <CardBody className="space-y-2">
          {relances.length === 0 && <p className="py-4 text-center text-sm text-ink-subtle">Aucune relance prévue aujourd'hui.</p>}
          {relances.map((p) => (
            <Link key={p.id} to={`/prospection/prospects/${p.id}`} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 hover:border-action">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-warning-soft text-warning"><BellRing size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{p.fullName}</p>
                <p className="truncate text-xs text-ink-subtle">{p.nextAction?.label}</p>
              </div>
              <span className="shrink-0 text-xs text-ink-subtle num">{p.nextAction?.at ? fmtDate(p.nextAction.at) : ''}</span>
            </Link>
          ))}
        </CardBody>
      </Card>

      {/* Tournée */}
      <Card>
        <CardBody className="flex flex-wrap items-center gap-3">
          <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', activeTour ? 'bg-success-soft text-success' : 'bg-surface-muted text-ink-subtle')}>
            {activeTour ? <Route size={20} /> : <MapPinned size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{activeTour ? `Tournée en cours depuis ${time(activeTour.startedAt)}` : 'Aucune tournée en cours'}</p>
            <p className="text-xs text-ink-subtle">
              {activeTour ? `${activeTour.position.label} · ${mine.filter((p) => p.etape !== 'perdu' && p.etape !== 'converti').length} prospect(s) à traiter` : 'Démarrez votre tournée pour géolocaliser vos visites.'}
            </p>
          </div>
          {activeTour ? (
            confirmEnd ? (
              <div className="flex gap-2">
                <Button size="sm" variant="danger" className="h-11" onClick={() => { endTournee(); setConfirmEnd(false); }}>Confirmer</Button>
                <Button size="sm" variant="secondary" className="h-11" onClick={() => setConfirmEnd(false)}>Annuler</Button>
              </div>
            ) : (
              <Button size="sm" variant="danger" className="h-11" icon={<Square size={14} />} onClick={() => setConfirmEnd(true)}>Terminer la tournée</Button>
            )
          ) : (
            <Link to="/prospection/tournee"><Button size="sm" className="h-11" icon={<Flag size={14} />}>Démarrer</Button></Link>
          )}
        </CardBody>
      </Card>

      <p className="mt-4 text-center">
        <Link to="/prospection/operations" className="text-xs font-medium text-action hover:underline">Opérations & synchronisation</Link>
      </p>

      {/* Bouton flottant « Nouveau prospect » */}
      <Link to="/prospection/prospects/nouveau" aria-label="Nouveau prospect"
        className="fixed bottom-24 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-action text-white shadow-pop transition-colors hover:bg-action-hover lg:bottom-8 lg:right-8">
        <Plus size={26} />
      </Link>
    </>
  );
}
