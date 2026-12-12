/**
 * Écran 90 — Preuve de remise (livreur, mobile) : démarrage, puis remise (numéro de série vérifié, photo,
 * signature au doigt, position GPS réelle) ou échec avec motif. Tout part à l'API.
 */
import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, Check, MapPin, Play, XCircle } from 'lucide-react';
import { Button, Card, CardBody, Notice, PageHeader } from '@/components/ui';
import { DeliveryStatusBadge, LocationInfo } from '@/components/delivery';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { SignaturePad } from '@/features/installments/components/SignaturePad';
import { useApiResource } from '@/hooks/useApiResource';
import { apiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { deliveryApi } from '@/lib/delivery-api';
import { currentPosition, photoToDataUrl, type GeoFix } from '@/lib/media';
import { DELIVERY_FAILURE_LABELS } from '@/data/delivery';
import type { Delivery, DeliveryFailureReason } from '@/types/assistant6';

export default function DeliveryProofPage() {
  const { id = '' } = useParams<{ id: string }>();
  const load = useCallback(() => deliveryApi.deliveryDetail(id), [id]);
  const { data, loading, error, retry } = useApiResource<Delivery>(load);

  return (
    <>
      <PageHeader title="Preuve de remise" subtitle={data ? `${data.ref} · ${data.clientName}` : 'Livraison'} />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        {data ? <ProofForm key={data.id + data.status} delivery={data} onChanged={retry} /> : <></>}
      </ModuleLPageState>
    </>
  );
}

function ProofForm({ delivery, onChanged }: { delivery: Delivery; onChanged: () => void }) {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [serial, setSerial] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [signature, setSignature] = useState<string | null>(null);
  const [signed, setSigned] = useState(false);
  const [location, setLocation] = useState<GeoFix | null>(null);
  const [failure, setFailure] = useState(false);
  const [reason, setReason] = useState<DeliveryFailureReason | ''>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setMessage(undefined);
    try {
      await fn();
      after?.();
    } catch (e) {
      setMessage(apiErrorMessage(e) || (e instanceof Error ? e.message : 'Une erreur est survenue.'));
    } finally {
      setBusy(false);
    }
  };

  const locate = () => run(async () => setLocation(await currentPosition()));
  const pickPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void run(async () => setPhoto(await photoToDataUrl(f)));
  };

  const header = (
    <Card className="mb-4">
      <CardBody className="space-y-1 text-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{delivery.clientName}</p>
          <DeliveryStatusBadge status={delivery.status} />
        </div>
        <p className="flex items-center gap-1 text-ink-subtle"><MapPin size={14} /> {delivery.address} · {delivery.clientPhone}</p>
        <p className="text-ink-subtle">Article : {delivery.itemName ?? '—'}{delivery.serialValue && <> · n° attendu <span className="font-mono">{delivery.serialValue}</span></>}</p>
      </CardBody>
    </Card>
  );

  if (delivery.status === 'livre' || delivery.status === 'echec') {
    return (
      <>
        {header}
        <Notice tone={delivery.status === 'livre' ? 'success' : 'warning'}>
          {delivery.status === 'livre'
            ? `Livrée le ${new Date(delivery.completedAt!).toLocaleString('fr-FR')}.`
            : `Échec : ${DELIVERY_FAILURE_LABELS[delivery.failureReason!] ?? delivery.failureReason}${delivery.failureNote ? ` — ${delivery.failureNote}` : ''}.`}
        </Notice>
        <Button className="mt-4" block variant="secondary" onClick={() => navigate('/livreur')}>Retour à la tournée</Button>
      </>
    );
  }

  if (delivery.status === 'a_livrer') {
    return (
      <>
        {header}
        {message && <Notice tone="danger" className="mb-3">{message}</Notice>}
        <Button size="lg" block icon={<Play size={16} />} disabled={busy}
          onClick={() => run(() => deliveryApi.startDelivery(delivery.id), onChanged)}>
          Démarrer cette livraison
        </Button>
      </>
    );
  }

  const serialOk = !delivery.serialValue || serial.trim().toUpperCase() === delivery.serialValue.toUpperCase();
  const canComplete = signed && !!signature && serialOk && !!location;
  const canFail = !!reason && (reason !== 'autre' || note.trim().length >= 10);

  return (
    <>
      {header}
      <div className="mb-4 flex gap-2">
        <Button className={cn('flex-1', failure && '!bg-surface-muted !text-ink-muted')} icon={<Check size={16} />} onClick={() => setFailure(false)}>Remise réussie</Button>
        <Button className={cn('flex-1', failure ? '!bg-danger' : '!bg-surface-muted !text-ink-muted')} icon={<XCircle size={16} />} onClick={() => setFailure(true)}>Échec</Button>
      </div>

      <Card>
        <CardBody className="space-y-4">
          {!failure && delivery.serialValue && (
            <div>
              <label className="mb-1 block text-sm font-medium">Numéro de série remis</label>
              <input className="input font-mono" value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Scanner ou saisir…" autoCapitalize="characters" />
              {serial && !serialOk && <p className="mt-1 text-xs text-danger">Ne correspond pas au numéro attendu ({delivery.serialValue}).</p>}
            </div>
          )}

          {failure && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">Motif de l'échec</label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(DELIVERY_FAILURE_LABELS) as DeliveryFailureReason[]).map((r) => (
                  <button key={r} type="button" onClick={() => setReason(r)}
                    className={cn('rounded-lg border px-3 py-2 text-left text-sm', reason === r ? 'border-danger bg-danger-soft text-danger-ink' : 'border-line')}>
                    {DELIVERY_FAILURE_LABELS[r]}
                  </button>
                ))}
              </div>
              <textarea className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                placeholder={reason === 'autre' ? 'Précisez (10 caractères minimum)' : 'Note (facultatif)'} />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">{failure ? 'Photo du problème (facultatif)' : 'Photo de remise (facultatif)'}</label>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pickPhoto} />
            {photo
              ? <img src={photo} alt="Photo jointe" className="h-32 w-full rounded-lg object-cover" onClick={() => fileRef.current?.click()} />
              : <button type="button" onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line px-4 py-6 text-ink-subtle">
                  <Camera size={20} /> Prendre une photo
                </button>}
          </div>

          {!failure && (
            <div>
              <label className="mb-1 block text-sm font-medium">Signature du client</label>
              <SignaturePad onChange={setSigned} onImage={setSignature} />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">Position GPS {failure ? '(facultatif)' : ''}</label>
            {location
              ? <LocationInfo lat={location.lat} lng={location.lng} accuracy={location.accuracy} />
              : <Button variant="secondary" block icon={<MapPin size={16} />} disabled={busy} onClick={locate}>Capturer ma position</Button>}
          </div>

          {message && <Notice tone="danger">{message}</Notice>}

          {failure ? (
            <Button size="lg" block variant="danger" disabled={busy || !canFail}
              onClick={() => run(() => deliveryApi.failDelivery(delivery.id, { reason, note: note.trim() || undefined, photo, latitude: location?.lat, longitude: location?.lng }), () => navigate('/livreur'))}>
              Déclarer l'échec
            </Button>
          ) : (
            <Button size="lg" block disabled={busy || !canComplete}
              onClick={() => run(() => deliveryApi.completeDelivery(delivery.id, { signature: signature!, photo, latitude: location!.lat, longitude: location!.lng }), () => navigate('/livreur'))}>
              Confirmer la remise
            </Button>
          )}
          {!failure && !canComplete && (
            <p className="text-center text-xs text-ink-subtle">Requis : {[!serialOk && 'numéro de série', !signed && 'signature', !location && 'position GPS'].filter(Boolean).join(', ')}.</p>
          )}
        </CardBody>
      </Card>
    </>
  );
}
