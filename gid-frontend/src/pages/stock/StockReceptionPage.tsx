/** Écran 88 — Réception de marchandise (mobile, magasinier). */
import { useState } from 'react';
import { Barcode, Camera, Check, X } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, SyncBadge, Flag } from '@/components/ui';
import { cn } from '@/lib/cn';

interface LineItem {
  id: string;
  ref: string;
  item: string;
  ordered: number;
  received: number;
  serials: string[];
  sync: 'local' | 'synchronise';
}

export default function StockReceptionPage() {
  const order = {
    ref: 'CMD-2026-001',
    supplier: 'Tech Africa SA',
    date: '11 déc 2026',
    warehouse: 'Lomé Central'
  };
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', ref: 'SAM-A54-BLK', item: 'Samsung Galaxy A54 Noir', ordered: 10, received: 5, serials: ['SN123456', 'SN123457', 'SN123458', 'SN123459', 'SN123460'], sync: 'synchronise' },
    { id: '2', ref: 'TEC-SPK-BLU', item: 'Tecno Spark 20 Bleu', ordered: 15, received: 8, serials: ['SN789012', 'SN789013', 'SN789014', 'SN789015', 'SN789016', 'SN789017', 'SN789018', 'SN789019'], sync: 'local' },
  ]);
  const [selectedItem, setSelectedItem] = useState<LineItem | null>(null);
  const [serialInput, setSerialInput] = useState('');
  const [showDamagePhoto, setShowDamagePhoto] = useState(false);

  const handleScanSerial = () => {
    if (selectedItem && serialInput) {
      setItems(items.map(item => 
        item.id === selectedItem.id 
          ? { ...item, received: item.received + 1, serials: [...item.serials, serialInput], sync: 'local' }
          : item
      ));
      setSerialInput('');
    }
  };

  const handleRemoveSerial = (itemId: string, serial: string) => {
    setItems(items.map(item => 
      item.id === itemId 
        ? { ...item, received: item.received - 1, serials: item.serials.filter(s => s !== serial), sync: 'local' }
        : item
    ));
  };

  const isComplete = items.every(item => item.received >= item.ordered);

  return (
    <>
      <PageHeader title="Réception de marchandise" subtitle={`Bon ${order.ref} · ${order.supplier}`} />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center gap-2">
        <Flag code="TG" />
        <span className="text-sm font-medium text-ink">Togo</span>
      </div>
      
      {/* Bandeau hors ligne */}
      <div className="mb-4 flex items-center justify-between rounded-lg bg-warning-soft px-4 py-2">
        <span className="text-xs font-medium text-warning-ink">Mode hors ligne — synchronisation au retour du réseau</span>
        <SyncBadge status="local" />
      </div>

      {/* Info bon de commande */}
      <Card className="mb-4">
        <CardBody className="space-y-2">
          <div className="flex justify-between">
            <span className="text-sm text-ink-subtle">Date de commande</span>
            <span className="text-sm font-medium">{order.date}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-ink-subtle">Entrepôt de destination</span>
            <span className="text-sm font-medium">{order.warehouse}</span>
          </div>
          <div className="flex justify-between border-t border-line pt-2">
            <span className="text-sm text-ink-subtle">Progression</span>
            <span className="text-sm font-medium">{items.reduce((a, i) => a + i.received, 0)} / {items.reduce((a, i) => a + i.ordered, 0)} articles</span>
          </div>
        </CardBody>
      </Card>

      {/* Liste des articles */}
      <div className="space-y-3 mb-4">
        {items.map((item) => (
          <Card key={item.id} className={cn(selectedItem?.id === item.id && 'ring-2 ring-action')}>
            <CardHeader 
              title={item.item}
              subtitle={item.ref}
              action={
                <div className="flex items-center gap-2">
                  <SyncBadge status={item.sync} />
                  <Badge tone={item.received >= item.ordered ? 'success' : 'warning'}>
                    {item.received}/{item.ordered}
                  </Badge>
                </div>
              }
            />
            <CardBody className="space-y-3">
              {/* Numéros de série reçus */}
              {item.serials.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {item.serials.map((serial) => (
                    <span key={serial} className="inline-flex items-center gap-1 rounded bg-surface-muted px-2 py-1 text-xs font-mono">
                      {serial}
                      <button 
                        onClick={() => handleRemoveSerial(item.id, serial)}
                        className="text-ink-subtle hover:text-danger"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              
              {/* Scan sérialisé */}
              <div className="flex gap-2">
                <Button 
                  className="flex-1" 
                  size="sm"
                  onClick={() => setSelectedItem(item)}
                  variant={selectedItem?.id === item.id ? 'primary' : 'secondary'}
                >
                  <Barcode size={16} className="mr-2" />
                  Scanner N° série
                </Button>
                <Button variant="secondary" className="flex-1" size="sm" onClick={() => setShowDamagePhoto(true)}>
                  <Camera size={16} className="mr-2" />
                  Photo avarie
                </Button>
              </div>

              {/* Input numéro de série */}
              {selectedItem?.id === item.id && (
                <div className="flex gap-2">
                  <input 
                    type="text"
                    value={serialInput}
                    onChange={(e) => setSerialInput(e.target.value)}
                    placeholder="Scanner ou saisir le N° de série..."
                    className="flex-1 rounded-lg border border-line px-3 py-2 text-sm font-mono"
                    autoFocus
                  />
                  <Button size="sm" onClick={handleScanSerial} disabled={!serialInput}>
                    <Check size={16} />
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Modal photo avarie */}
      {showDamagePhoto && (
        <Card className="fixed inset-x-4 bottom-20 z-50 lg:bottom-10 lg:max-w-md">
          <CardHeader 
            title="Photo d'avarie"
            action={
              <button onClick={() => setShowDamagePhoto(false)} className="text-ink-subtle">
                <X size={20} />
              </button>
            }
          />
          <CardBody className="space-y-4">
            <button className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line px-4 py-8 text-ink-subtle">
              <Camera size={24} />
              <span>Prendre une photo de l'avarie</span>
            </button>
            <div>
              <label className="mb-1 block text-sm font-medium">Description de l'avarie</label>
              <textarea className="w-full rounded-lg border border-line px-3 py-2 text-sm" rows={2} placeholder="Décrivez le problème..." />
            </div>
            <Button className="w-full">Enregistrer</Button>
          </CardBody>
        </Card>
      )}

      {/* Bouton validation */}
      <Button className="w-full" disabled={!isComplete}>
        <Check size={16} className="mr-2" />
        Valider la réception
      </Button>
      {!isComplete && (
        <p className="mt-2 text-center text-xs text-ink-subtle">
          Tous les articles doivent être reçus pour valider
        </p>
      )}
    </>
  );
}
