import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPinned, Route as RouteIcon, Search } from 'lucide-react';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { Badge, Card, CardBody, CardHeader, DataTable, Kpi, PageHeader } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { fcfa } from '@/lib/format';
import { tracabiliteApi, type CommercialHistory, type CommercialRow, type DayTrace } from '@/lib/tracabilite-api';

/**
 * Traçabilité des commerciaux (module K3) — sur le modèle de l'historique des recenseurs :
 * qui a fait quoi, où et quand ; journées, kilomètres, clôtures commentées, zones, rang, couverture GPS.
 */

const ETAPE_LABEL: Record<string, string> = {
  nouveau: 'Nouveau', contacte: 'Contacté', interesse: 'Intéressé', negociation: 'Négociation', converti: 'Converti', perdu: 'Perdu',
};
const SOURCE_LABEL: Record<string, string> = {
  porte_a_porte: 'Porte-à-porte', recommandation: 'Recommandation', marche: 'Marché', evenement: 'Événement', appel: 'Appel entrant',
};

const dateFr = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const dateTimeFr = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export default function CommercialTracePage() {
  const { data: agents = [], loading, error, retry } = useApiResource(useCallback(() => tracabiliteApi.commerciaux(), []));
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState('');
  const [du, setDu] = useState('');
  const [au, setAu] = useState('');

  useEffect(() => {
    if (!selected && agents.length) setSelected(agents[0].id);
  }, [agents, selected]);

  const filtered = useMemo(
    () => agents.filter((a) => !query || `${a.nom} ${a.agence ?? ''} ${a.telephone}`.toLowerCase().includes(query.toLowerCase())),
    [agents, query],
  );

  return (
    <>
      <PageHeader
        title="Traçabilité des commerciaux"
        subtitle="Activité terrain de chaque commercial : tournées, trace GPS, prospects, zones et clôtures."
        breadcrumb={['Supervision', 'Prospection']}
      />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader title="Commerciaux" action={<Badge tone="info">{agents.length}</Badge>} />
            <CardBody className="border-b border-line">
              <label className="relative block">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
                <input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, agence, téléphone" aria-label="Rechercher un commercial" />
              </label>
            </CardBody>
            <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">
              {filtered.length === 0 && <li className="p-4 text-sm text-ink-subtle">Aucun commercial.</li>}
              {filtered.map((a) => <AgentItem key={a.id} agent={a} active={a.id === selected} onClick={() => setSelected(a.id)} />)}
            </ul>
          </Card>

          <div className="min-w-0 space-y-6">
            <Card>
              <CardBody className="flex flex-wrap items-end gap-3">
                <label className="text-sm">
                  <span className="mb-1 block text-ink-subtle">Du</span>
                  <input type="date" className="input w-auto" value={du} max={au || undefined} onChange={(e) => setDu(e.target.value)} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-ink-subtle">Au</span>
                  <input type="date" className="input w-auto" value={au} min={du || undefined} onChange={(e) => setAu(e.target.value)} />
                </label>
                {(du || au) && <button className="text-sm text-action hover:underline" onClick={() => { setDu(''); setAu(''); }}>Depuis le début</button>}
              </CardBody>
            </Card>
            {selected ? <History id={selected} du={du} au={au} /> : <p className="text-sm text-ink-subtle">Sélectionnez un commercial.</p>}
          </div>
        </div>
      </ModuleLPageState>
    </>
  );
}

function AgentItem({ agent: a, active, onClick }: { agent: CommercialRow; active: boolean; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className={`w-full px-4 py-3 text-left transition-colors hover:bg-surface-muted ${active ? 'bg-surface-muted' : ''}`} aria-current={active}>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-medium">{a.nom}</p>
          {a.tournee_en_cours ? <Badge tone="success">En tournée</Badge> : !a.actif ? <Badge tone="neutral">Inactif</Badge> : null}
        </div>
        <p className="text-xs text-ink-subtle">{a.agence ?? '—'} · {a.pays}</p>
        <p className="mt-1 text-xs text-ink-subtle">{a.prospects} prospects · {a.convertis} convertis · dernière position {dateTimeFr(a.derniere_position)}</p>
      </button>
    </li>
  );
}

function History({ id, du, au }: { id: string; du: string; au: string }) {
  const load = useCallback(() => tracabiliteApi.historique(id, du || undefined, au || undefined), [id, du, au]);
  const { data, loading, error, retry } = useApiResource<CommercialHistory>(load);
  const [day, setDay] = useState<string>();
  useEffect(() => { setDay(undefined); }, [id]);

  return (
    <ModuleLPageState loading={loading} error={error} onRetry={retry}>
      {data ? <HistoryBody h={data} day={day ?? data.jours.find((j) => j.km !== null)?.jour ?? data.jours[0]?.jour} onDay={setDay} /> : <></>}
    </ModuleLPageState>
  );
}

