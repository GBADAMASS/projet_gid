/* Module RH - Exécutions de paie */

import { useState, useEffect } from 'react';
import { payrollRunService } from '@/services/rh';
import type { PayrollRun } from '@/types/rh';

export default function PayrollRunsPage() {
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRuns();
  }, []);

  const loadRuns = async () => {
    try {
      const data = await payrollRunService.list();
      setRuns(data);
    } catch (error) {
      console.error('Erreur chargement exécutions:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Exécutions de Paie</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Période</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Règles</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Validé par</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Validé le</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {runs.map((run) => (
              <tr key={run.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{run.periode}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{run.rule_set_id || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    run.statut === 'valide' ? 'bg-green-100 text-green-800' :
                    run.statut === 'paye' ? 'bg-blue-100 text-blue-800' :
                    run.statut === 'calcul' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {run.statut}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{run.valide_par || '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{run.valide_le || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
