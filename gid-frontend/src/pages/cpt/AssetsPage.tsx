/* Module CPT - Immobilisations */

import { useState, useEffect } from 'react';
import { assetService } from '@/services/cpt';
import type { Asset } from '@/types/cpt';

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAssets();
  }, []);

  const loadAssets = async () => {
    try {
      const data = await assetService.list();
      setAssets(data);
    } catch (error) {
      console.error('Erreur chargement immobilisations:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Immobilisations</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Libellé</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date acquisition</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valeur</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Durée (mois)</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Méthode</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {assets.map((asset) => (
              <tr key={asset.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{asset.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.libelle}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.date_acquisition}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{asset.valeur} FCFA</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.duree_mois}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.methode}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    asset.statut === 'en_service' ? 'bg-green-100 text-green-800' :
                    asset.statut === 'amorti' ? 'bg-gray-100 text-gray-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {asset.statut}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
