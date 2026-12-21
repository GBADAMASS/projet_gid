/* Module REC - Événements de réclamation */

import { useState, useEffect } from 'react';
import { claimEventService } from '@/services/rec';
import type { ClaimEvent } from '@/types/rec';

export default function ClaimEventsPage({ claimId }: { claimId: string }) {
  const [events, setEvents] = useState<ClaimEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, [claimId]);

  const loadEvents = async () => {
    try {
      const data = await claimEventService.list(claimId);
      setEvents(data);
    } catch (error) {
      console.error('Erreur chargement événements:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Événements de Réclamation</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Créé par</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {events.map((event) => (
              <tr key={event.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{event.type}</td>
                <td className="px-6 py-4 text-sm max-w-xs truncate">{event.description}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{event.cree_par}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{event.created_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
