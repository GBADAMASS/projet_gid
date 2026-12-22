/** Écran Postes (RH) */
import { Card, Button } from '@/components/ui';

export default function PositionsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Postes</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouveau poste</Button>
        </div>
        <p className="text-gray-500">Aucun poste</p>
      </Card>
    </div>
  );
}
