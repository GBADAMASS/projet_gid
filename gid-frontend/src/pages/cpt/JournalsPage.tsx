/* Module CPT - Journaux comptables */

import { useState, useEffect } from 'react';
import { journalService } from '@/services/cpt';
import type { Journal } from '@/types/cpt';

export default function JournalsPage() {
  const [journals, setJournals] = useState<Journal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadJournals();
  }, []);

  const loadJournals = async () => {
    try {
      const data = await journalService.list();
      setJournals(data);
    } catch (error) {
      console.error('Erreur chargement journaux:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Journaux Comptables</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nom</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Compte par défaut</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {journals.map((journal) => (
              <tr key={journal.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{journal.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{journal.nom}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{journal.journal_type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{journal.compte_defaut_id || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
