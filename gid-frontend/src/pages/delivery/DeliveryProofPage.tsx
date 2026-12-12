/** Écran 90 — Preuve de remise (livreur, mobile). */
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Check, MapPin, XCircle, AlertTriangle, Pen } from 'lucide-react';
import { Button, Card, CardBody, PageHeader, SyncBadge, Flag } from '@/components/ui';
import { LocationInfo } from '@/components/delivery';
import { deliveryById, completeDelivery, failDelivery, DELIVERY_FAILURE_LABELS, type DeliveryFailureReason } from '@/data/delivery';
import { DeliveryValidator } from '@/validators';
import { cn } from '@/lib/cn';

export default function DeliveryProofPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const delivery = id ? deliveryById(id) : undefined;
  const [serial, setSerial] = useState(delivery?.serialValue || '');
  const [photoTaken, setPhotoTaken] = useState(false);
  const [signature, setSignature] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [isFailure, setIsFailure] = useState(false);
  const [failureReason, setFailureReason] = useState<DeliveryFailureReason | ''>('');
  const [failureNote, setFailureNote] = useState('');
  const [isCapturingLocation, setIsCapturingLocation] = useState(false);

  if (!delivery) {
    return <div className="p-4 text-center text-ink-subtle">Livraison non trouvée</div>;
  }

  const captureLocation = () => {
    setIsCapturingLocation(true);
    // Simulation de la capture GPS
    setTimeout(() => {
      setLocation({ lat: 6.1725, lng: 1.2356, accuracy: 15 });
      setIsCapturingLocation(false);
    }, 1000);
  };

  const handleConfirm = () => {
    if (!delivery) return;
    
    try {
      if (isFailure) {
        // Validation avant échec
        const validation = DeliveryValidator.validateFail(delivery, {
          reason: failureReason as string,
          note: failureNote,
        });
        
        if (!validation.valid) {
          alert(validation.errors.join('\n'));
          return;
        }
        
        failDelivery(delivery.id, {
          reason: failureReason as DeliveryFailureReason,
          note: failureNote,
          photo: photoTaken ? 'photo.jpg' : undefined,
          latitude: location?.lat,
          longitude: location?.lng,
        });
      } else {
        // Validation avant confirmation
        const validation = DeliveryValidator.validateComplete(delivery, {
          signature: signature ? 'data:image/png;base64,mock' : undefined,
          photo: photoTaken ? 'photo.jpg' : undefined,
        });
        
        if (!validation.valid) {
          alert(validation.errors.join('\n'));
          return;
        }
        
        completeDelivery(delivery.id, {
          signature: 'data:image/png;base64,mock',
          photo: photoTaken ? 'photo.jpg' : undefined,
          latitude: location?.lat,
          longitude: location?.lng,
        });
      }
      
      navigate('/livreur');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Une erreur est survenue');
    }
  };

  return (
    <>
      <PageHeader title="Preuve de remise" subtitle={`Confirmer la livraison · ${delivery.ref}`} />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center gap-2">
        <Flag code="TG" />
        <span className="text-sm font-medium text-ink">Togo</span>
      </div>
      
      {/* Info livraison */}
      <Card className="mb-4">
        <CardBody className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50">
              <MapPin size={18} className="text-brand" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{delivery.clientName}</p>
              <p className="text-xs text-ink-subtle">{delivery.address}</p>
            </div>
          </div>
          <div className="border-t border-line pt-2">
            <p className="text-sm text-ink-subtle">Article : {delivery.itemName}</p>
            {delivery.serialValue && (
              <p className="text-xs text-ink-subtle">N° série attendu : <span className="font-mono">{delivery.serialValue}</span></p>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Toggle succès / échec */}
      <div className="mb-4 flex gap-2">
        <Button 
          className={cn('flex-1', !isFailure ? 'bg-action' : 'bg-surface-muted text-ink-muted')}
          onClick={() => setIsFailure(false)}
        >
          <Check size={16} className="mr-2" />
          Livraison réussie
        </Button>
        <Button 
          className={cn('flex-1', isFailure ? 'bg-danger' : 'bg-surface-muted text-ink-muted')}
          onClick={() => setIsFailure(true)}
        >
          <XCircle size={16} className="mr-2" />
          Échec de livraison
        </Button>
      </div>

      <Card>
        <CardBody className="space-y-4">
          {/* Numéro de série */}
          {!isFailure && (
            <div>
              <label className="mb-1 block text-sm font-medium">Numéro de série remis</label>
              <input 
                type="text"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                className="w-full rounded-lg border border-line px-3 py-2 font-mono"
                placeholder="Scanner ou saisir..."
              />
              {delivery.serialValue && serial !== delivery.serialValue && (
                <p className="mt-1 text-xs text-danger">Le numéro ne correspond pas à celui attendu</p>
              )}
            </div>
          )}

          {/* Photo */}
          <div>
            <label className="mb-1 block text-sm font-medium">
              {isFailure ? 'Photo du problème' : 'Photo de remise'}
            </label>
            <button 
              onClick={() => setPhotoTaken(!photoTaken)}
              className={cn(
                'flex w-full items-center justify-center gap-2 rounded-lg border-2 px-4 py-6',
                photoTaken ? 'border-success bg-success-soft text-success-ink' : 'border-dashed border-line text-ink-subtle'
              )}
            >
              <Camera size={20} />
              <span>{photoTaken ? 'Photo prise' : 'Prendre une photo'}</span>
            </button>
          </div>

          {/* Signature */}
          {!isFailure && (
            <div>
              <label className="mb-1 block text-sm font-medium">Signature du client</label>
              <div 
                onClick={() => setSignature(!signature)}
                className={cn(
                  'flex h-24 cursor-pointer items-center justify-center rounded-lg border',
                  signature ? 'border-success bg-success-soft text-success-ink' : 'border-line bg-surface-muted text-ink-subtle'
                )}
              >
                {signature ? (
                  <div className="flex items-center gap-2">
                    <Check size={16} />
                    <span>Signature enregistrée</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Pen size={16} />
                    <span>Signez ici</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Géolocalisation */}
          <div>
            <label className="mb-1 block text-sm font-medium">Géolocalisation</label>
            {location ? (
              <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <LocationInfo lat={location.lat} lng={location.lng} accuracy={location.accuracy} />
                <SyncBadge status="local" />
              </div>
            ) : (
              <Button 
                variant="secondary" 
                className="w-full"
                onClick={captureLocation}
                disabled={isCapturingLocation}
              >
                <MapPin size={16} className={cn('mr-2', isCapturingLocation && 'animate-spin')} />
                {isCapturingLocation ? 'Capture en cours...' : 'Capturer ma position'}
              </Button>
            )}
          </div>

          {/* Motif d'échec */}
          {isFailure && (
            <div className="rounded-lg bg-danger-soft p-4">
              <div className="mb-2 flex items-center gap-2 text-danger-ink">
                <AlertTriangle size={16} />
                <span className="text-sm font-medium">Motif de l'échec (obligatoire)</span>
              </div>
              <select 
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value as DeliveryFailureReason)}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
              >
                <option value="">Sélectionner un motif...</option>
                {Object.entries(DELIVERY_FAILURE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              {failureReason === 'autre' && (
                <textarea 
                  value={failureNote}
                  onChange={(e) => setFailureNote(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm" 
                  rows={2}
                  placeholder="Précisez le motif..."
                />
              )}
            </div>
          )}

          <Button 
            className="w-full" 
            onClick={handleConfirm}
            disabled={
              (!isFailure && (!serial || serial !== delivery.serialValue)) ||
              !photoTaken ||
              (!isFailure && !signature) ||
              !location ||
              (isFailure && !failureReason)
            }
          >
            <Check size={16} className="mr-2" />
            {isFailure ? 'Enregistrer l\'échec' : 'Confirmer la livraison'}
          </Button>
        </CardBody>
      </Card>
    </>
  );
}
