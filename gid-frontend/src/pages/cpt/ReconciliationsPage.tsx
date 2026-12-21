/* Module CPT - Lettrage et rapprochement */

import { useState, useEffect } from 'react';
import { reconciliationService } from '@/services/cpt';
import type { Reconciliation } from '@/types/cpt';

export default function ReconciliationsPage() {
  const [reconciliations, setReconciliations] = useState<Reconciliation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReconciliations();
  }, []);

  const loadReconciliations = async () => {
    try {
      const data = await reconciliationService.list();
      setReconciliations(data);
    } catch (error) {
      console.error('Erreur chargement rapprochements:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Lettrage et Rapprochement</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Partenaire</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Compte</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {reconciliations.map((rec) => (
              <tr key={rec.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{rec.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rec.partner_id || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rec.account_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{rec.date}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    rec.type === 'lettrage' ? 'bg-blue-100 text-blue-800' :
                    'bg-green-100 text-green-800'
                  }`}>
                    {rec.type}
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
