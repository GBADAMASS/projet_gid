/** Écran Immobilisations (CPT) */
import { Card, Button } from '@/components/ui';

export default function AssetsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Immobilisations</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle immobilisation</Button>
        </div>
        <p className="text-gray-500">Aucune immobilisation</p>
      </Card>
    </div>
  );
}
