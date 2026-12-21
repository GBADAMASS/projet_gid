/* Module CPT - Comptes bancaires */

import { useState, useEffect } from 'react';
import { bankAccountService } from '@/services/cpt';
import type { BankAccount } from '@/types/cpt';

export default function BankAccountsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    try {
      const data = await bankAccountService.list();
      setAccounts(data);
    } catch (error) {
      console.error('Erreur chargement comptes bancaires:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Comptes Bancaires</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nom</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">IBAN</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Devise</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {accounts.map((account) => (
              <tr key={account.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{account.nom}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{account.iban}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{account.devise}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
