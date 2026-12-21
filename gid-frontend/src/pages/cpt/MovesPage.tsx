/* Module CPT - Écritures comptables */

import { useState, useEffect } from 'react';
import { moveService } from '@/services/cpt';
import type { Move } from '@/types/cpt';

export default function MovesPage() {
  const [moves, setMoves] = useState<Move[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMoves();
  }, []);

  const loadMoves = async () => {
    try {
      const data = await moveService.list();
      setMoves(data);
    } catch (error) {
      console.error('Erreur chargement écritures:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateMove = async (id: string) => {
    try {
      await moveService.validate(id);
      loadMoves();
    } catch (error) {
      console.error('Erreur validation écriture:', error);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Écritures Comptables</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Numéro</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Journal</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date comptable</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Libellé</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Source</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {moves.map((move) => (
              <tr key={move.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{move.numero}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{move.journal_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{move.date_comptable}</td>
                <td className="px-6 py-4 text-sm max-w-xs truncate">{move.libelle}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {move.source_type ? `${move.source_type}/${move.evenement}` : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    move.etat === 'valide' ? 'bg-green-100 text-green-800' :
                    move.etat === 'brouillon' ? 'bg-gray-100 text-gray-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {move.etat}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {move.etat === 'brouillon' && (
                    <button
                      onClick={() => validateMove(move.id)}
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
