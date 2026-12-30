/** Écran Lettrage et rapprochement (CPT) */
import { Card, Button } from '@/components/ui';

export default function ReconciliationsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Lettrage et rapprochement</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouveau rapprochement</Button>
        </div>
        <p className="text-gray-500">Aucun rapprochement</p>
      </Card>
    </div>
  );
}
