/* Module REC - Promesses de paiement */

import { useState, useEffect } from 'react';
import { paymentPromiseService } from '@/services/rec';
import type { PaymentPromise } from '@/types/rec';

export default function PaymentPromisesPage() {
  const [promises, setPromises] = useState<PaymentPromise[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPromises();
  }, []);

  const loadPromises = async () => {
    try {
      // Liste des promesses (à adapter avec l'API)
      const data = await paymentPromiseService.get('placeholder');
      // Pour l'instant, vide car l'API ne liste pas toutes les promesses
      setPromises([]);
    } catch (error) {
      console.error('Erreur chargement promesses:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Promesses de Paiement</h1>

      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-500">Liste des promesses de paiement des clients</p>
        {promises.length === 0 && (
          <p className="text-gray-400 mt-4">Aucune promesse de paiement</p>
        )}
      </div>
    </div>
  );
}
