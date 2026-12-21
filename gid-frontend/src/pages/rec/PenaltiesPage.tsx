/* Module REC - Pénalités de retard */

import { useState, useEffect } from 'react';
import { penaltyService } from '@/services/rec';
import type { Penalty } from '@/types/rec';

export default function PenaltiesPage() {
  const [penalties, setPenalties] = useState<Penalty[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPenalties();
  }, []);

  const loadPenalties = async () => {
    try {
      // TODO: Passer l'installment_id approprié
      const data = await penaltyService.list('placeholder-installment-id');
      setPenalties(data);
    } catch (error) {
      console.error('Erreur chargement pénalités:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Pénalités de Retard</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Montant</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Taux %</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Calculée le</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {penalties.map((penalty) => (
              <tr key={penalty.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{penalty.type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{penalty.montant} FCFA</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{penalty.taux_pct}%</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{penalty.created_at}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    penalty.statut === 'appliquee' ? 'bg-green-100 text-green-800' :
                    penalty.statut === 'en_attente' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {penalty.statut}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
