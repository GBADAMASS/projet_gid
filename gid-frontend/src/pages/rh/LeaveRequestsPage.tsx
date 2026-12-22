/** Écran Demandes de congé (RH) */
import { Card, Button } from '@/components/ui';

export default function LeaveRequestsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Demandes de congé</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle demande</Button>
        </div>
        <p className="text-gray-500">Aucune demande de congé</p>
      </Card>
    </div>
  );
}
