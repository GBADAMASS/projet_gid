/* Module CPT - Taxes */

import { useState, useEffect } from 'react';
import { taxService } from '@/services/cpt';
import type { Tax } from '@/types/cpt';

export default function TaxesPage() {
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTaxes();
  }, []);

  const loadTaxes = async () => {
    try {
      const data = await taxService.list();
      setTaxes(data);
    } catch (error) {
      console.error('Erreur chargement taxes:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Taxes</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nom</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Taux</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Compte</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {taxes.map((tax) => (
              <tr key={tax.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{tax.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{tax.nom}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{tax.taux}%</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{tax.tax_type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{tax.compte_id || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
