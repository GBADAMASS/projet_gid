/** Créer un ticket SAV (client, mobile). */
import { Camera, Send } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, PageHeader } from '@/components/ui';

export default function SavTicketCreatePage() {
  return (
    <>
      <PageHeader title="Signaler un problème" subtitle="Créer un ticket SAV" />
      <Card>
        <CardHeader title="Nouveau ticket SAV" />
        <CardBody className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Numéro de série</label>
            <input className="w-full rounded-lg border border-line px-3 py-2" placeholder="SN123456" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Catégorie</label>
            <select className="w-full rounded-lg border border-line px-3 py-2">
              <option>Écran</option>
              <option>Batterie</option>
              <option>Audio</option>
              <option>Autre</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Description</label>
            <textarea className="w-full rounded-lg border border-line px-3 py-2" rows={3} placeholder="Décrivez le problème..." />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">Photos</label>
            <button className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line px-4 py-4 text-ink-subtle">
              <Camera size={20} />
              <span>Ajouter des photos</span>
            </button>
          </div>
          <Button className="w-full">
            <Send size={16} className="mr-2" />
            Envoyer le ticket
          </Button>
        </CardBody>
      </Card>
    </>
  );
}
