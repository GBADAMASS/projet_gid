/** Écran liste des versements avec filtres */
import { useState } from 'react';
import { Card } from '@/components/ui';

export default function PaymentListPage() {
  const [filter, setFilter] = useState<'all' | 'declared' | 'validated' | 'rejected'>('all');

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Versements</h1>

      <Card>
        <div className="flex gap-2 mb-4">
          {(['all', 'declared', 'validated', 'rejected'] as const).map(status => (
            <button
              key={status}
              className={`px-3 py-1 rounded ${filter === status ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}
              onClick={() => setFilter(status)}
            >
              {status === 'all' ? 'Tous' : status}
            </button>
          ))}
        </div>
        <p className="text-gray-500">Aucun versement à afficher</p>
      </Card>
    </div>
  );
}
