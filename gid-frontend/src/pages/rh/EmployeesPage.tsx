/* Écran Employés - Module RH */

import { useState, useEffect } from 'react';
import { employeeService } from '@/services/rh';
import type { Employee } from '@/types/rh';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Plus, Edit } from 'lucide-react';

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    try {
      const data = await employeeService.list();
      setEmployees(data);
    } catch (error) {
      console.error('Erreur chargement employés:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Employés</h1>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Nouvel employé
        </Button>
      </div>

      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left p-3">Matricule</th>
              <th className="text-left p-3">Nom</th>
              <th className="text-left p-3">Téléphone</th>
              <th className="text-left p-3">Date embauche</th>
              <th className="text-left p-3">Statut</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((employee) => (
              <tr key={employee.id} className="border-b hover:bg-gray-50">
                <td className="p-3 font-mono">{employee.matricule}</td>
                <td className="p-3">{employee.nom} {employee.prenom}</td>
                <td className="p-3">{employee.telephone}</td>
                <td className="p-3">{new Date(employee.date_embauche).toLocaleDateString('fr-FR')}</td>
                <td className="p-3">
                  <Badge
                    tone={
                      employee.statut === 'actif' ? 'success' :
                      employee.statut === 'conge' ? 'warning' :
                      employee.statut === 'suspendu' ? 'danger' : 'neutral'
                    }
                  >
                    {employee.statut}
                  </Badge>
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
