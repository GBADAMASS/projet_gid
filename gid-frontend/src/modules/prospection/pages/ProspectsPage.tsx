import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Search, UserPlus, Users } from 'lucide-react';
import { Badge, Button, Card, Input, PageHeader } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { date as fmtDate } from '@/lib/format';
import { EtapeBadge, ProspectSyncBadge, ScoreBadge } from '../components';
import { ETAPES, SCORE_LABEL, SOURCES } from '../labels';
import { isStale, prospectsIn, staleLabel } from '../selectors';
import { useProspection } from '../store';
import type { Etape, Score, Source } from '../types';

const toggleEtape = (current: Etape | 'tous', value: Etape) => (current === value ? 'tous' : value);

/** Écran 54 — Mes prospects : recherche + filtres en puces (étape, score, source). */
export default function ProspectsPage() {
  const { user } = useApp();
  const { prospects } = useProspection();
  const [q, setQ] = useState('');
  const [etape, setEtape] = useState<Etape | 'tous'>('tous');
  const [score, setScore] = useState<Score | 'tous'>('tous');
  const [source, setSource] = useState<Source | 'tous'>('tous');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const t = setTimeout(() => setStatus('ready'), 250); // simulé : l'API remplacera ce délai
    return () => clearTimeout(t);
  }, []);

  const mine = useMemo(() => prospectsIn(prospects, user.country), [prospects, user.country]);
  const rows = useMemo(() => mine.filter((p) => {
    const s = q.trim().toLowerCase();
    const matchQ = !s || p.fullName.toLowerCase().includes(s) || p.phone.includes(s) || p.district.toLowerCase().includes(s);
    return matchQ
      && (etape === 'tous' || p.etape === etape)
      && (score === 'tous' || p.score === score)
      && (source === 'tous' || p.source === source);
  }), [mine, q, etape, score, source]);

  const chip = (active: boolean) => cn(
    'flex h-11 shrink-0 items-center rounded-full border px-4 text-xs font-medium transition-colors',
    active ? 'border-action bg-action text-white' : 'border-line bg-white text-ink-muted hover:border-line-strong',
  );

  return (
    <>
      <PageHeader title="Mes prospects" subtitle={`${mine.length} prospect(s) dans votre secteur`}
        actions={<Link to="/prospection/prospects/nouveau"><Button size="sm" className="h-11" icon={<UserPlus size={15} />}>Nouveau</Button></Link>} />

      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone ou quartier…" className="pl-9" />
      </div>

      <div className="mb-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrer par étape">
        <button type="button" className={chip(etape === 'tous')} onClick={() => setEtape('tous')}>Toutes les étapes</button>
        {ETAPES.map((e) => <button key={e.value} type="button" className={chip(etape === e.value)} onClick={() => setEtape(toggleEtape(etape, e.value))}>{e.label}</button>)}
      </div>
      <div className="mb-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrer par score">
        <button type="button" className={chip(score === 'tous')} onClick={() => setScore('tous')}>Tous les scores</button>
        {(['froid', 'tiede', 'chaud'] as Score[]).map((s) => <button key={s} type="button" className={chip(score === s)} onClick={() => setScore(score === s ? 'tous' : s)}>Score {SCORE_LABEL[s]}</button>)}
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrer par source">
        <button type="button" className={chip(source === 'tous')} onClick={() => setSource('tous')}>Toutes les sources</button>
        {SOURCES.map((s) => <button key={s.value} type="button" className={chip(source === s.value)} onClick={() => setSource(source === s.value ? 'tous' : s.value)}>{s.label}</button>)}
      </div>

      {status === 'loading' && (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Card key={i} className="h-24 animate-pulse bg-surface-muted" />)}</div>
      )}
      {status === 'error' && (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium">Impossible de charger les prospects.</p>
          <Button variant="secondary" size="sm" className="mt-3 h-11" onClick={() => setStatus('loading')}>Réessayer</Button>
        </Card>
      )}
      {status === 'ready' && rows.length === 0 && (
        <Card className="p-10 text-center">
          <Users size={28} className="mx-auto text-ink-subtle" />
          <p className="mt-3 text-sm font-medium">{mine.length === 0 ? 'Aucun prospect pour le moment' : 'Aucun prospect ne correspond aux filtres'}</p>
          <p className="mt-1 text-xs text-ink-subtle">{mine.length === 0 ? 'Créez votre premier prospect depuis le terrain.' : 'Élargissez la recherche ou retirez un filtre.'}</p>
          {mine.length === 0 && <Link to="/prospection/prospects/nouveau" className="mt-4 inline-block"><Button size="sm" className="h-11">Nouveau prospect</Button></Link>}
        </Card>
      )}

      {status === 'ready' && rows.length > 0 && (
        <ul className="space-y-3">
          {rows.map((p) => {
            const stale = isStale(p);
            return (
              <li key={p.id}>
                <Link to={`/prospection/prospects/${p.id}`} className="block">
                  <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-pop">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{p.fullName}</p>
                        <EtapeBadge etape={p.etape} />
                        {stale && <Badge tone="warning" icon={<AlertTriangle size={11} />}>{staleLabel(p)}</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-subtle">{p.district} · {p.phone}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {p.nextAction ? <>Prochaine action : <span className="font-medium">{p.nextAction.label}</span> · <span className="num">{fmtDate(p.nextAction.at)}</span></> : 'Aucune action planifiée'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <ScoreBadge score={p.score} />
                      <ProspectSyncBadge sync={p.sync} />
                      <ChevronRight size={18} className="text-ink-subtle" />
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

