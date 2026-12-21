/* Module RH - Événements de carrière */

import { useState, useEffect } from 'react';
import { careerEventService } from '@/services/rh';
import type { CareerEvent } from '@/types/rh';

export default function CareerEventsPage({ employeeId }: { employeeId?: string }) {
  const [events, setEvents] = useState<CareerEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, [employeeId]);

  const loadEvents = async () => {
    try {
      const data = employeeId
        ? await careerEventService.listByEmployee(employeeId)
        : [];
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
      <h1 className="text-2xl font-bold mb-6">Événements de Carrière</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Détails</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {events.map((event) => (
              <tr key={event.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{event.type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{event.date}</td>
                <td className="px-6 py-4 text-sm max-w-xs truncate">{JSON.stringify(event.details)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
