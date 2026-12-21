/* Écran Unités organisationnelles - Module RH */

import { useState, useEffect } from 'react';
import { orgUnitService } from '@/services/rh';
import type { OrgUnit } from '@/types/rh';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Plus, Edit } from 'lucide-react';

export default function OrgUnitsPage() {
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUnits();
  }, []);

  const loadUnits = async () => {
    try {
      const data = await orgUnitService.list();
      setUnits(data);
    } catch (error) {
      console.error('Erreur chargement unités:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Unités organisationnelles</h1>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle unité
        </Button>
      </div>

      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left p-3">Code</th>
              <th className="text-left p-3">Nom</th>
              <th className="text-left p-3">Agence</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {units.map((unit) => (
              <tr key={unit.id} className="border-b hover:bg-gray-50">
                <td className="p-3 font-mono">{unit.code}</td>
                <td className="p-3">{unit.nom}</td>
                <td className="p-3">{unit.agency_id ? unit.agency_id.slice(0, 8) + '...' : '-'}</td>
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
