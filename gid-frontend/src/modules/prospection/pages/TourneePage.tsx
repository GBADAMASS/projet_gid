import { useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, MapPinned, Play, Square } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Field, Notice, PageHeader, Textarea } from '@/components/ui';
import { dateTime, time } from '@/lib/format';
import { GpsCard } from '../GpsCard';
import { endTournee, startTournee, useProspection } from '../store';
import type { GeoPoint } from '../types';

/** Écran 50 — Démarrer ma tournée : heure, position GPS, selfie optionnel. */
export default function TourneePage() {
  const { tournee } = useProspection();
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [selfie, setSelfie] = useState<string>();
  const [comment, setComment] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const nav = useNavigate();

  const pickSelfie = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setSelfie(URL.createObjectURL(f));
  };

  if (tournee && !tournee.endedAt) {
    return (
      <>
        <PageHeader title="Ma tournée" subtitle="En cours" />
        <Card className="border-success/30">
          <CardBody className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-success-soft text-success"><MapPinned size={20} /></span>
              <div>
                <p className="font-semibold">Tournée démarrée à {time(tournee.startedAt)}</p>
                <p className="text-xs text-ink-subtle">{dateTime(tournee.startedAt)} · {tournee.position.label}</p>
              </div>
            </div>
            {tournee.selfie && <img src={tournee.selfie} alt="Selfie de début de tournée" className="h-24 w-24 rounded-card border border-line object-cover" />}
            <Notice tone="info">Votre position n'est suivie que pendant la tournée.</Notice>
            <Field label="Commentaire de clôture" hint="Bilan de la journée, difficultés, zones à revoir — transmis au superviseur.">
              <Textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)}
                placeholder="Ex. : marché de Bè très fréquenté, 2 prospects chauds, à revoir samedi." />
            </Field>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link to="/prospection/prospects" className="flex-1"><Button size="lg" block variant="secondary">Voir mes prospects</Button></Link>
              <Button size="lg" block variant="danger" icon={<Square size={16} />}
                onClick={() => { endTournee(comment); nav('/prospection'); }}>
                Terminer la tournée
              </Button>
            </div>
          </CardBody>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Démarrer ma tournée" subtitle="Position et heure enregistrées au départ" />
      <div className="space-y-4">
        <Card>
          <CardHeader title="Départ" subtitle="Heure et position au moment du démarrage" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Heure de départ"><div className="input flex items-center num">{time(new Date().toISOString())}</div></Field>
            <Field label="Position"><div className="input flex items-center text-ink-muted">{point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : '—'}</div></Field>
          </CardBody>
        </Card>

        <GpsCard onPoint={(p) => setPoint(p)} />

        <Card>
          <CardBody>
            <Field label="Selfie de début de tournée (optionnel)" hint="Permet de vérifier que c'est bien vous sur le terrain.">
              <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={pickSelfie} />
              <div className="flex items-center gap-3">
                {selfie ? <img src={selfie} alt="Selfie" className="h-16 w-16 rounded-card border border-line object-cover" /> : (
                  <span className="grid h-16 w-16 place-items-center rounded-card border border-dashed border-line-strong text-ink-subtle"><Camera size={22} /></span>
                )}
                <Button variant="secondary" size="sm" icon={<Camera size={15} />} onClick={() => fileRef.current?.click()}>
                  {selfie ? 'Changer la photo' : 'Prendre une photo'}
                </Button>
              </div>
            </Field>
          </CardBody>
        </Card>

        <Button size="lg" block icon={<Play size={17} />} disabled={!point}
          onClick={() => { if (point) { startTournee(point, selfie); nav('/prospection'); } }}>
          Démarrer la tournée
        </Button>
        {tournee?.endedAt && <Notice tone="success">Précédente tournée terminée le {dateTime(tournee.endedAt)}.</Notice>}
        <p className="text-center text-[11px] text-ink-subtle">Vous pouvez aussi annuler sans démarrer : aucune donnée n'est enregistrée.</p>
      </div>
    </>
  );
}
