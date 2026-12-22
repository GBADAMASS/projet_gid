/** Écran Cas de retard (REC) */
import { Card } from '@/components/ui';

export default function OverdueCasesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Cas de retard</h1>
      <Card>
        <p className="text-gray-500">Aucun cas de retard</p>
      </Card>
    </div>
  );
}
