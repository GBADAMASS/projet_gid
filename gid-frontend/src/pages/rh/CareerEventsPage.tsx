/** Écran Événements de carrière (RH) */
import { Card, Button } from '@/components/ui';

export default function CareerEventsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Événements de carrière</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvel événement</Button>
        </div>
        <p className="text-gray-500">Aucun événement de carrière</p>
      </Card>
    </div>
  );
}
