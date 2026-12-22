/** Écran Écritures comptables (CPT) */
import { Card, Button } from '@/components/ui';

export default function MovesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Écritures comptables</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle écriture</Button>
        </div>
        <p className="text-gray-500">Aucune écriture comptable</p>
      </Card>
    </div>
  );
}
