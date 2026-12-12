/** Créer un ticket SAV (client, mobile) : choix parmi ses articles livrés, catégorie, description, photos. */
import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Send, X } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Notice, PageHeader } from '@/components/ui';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApiResource } from '@/hooks/useApiResource';
import { api, apiErrorMessage } from '@/lib/api';
import { photoToDataUrl } from '@/lib/media';
import { savApi } from '@/lib/sav-api';
import { SAV_CATEGORY_LABELS } from '@/data/sav';
import type { SavCategory } from '@/types/assistant6';

interface ClientSerial { id: string; value: string; status: string; itemName: string | null }

export default function SavTicketCreatePage() {
  const navigate = useNavigate();
  const { data: serials = [], loading, error, retry } = useApiResource(useCallback(() => api<ClientSerial[]>('/sav/serials'), []));
  const fileRef = useRef<HTMLInputElement>(null);
  const [serialId, setSerialId] = useState('');
  const [category, setCategory] = useState<SavCategory | ''>('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const addPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f && photos.length < 3) setPhotos([...photos, await photoToDataUrl(f, 1024)]);
  };

  const submit = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      await savApi.createTicket({ serial_number_id: serialId, category: category as SavCategory, description: description.trim(), photos });
      navigate('/client/sav/suivi');
    } catch (e) {
      setMessage(apiErrorMessage(e) || 'L’envoi du ticket a échoué.');
    } finally {
      setBusy(false);
    }
  };

  const valid = !!serialId && !!category && description.trim().length >= 10;
  const inSav = serials.find((s) => s.id === serialId)?.status === 'sav';

  return (
    <>
      <PageHeader title="Signaler un problème" subtitle="Créer une demande de réparation" />
      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <Card>
          <CardHeader title="Nouveau ticket SAV" />
          <CardBody className="space-y-4">
            {serials.length === 0 && <Notice tone="info">Aucun article livré n’est rattaché à votre dossier.</Notice>}
            <div>
              <label className="mb-1 block text-sm font-medium">Article concerné</label>
              <select className="input" value={serialId} onChange={(e) => setSerialId(e.target.value)}>
                <option value="">Choisir un article…</option>
                {serials.map((s) => <option key={s.id} value={s.id}>{s.itemName ?? 'Article'} — n° {s.value}</option>)}
              </select>
              {inSav && <p className="mt-1 text-xs text-warning">Cet article a déjà une demande en cours.</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Type de problème</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as SavCategory)}>
                <option value="">Choisir…</option>
                {(Object.keys(SAV_CATEGORY_LABELS) as SavCategory[]).map((c) => <option key={c} value={c}>{SAV_CATEGORY_LABELS[c]}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea className="input min-h-24" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder="Décrivez le problème : depuis quand, dans quelles conditions… (10 caractères minimum)" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Photos (3 maximum)</label>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={addPhoto} />
              <div className="flex flex-wrap gap-2">
                {photos.map((p, i) => (
                  <div key={i} className="relative">
                    <img src={p} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded-lg object-cover" />
                    <button type="button" aria-label="Retirer la photo" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                      className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-white"><X size={12} /></button>
                  </div>
                ))}
                {photos.length < 3 && (
                  <button type="button" onClick={() => fileRef.current?.click()}
                    className="grid h-20 w-20 place-items-center rounded-lg border-2 border-dashed border-line text-ink-subtle"><Camera size={20} /></button>
                )}
              </div>
            </div>
            {message && <Notice tone="danger">{message}</Notice>}
            <Button block size="lg" icon={<Send size={16} />} disabled={!valid || busy} onClick={submit}>Envoyer la demande</Button>
          </CardBody>
        </Card>
      </ModuleLPageState>
    </>
  );
}