function HistoryBody({ h, day, onDay }: { h: CommercialHistory; day?: string; onDay: (d: string) => void }) {
  const i = h.indicateurs;
  return (
    <>
      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{h.agent.nom}</p>
            <p className="text-sm text-ink-subtle">{h.agent.telephone} · {h.agent.agence ?? '—'} · {h.agent.pays} · dernière connexion {dateTimeFr(h.agent.derniere_connexion)}</p>
          </div>
          <div className="text-right text-sm text-ink-subtle">
            <p>Activité du {dateFr(i.premiere_activite)} au {dateFr(i.derniere_activite)}</p>
            {i.rang && <p className="font-medium text-ink">Rang {i.rang} / {i.classes} dans le pays</p>}
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Prospects recensés" value={i.prospects} hint={`${i.prospects_par_jour} par jour actif · ${i.jours} jours`} />
        <Kpi label="Taux de conversion" value={`${i.taux_conversion} %`} hint={`${i.convertis} convertis · ${i.perdus} perdus`} tone={i.taux_conversion >= 20 ? 'success' : 'default'} />
        <Kpi label="Kilomètres parcourus" value={`${i.km} km`} hint={`${i.km_par_jour} km par jour tracé`} />
        <Kpi label="Tournées clôturées" value={`${i.tournees_cloturees} / ${i.tournees}`} tone={i.tournees_cloturees < i.tournees ? 'warning' : 'default'} />
        <Kpi label="Couverture GPS" value={`${i.taux_gps} %`} hint="Prospects avec position" tone={i.taux_gps < 90 ? 'warning' : 'success'} />
        <Kpi label="Saisies hors tournée" value={i.hors_tournee} hint="Prospects créés sans tournée pointée" tone={i.hors_tournee ? 'danger' : 'default'} />
        <Kpi label="Relances en retard" value={i.relances_en_retard} hint={`${i.dormants} prospects dormants (> 7 j)`} tone={i.relances_en_retard ? 'warning' : 'default'} />
        <Kpi label="Potentiel en cours" value={fcfa(i.budget_estime)} hint={`${i.en_cours} prospects actifs · ${i.echanges} échanges`} />
      </div>

      <Card>
        <CardHeader title="Journées" subtitle="Cliquez une journée pour voir sa trace GPS." />
        <DataTable rows={h.jours} rowKey={(j) => j.jour} selectedKey={day} onRowClick={(j) => onDay(j.jour)} empty="Aucune activité sur la période." columns={[
          { key: 'jour', header: 'Jour', render: (j) => <span className="font-medium">{dateFr(j.jour)}</span> },
          { key: 'tournee', header: 'Tournée', render: (j) => j.tournee
            ? <span>{j.tournee.debut} → {j.tournee.fin ?? <Badge tone="success">en cours</Badge>}</span>
            : <span className="text-ink-subtle">Non pointée</span> },
          { key: 'activite', header: 'Première / dernière saisie', render: (j) => j.debut ? `${j.debut} – ${j.fin}` : '—' },
          { key: 'prospects', header: 'Prospects', align: 'right', render: (j) => <span className="num">{j.prospects}</span> },
          { key: 'echanges', header: 'Échanges', align: 'right', render: (j) => <span className="num">{j.echanges}</span> },
          { key: 'km', header: 'Km', align: 'right', render: (j) => <span className="num">{j.km ?? '—'}</span> },
          { key: 'comment', header: 'Clôture', render: (j) => j.tournee?.commentaire
            ? <span className="line-clamp-2 text-sm" title={j.tournee.commentaire}>{j.tournee.commentaire}</span>
            : <span className="text-ink-subtle">—</span> },
        ]} />
      </Card>

      {day && <DayTraceCard id={h.agent.id} day={day} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Zones travaillées" subtitle="Quartiers d'après les prospects recensés" />
          <DataTable rows={h.zones} rowKey={(z) => z.quartier} empty="Aucune zone." columns={[
            { key: 'q', header: 'Quartier', render: (z) => <span className="font-medium">{z.quartier}</span> },
            { key: 'p', header: 'Prospects', align: 'right', render: (z) => <span className="num">{z.prospects}</span> },
            { key: 'c', header: 'Convertis', align: 'right', render: (z) => <span className="num">{z.convertis}</span> },
            { key: 'd', header: 'Période', render: (z) => <span className="text-sm">{dateFr(z.premier)} → {dateFr(z.dernier)}</span> },
          ]} />
        </Card>
        <Card>
          <CardHeader title="Sources des prospects" />
          <CardBody className="space-y-2">
            {Object.entries(h.sources).length === 0 && <p className="text-sm text-ink-subtle">Aucun prospect.</p>}
            {Object.entries(h.sources).sort((a, b) => b[1] - a[1]).map(([s, n]) => (
              <div key={s} className="flex items-center justify-between text-sm"><span>{SOURCE_LABEL[s] ?? s}</span><span className="font-semibold num">{n}</span></div>
            ))}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Prospects recensés" action={<Badge tone="info">{h.prospects.length}</Badge>} />
        <DataTable rows={h.prospects} rowKey={(p) => p.id} empty="Aucun prospect sur la période." columns={[
          { key: 'le', header: 'Créé le', render: (p) => dateTimeFr(p.le) },
          { key: 'nom', header: 'Prospect', render: (p) => <div><p className="font-medium">{p.nom}</p><p className="text-xs text-ink-subtle">{p.quartier}</p></div> },
          { key: 'etape', header: 'Étape', render: (p) => <Badge tone={p.etape === 'converti' ? 'success' : p.etape === 'perdu' ? 'danger' : 'neutral'}>{ETAPE_LABEL[p.etape] ?? p.etape}</Badge> },
          { key: 'src', header: 'Source', render: (p) => SOURCE_LABEL[p.source] ?? p.source },
          { key: 'ctl', header: 'Contrôle', render: (p) => (
            <div className="flex flex-wrap gap-1">
              {!p.gps && <Badge tone="warning">Sans GPS</Badge>}
              {p.hors_tournee && <Badge tone="danger">Hors tournée</Badge>}
              {p.gps && !p.hors_tournee && <span className="text-ink-subtle">OK</span>}
            </div>
          ) },
        ]} />
      </Card>
    </>
  );
}

function DayTraceCard({ id, day }: { id: string; day: string }) {
  const load = useCallback(() => tracabiliteApi.trace(id, day), [id, day]);
  const { data, loading, error, retry } = useApiResource<DayTrace>(load);
  return (
    <Card>
      <CardHeader title={`Trace du ${dateFr(day)}`} subtitle="Positions relevées pendant la tournée et prospects créés ce jour-là." />
      <CardBody>
        <ModuleLPageState loading={loading} error={error} onRetry={retry}>
          {data ? (
            <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
              <TraceMap trace={data} />
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-2"><RouteIcon size={15} /> <b>{data.mesure.distance_km} km</b> en {Math.floor(data.mesure.duree_min / 60)} h {data.mesure.duree_min % 60} min</p>
                <p className="flex items-center gap-2"><MapPinned size={15} /> {data.mesure.points} points GPS</p>
                {data.mesure.imprecis > 0 && <p className="text-warning">{data.mesure.imprecis} points imprécis écartés</p>}
                {data.mesure.sauts > 0 && <p className="text-danger">{data.mesure.sauts} sauts GPS anormaux écartés</p>}
                {data.tournees.map((t) => (
                  <div key={t.debut} className="rounded-lg border border-line p-3">
                    <p className="font-medium">Tournée {new Date(t.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} → {t.fin ? new Date(t.fin).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'en cours'}</p>
                    {t.bilan && <p className="text-ink-subtle">Bilan : {t.bilan.prospects} prospects · {t.bilan.echanges} échanges · {t.bilan.km} km</p>}
                    {t.commentaire && <p className="mt-1 italic">« {t.commentaire} »</p>}
                  </div>
                ))}
              </div>
            </div>
          ) : <></>}
        </ModuleLPageState>
      </CardBody>
    </Card>
  );
}

/** Tracé simplifié (sans fond de carte) : trajet GPS et prospects, projetés dans le cadre. */
function TraceMap({ trace }: { trace: DayTrace }) {
  const pts = trace.positions;
  const prospects = trace.prospects.filter((p) => p.position && typeof p.position.lat === 'number');
  const all = [...pts.map((p) => [p.lat, p.lng]), ...prospects.map((p) => [p.position!.lat, p.position!.lng])];
  if (all.length === 0) {
    return <div className="grid h-64 place-items-center rounded-lg border border-dashed border-line text-sm text-ink-subtle">Aucune position GPS ce jour-là.</div>;
  }
  const lats = all.map((p) => p[0]);
  const lngs = all.map((p) => p[1]);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const span = Math.max(maxLat - minLat, maxLng - minLng, 0.002);
  const W = 600;
  const H = 320;
  const pad = 24;
  const x = (lng: number) => pad + ((lng - minLng) / span) * (W - 2 * pad);
  const y = (lat: number) => H - pad - ((lat - minLat) / span) * (H - 2 * pad);
  const line = pts.map((p) => `${x(p.lng).toFixed(1)},${y(p.lat).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full rounded-lg border border-line bg-surface-muted" role="img" aria-label="Trace GPS de la journée">
      {pts.length > 1 && <polyline points={line} fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" className="text-action" />}
      {pts.length > 0 && <circle cx={x(pts[0].lng)} cy={y(pts[0].lat)} r={7} className="fill-success"><title>Départ {new Date(pts[0].at).toLocaleTimeString('fr-FR')}</title></circle>}
      {pts.length > 1 && <circle cx={x(pts[pts.length - 1].lng)} cy={y(pts[pts.length - 1].lat)} r={7} className="fill-ink"><title>Dernière position {new Date(pts[pts.length - 1].at).toLocaleTimeString('fr-FR')}</title></circle>}
      {prospects.map((p) => (
        <g key={p.id}>
          <rect x={x(p.position!.lng) - 6} y={y(p.position!.lat) - 6} width={12} height={12} rx={2} className="fill-warning" />
          <title>{p.nom} — {ETAPE_LABEL[p.etape] ?? p.etape}</title>
        </g>
      ))}
    </svg>
  );
}
