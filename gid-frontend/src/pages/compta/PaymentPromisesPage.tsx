/** Écran Promesses de paiement (REC) */
import { Card } from '@/components/ui';

export default function PaymentPromisesPage() {
  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Promesses de paiement</h1>
      <Card>
        <p className="text-gray-500">Aucune promesse de paiement</p>
      </Card>
    </div>
  );
}
