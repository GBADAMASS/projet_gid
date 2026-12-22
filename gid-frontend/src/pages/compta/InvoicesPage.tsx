/** Écran Factures (CPT) */
import { Card, Button } from '@/components/ui';

export default function InvoicesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Factures</h1>
      <Card>
        <div className="mb-4">
          <Button>Nouvelle facture</Button>
        </div>
        <p className="text-gray-500">Aucune facture</p>
      </Card>
    </div>
  );
}
