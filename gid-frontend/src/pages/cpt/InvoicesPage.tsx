/* Module CPT - Factures */

import { useState, useEffect } from 'react';
import { invoiceService } from '@/services/cpt';
import type { Invoice } from '@/types/cpt';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    try {
      const data = await invoiceService.list();
      setInvoices(data);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateInvoice = async (id: string) => {
    try {
      await invoiceService.validate(id);
      loadInvoices();
    } catch (error) {
      console.error('Erreur validation facture:', error);
    }
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Factures</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Numéro</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Partenaire</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date facture</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total TTC</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Statut</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {invoices.map((invoice) => (
              <tr key={invoice.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{invoice.numero}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{invoice.invoice_type}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{invoice.partner_id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">{invoice.date_facture}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm tabular-nums">{invoice.total_ttc} FCFA</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    invoice.statut === 'valide' ? 'bg-green-100 text-green-800' :
                    invoice.statut === 'paye' ? 'bg-blue-100 text-blue-800' :
                    invoice.statut === 'brouillon' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {invoice.statut}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {invoice.statut === 'brouillon' && (
                    <button
                      onClick={() => validateInvoice(invoice.id)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      Valider
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
