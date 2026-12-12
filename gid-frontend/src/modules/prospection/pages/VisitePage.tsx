import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Field, Input, Notice, PageHeader, Textarea } from '@/components/ui';
import { cn } from '@/lib/cn';
import { GpsCard } from '../GpsCard';
import { distanceMeters } from '../geo';
import { EXCHANGE_TYPES, ETAPES, ETAPE_LABEL } from '../labels';
import { recordExchange, prospectById, useProspection } from '../store';
import type { Etape, ExchangeType, GeoPoint } from '../types';

const MAX_DISTANCE_M = 200;

/** Écran 56 — Enregistrer une visite : check-in GPS, type d'échange, étape, prochaine action. */
export default function VisitePage() {
  const { id } = useParams();
  useProspection();
  const p = prospectById(id ?? '');
  const [position, setPosition] = useState<GeoPoint | null>(null);
  const [type, setType] = useState<ExchangeType>('visite');
  const [compteRendu, setCompteRendu] = useState('');
  const [etape, setEtape] = useState<Etape>(p && p.etape !== 'perdu' ? p.etape : 'contacte');
  const [actionLabel, setActionLabel] = useState('');
  const [actionDate, setActionDate] = useState('');
  const [error, setError] = useState<string>();
  const nav = useNavigate();

  if (!p) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium">Prospect introuvable</p>
        <Link to="/prospection/prospects" className="mt-3 inline-block"><Button size="sm" variant="secondary" className="h-11">Retour</Button></Link>
      </Card>
    );
  }

  const distance = position ? distanceMeters(position, p.position) : null;
  const tooFar = distance !== null && distance > MAX_DISTANCE_M;

  const submit = () => {
    if (!position) return setError('Patientez la capture de la position GPS.');
    recordExchange(p.id, type, compteRendu.trim(), etape, actionLabel && actionDate ? { label: actionLabel, at: actionDate } : null);
    nav(`/prospection/prospects/${p.id}`);
  };

  return (
    <>
      <PageHeader title="Enregistrer une visite" subtitle={p.fullName} breadcrumb={['Prospects', p.fullName, 'Visite']} />
      <div className="space-y-4">
        {/* Check-in GPS */}
        <Card>
          <CardHeader title="Check-in" subtitle="Position au moment de l'échange" />
          <CardBody>
            <GpsCard bare compact onPoint={(pt) => setPosition(pt)} />
            {distance !== null && (
              <p className={cn('mt-3 flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium',
                tooFar ? 'bg-warning-soft text-warning-ink' : 'bg-success-soft text-success-ink')}>
                {tooFar ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                {tooFar
                  ? `Vous êtes à ${distance} m du prospect (repère : ${p.position.label}). L'écart dépasse ${MAX_DISTANCE_M} m — vérifiez le lieu ou contactez le prospect.`
                  : `Position conforme : à ${distance} m du prospect (${p.position.label}).`}
              </p>
            )}
          </CardBody>
        </Card>

        {/* Type d'échange */}
        <Card>
          <CardBody>
            <p className="label">Type d'échange</p>
            <div className="grid grid-cols-3 gap-2">
              {EXCHANGE_TYPES.map(({ value, label }) => (
                <button key={value} type="button" onClick={() => setType(value)}
                  className={cn('flex h-11 items-center justify-center rounded-lg border text-sm font-medium',
                    type === value ? 'border-action bg-action-soft text-action' : 'border-line text-ink-muted hover:border-line-strong')}>
                  {label}
                </button>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Compte rendu */}
        <Card>
          <CardBody className="space-y-4">
            <Field label="Compte rendu" hint="Ce qui s'est dit, les objections, les documents remis…">
              <Textarea value={compteRendu} onChange={(e) => setCompteRendu(e.target.value)}
                placeholder="Ex. Le prospect compare encore deux modèles, rappelle demain matin." />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nouvelle étape">
                <select className="input" value={etape} onChange={(e) => setEtape(e.target.value as Etape)}>
                  {ETAPES.filter((e) => e.value !== 'perdu').map((e) => <option key={e.value} value={e.value}>{ETAPE_LABEL[e.value]}</option>)}
                </select>
              </Field>
              <Field label="Date de la prochaine action"><Input type="date" value={actionDate} onChange={(e) => setActionDate(e.target.value)} /></Field>
              <Field label="Prochaine action" className="sm:col-span-2">
                <Input value={actionLabel} onChange={(e) => setActionLabel(e.target.value)} placeholder="Ex. Relancer pour confirmer la commande" />
              </Field>
            </div>
          </CardBody>
        </Card>

        {error && <Notice tone="danger">{error}</Notice>}
        <Button size="lg" block disabled={!position} onClick={submit}>Enregistrer l'échange</Button>
      </div>
    </>
  );
}
