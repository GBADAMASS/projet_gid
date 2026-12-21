/* Écran Postes - Module RH */

import { useState, useEffect } from 'react';
import { positionService } from '@/services/rh';
import type { Position } from '@/types/rh';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Plus, Edit } from 'lucide-react';

export default function PositionsPage() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPositions();
  }, []);

  const loadPositions = async () => {
    try {
      const data = await positionService.list();
      setPositions(data);
    } catch (error) {
      console.error('Erreur chargement postes:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Postes</h1>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Nouveau poste
        </Button>
      </div>

      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left p-3">Code</th>
              <th className="text-left p-3">Intitulé</th>
              <th className="text-left p-3">Grade</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((position) => (
              <tr key={position.id} className="border-b hover:bg-gray-50">
                <td className="p-3 font-mono">{position.code}</td>
                <td className="p-3">{position.intitule}</td>
                <td className="p-3">
                  <Badge tone="neutral">{position.grade || '-'}</Badge>
                </td>
                <td className="p-3 text-right">
                  <button className="p-1 hover:bg-gray-100 rounded">
                    <Edit className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
