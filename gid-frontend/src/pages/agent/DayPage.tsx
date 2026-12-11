import { Link } from 'react-router-dom';
import { Banknote, ChevronRight, ClipboardCheck, MapPin, RefreshCw, UserPlus } from 'lucide-react';
import { Badge, Button, Card, CardHeader, Kpi } from '@/components/ui';
import { productById } from '@/data/store';
import { remaining } from '@/data/selectors';
import { fcfa } from '@/lib/format';
import { useAgentData } from './_agent';

/** Écran 17 — Ma journée (accueil agent). Source : ALY 3 (concept) + AZO tablette_01, restylés. Doublons ALY Niger/Mali écartés. */
export default function DayPage() {
  const { user, clients, today, visits, pendingSync } = useAgentData();
  const declared = today.reduce((s, o) => s + o.amount, 0);
  const toVisit = clients.filter((c) => c.visitStatus === 'a_visiter');

  return (
    <>
      <div className="mb-5">
        <p className="text-sm text-ink-muted">Mercredi 9 décembre 2026</p>
        <h1 className="text-2xl font-semibold">Bonjour {user.fullName.split(' ')[0]}</h1>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Visites faites" value={`${visits.filter((v) => v.done).length} / ${visits.length}`} />
        <Kpi label="À visiter" value={toVisit.length} tone="warning" />
        <Kpi label="Encaissé aujourd'hui" value={fcfa(declared)} hint="Déclaré, avant validation" />
        <Kpi label="À synchroniser" value={pendingSync.length} tone={pendingSync.length ? 'warning' : 'success'} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          { to: '/agent/clients/nouveau', label: 'Nouveau client', icon: UserPlus },
          { to: '/agent/clients', label: 'Encaisser', icon: Banknote },
          { to: '/agent/cloture', label: 'Clôturer', icon: ClipboardCheck },
        ].map(({ to, label, icon: I }) => (
          <Link key={to} to={to} className="flex flex-col items-center gap-2 rounded-card border border-line bg-white py-4 text-xs font-medium hover:border-action hover:text-action">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-action-soft text-action"><I size={19} /></span>{label}
          </Link>
        ))}
      </div>

      {pendingSync.length > 0 && (
        <Card className="mt-5 flex items-center gap-3 border-warning/30 bg-warning-soft p-4">
          <RefreshCw size={18} className="text-warning" />
          <p className="flex-1 text-sm text-warning-ink">{pendingSync.length} opération(s) enregistrée(s) sur l'appareil, pas encore envoyée(s).</p>
          <Link to="/agent/operations"><Button size="sm" variant="secondary">Voir</Button></Link>
        </Card>
      )}

      <Card className="mt-5">
        <CardHeader title="Clients à visiter aujourd'hui" subtitle={`${toVisit.length} client(s)`} action={<Link to="/agent/visites" className="text-xs font-medium text-action">Tournée</Link>} />
        <ul className="divide-y divide-line">
          {toVisit.map((c) => {
            const pu = c.purchases[0];
            return (
              <li key={c.id} className="flex items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.fullName}</p>
                  <p className="flex items-center gap-1 text-xs text-ink-subtle"><MapPin size={12} />{c.district}</p>
                  <p className="mt-1 text-xs text-ink-muted">{productById(pu.productId).name} · reste <span className="font-medium num">{fcfa(remaining(pu))}</span></p>
                </div>
                <Badge tone="warning">À visiter</Badge>
                <Link to={`/agent/paiement?client=${c.id}`} className="hidden sm:block"><Button size="sm">Encaisser</Button></Link>
                <Link to={`/agent/clients/${c.id}`} className="sm:hidden" aria-label="Ouvrir"><ChevronRight size={18} className="text-ink-subtle" /></Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
