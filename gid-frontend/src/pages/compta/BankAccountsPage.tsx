/** Écran Comptes bancaires (CPT) */
import { Card, Button } from '@/components/ui';

export default function BankAccountsPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Comptes bancaires</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouveau compte bancaire</Button>
        </div>
        <p className="text-gray-500">Aucun compte bancaire</p>
      </Card>
    </div>
  );
}
