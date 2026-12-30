/** Écran Unités organisationnelles (RH) */
import { Card, Button } from '@/components/ui';

export default function OrgUnitsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Unités organisationnelles</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle unité</Button>
        </div>
        <p className="text-gray-500">Aucune unité organisationnelle</p>
      </Card>
    </div>
  );
}
