/** Écran 87 — Comptage d'inventaire (mobile, magasinier). */
import { useState } from 'react';
import { Barcode, Check, MapPin, X } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, PageHeader, SyncBadge, Flag } from '@/components/ui';
import { cn } from '@/lib/cn';

export default function InventoryCountPage() {
  const [lines, setLines] = useState<Array<{ id: string; code: string; item: string; counted: number; sync: 'local' | 'synchronise' }>>([
    { id: '1', code: 'SAM-A54-BLK', item: 'Samsung Galaxy A54 Noir', counted: 5, sync: 'synchronise' },
    { id: '2', code: 'TEC-SPK-BLU', item: 'Tecno Spark 20 Bleu', counted: 3, sync: 'local' },
  ]);
  const [scanning, setScanning] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);
  const [currentItem, setCurrentItem] = useState<{ id: string; item: string } | null>(null);
  const [quantity, setQuantity] = useState('');

  const handleScan = () => {
    setScanning(true);
    // Simulation du scan - en production, ouvrirait le scanner de code-barres
    setTimeout(() => {
      setScanning(false);
      setCurrentItem({ id: '3', item: 'iPhone 13 Rouge' });
      setShowKeypad(true);
      setQuantity('');
    }, 1000);
  };

  const handleSaveQuantity = () => {
    if (currentItem && quantity) {
      setLines([...lines, {
        id: currentItem.id,
        code: `NEW-${Date.now()}`,
        item: currentItem.item,
        counted: parseInt(quantity),
        sync: 'local'
      }]);
      setCurrentItem(null);
      setShowKeypad(false);
      setQuantity('');
    }
  };

  const handleDelete = (id: string) => {
    setLines(lines.filter(l => l.id !== id));
  };

  return (
    <>
      <PageHeader title="Comptage d'inventaire" subtitle="Campagne INV-001 · Entrepôt Lomé Central" />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center gap-2">
        <Flag code="TG" />
        <span className="text-sm font-medium text-ink">Togo</span>
      </div>
      
      {/* Bandeau hors ligne */}
      <div className="mb-4 flex items-center justify-between rounded-lg bg-warning-soft px-4 py-2">
        <span className="text-xs font-medium text-warning-ink">Mode hors ligne — données synchronisées au retour du réseau</span>
        <SyncBadge status="local" />
      </div>

      {/* Emplacement en cours */}
      <Card className="mb-4">
        <CardBody className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50">
              <MapPin size={18} className="text-brand" />
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Emplacement en cours</p>
              <p className="text-xs text-ink-subtle">Allée A, Rayon 01, Case 03</p>
            </div>
          </div>
          <Button variant="secondary" size="sm">Changer</Button>
        </CardBody>
      </Card>

      {/* Lignes comptées */}
      <Card className="mb-4">
        <CardHeader title="Articles comptés" subtitle={`${lines.length} article(s) dans cet emplacement`} />
        <CardBody className="space-y-2">
          {lines.map((line) => (
            <div key={line.id} className="flex items-center justify-between rounded-lg border border-line bg-surface-muted px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{line.item}</p>
                <p className="text-xs text-ink-subtle">{line.code}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg font-semibold tabular-nums">{line.counted}</span>
                <SyncBadge status={line.sync} />
                <button onClick={() => handleDelete(line.id)} className="rounded p-1 hover:bg-white text-ink-subtle hover:text-danger">
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
          {lines.length === 0 && (
            <div className="py-8 text-center text-ink-subtle">
              <p className="text-sm">Aucun article compté dans cet emplacement</p>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Bouton scan */}
      <Button 
        className={cn('w-full mb-4', scanning && 'opacity-50 cursor-not-allowed')}
        onClick={!scanning ? handleScan : undefined}
        disabled={scanning}
      >
        <Barcode size={16} className="mr-2" />
        {scanning ? 'Scan en cours...' : 'Scanner un code-barres'}
      </Button>

      {/* Pavé numérique pour saisie quantité */}
      {showKeypad && currentItem && (
        <Card className="fixed inset-x-4 bottom-20 z-50 lg:bottom-10 lg:max-w-md">
          <CardHeader 
            title={currentItem.item} 
            action={
              <button onClick={() => { setShowKeypad(false); setCurrentItem(null); setQuantity(''); }} className="text-ink-subtle">
                <X size={20} />
              </button>
            }
          />
          <CardBody className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-subtle">Quantité comptée</label>
              <input 
                type="number" 
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-line px-4 py-3 text-center text-2xl font-mono font-semibold tabular-nums"
                placeholder="0"
                autoFocus
                inputMode="numeric"
              />
              <p className="mt-1 text-xs text-ink-subtle">Comptage à l'aveugle — la quantité attendue n'est pas affichée</p>
            </div>
            <Button className="w-full" onClick={handleSaveQuantity} disabled={!quantity}>
              <Check size={16} className="mr-2" />
              Confirmer
            </Button>
          </CardBody>
        </Card>
      )}

      {/* Bouton validation */}
      <Button className="w-full" variant="secondary">
        <Check size={16} className="mr-2" />
        Valider le comptage de cet emplacement
      </Button>
    </>
  );
}
