/** Écran Journaux comptables (CPT) */
import { Card } from '@/components/ui';

export default function JournalsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Journaux comptables</h1>
      <Card>
        <p className="text-gray-500">Aucun journal comptable</p>
      </Card>
    </div>
  );
}
