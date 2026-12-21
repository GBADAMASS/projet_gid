/* Module CPT - Lots de paiement */

import { useState, useEffect } from 'react';
import { paymentBatchService } from '@/services/cpt';
import type { PaymentBatch } from '@/types/cpt';

export default function PaymentBatchesPage() {
  const [batches, setBatches] = useState<PaymentBatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBatches();
  }, []);

  const loadBatches = async () => {
    try {
      const data = await paymentBatchService.list();
      setBatches(data);
    } catch (error) {
      console.error('Erreur chargement lots:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateBatch = async (id: string) => {
    try {
      await paymentBatchService.validate(id);
      loadBatches();
    } catch (error) {
      console.error('Erreur validation lot:', error);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Lots de Paiement</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Numéro</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {batches.map((batch) => (
              <tr key={batch.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{batch.numero}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{batch.batch_type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{batch.payment_date}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{batch.total} FCFA</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    batch.statut === 'valide' ? 'bg-green-100 text-green-800' :
                    batch.statut === 'paye' ? 'bg-blue-100 text-blue-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {batch.statut}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {batch.statut === 'brouillon' && (
                    <button
                      onClick={() => validateBatch(batch.id)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      Valider
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
