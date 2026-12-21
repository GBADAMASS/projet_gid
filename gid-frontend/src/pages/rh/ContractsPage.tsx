/* Module RH - Contrats de travail */

import { useState, useEffect } from 'react';
import { contractService } from '@/services/rh';
import type { EmploymentContract } from '@/types/rh';

export default function ContractsPage({ employeeId }: { employeeId?: string }) {
  const [contracts, setContracts] = useState<EmploymentContract[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadContracts();
  }, [employeeId]);

  const loadContracts = async () => {
    try {
      const data = employeeId
        ? await contractService.listByEmployee(employeeId)
        : [];
      setContracts(data);
    } catch (error) {
      console.error('Erreur chargement contrats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Contrats de Travail</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Début</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fin</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Salaire base</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {contracts.map((contract) => (
              <tr key={contract.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{contract.type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{contract.debut}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{contract.fin || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{contract.salaire_base} {contract.devise}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    contract.statut === 'actif' ? 'bg-green-100 text-green-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {contract.statut}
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
