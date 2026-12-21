/* Écran Demandes de congé - Module RH */

import { useState, useEffect } from 'react';
import { leaveRequestService } from '@/services/rh';
import type { LeaveRequest } from '@/types/rh';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Plus, Edit, Check, X } from 'lucide-react';

export default function LeaveRequestsPage() {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    try {
      const data = await leaveRequestService.list();
      setRequests(data);
    } catch (error) {
      console.error('Erreur chargement demandes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await leaveRequestService.update(id, { statut: 'approuve' });
      loadRequests();
    } catch (error) {
      console.error('Erreur approbation:', error);
    }
  };

  const handleReject = async (id: string) => {
    try {
      await leaveRequestService.update(id, { statut: 'refuse' });
      loadRequests();
    } catch (error) {
      console.error('Erreur rejet:', error);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Demandes de congé</h1>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle demande
        </Button>
      </div>

      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left p-3">Début</th>
              <th className="text-left p-3">Fin</th>
              <th className="text-right p-3">Jours</th>
              <th className="text-left p-3">Statut</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id} className="border-b hover:bg-gray-50">
                <td className="p-3">{new Date(request.debut).toLocaleDateString('fr-FR')}</td>
                <td className="p-3">{new Date(request.fin).toLocaleDateString('fr-FR')}</td>
                <td className="p-3 text-right font-mono">{request.jours}</td>
                <td className="p-3">
                  <Badge
                    tone={
                      request.statut === 'approuve' ? 'success' :
                      request.statut === 'refuse' ? 'danger' :
                      request.statut === 'demande' ? 'warning' : 'neutral'
                    }
                  >
                    {request.statut}
                  </Badge>
                </td>
                <td className="p-3 text-right">
                  <button className="p-1 hover:bg-gray-100 rounded">
                    <Edit className="w-4 h-4" />
                  </button>
                  {request.statut === 'demande' && (
                    <>
                      <button
                        className="p-1 hover:bg-gray-100 rounded text-green-600"
                        onClick={() => handleApprove(request.id)}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        className="p-1 hover:bg-gray-100 rounded text-red-600"
                        onClick={() => handleReject(request.id)}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
