/** Écran Employés (RH) */
import { Card, Button } from '@/components/ui';

export default function EmployeesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Employés</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvel employé</Button>
        </div>
        <p className="text-gray-500">Aucun employé</p>
      </Card>
    </div>
  );
}
