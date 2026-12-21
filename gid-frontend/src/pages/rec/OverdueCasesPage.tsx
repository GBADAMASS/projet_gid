/* Module REC - Cas de retard de paiement */

import { useState, useEffect } from 'react';
import { overdueCaseService } from '@/services/rec';
import type { OverdueCase } from '@/types/rec';

export default function OverdueCasesPage() {
  const [cases, setCases] = useState<OverdueCase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCases();
  }, []);

  const loadCases = async () => {
    try {
      const data = await overdueCaseService.list();
      setCases(data);
    } catch (error) {
      console.error('Erreur chargement cas de retard:', error);
    } finally {
      setLoading(false);
    }
  };

  const resolveCase = async (id: string) => {
    try {
      await overdueCaseService.update(id, { statut: 'resolu' });
      loadCases();
    } catch (error) {
      console.error('Erreur résolution cas:', error);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Cas de Retard</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Client</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Montant dû</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Jours retard</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Échéance</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {cases.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{c.client_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{c.montant_du} FCFA</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{c.jours_retard} jours</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{c.date_echeance}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    c.statut === 'resolu' ? 'bg-green-100 text-green-800' :
                    c.statut === 'en_cours' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {c.statut}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {c.statut !== 'resolu' && (
                    <button
                      onClick={() => resolveCase(c.id)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      Résoudre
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
