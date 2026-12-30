/** Écran de validation des versements pour comptable (ENC-08) */
import { useState } from 'react';
import { PaymentService } from '@/services';
import type { Payment } from '@/types/enc';
import { Button, Card } from '@/components/ui';

export default function PaymentValidationPage() {
  const [payments] = useState<Payment[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [reason, setReason] = useState('');

  const handleValidate = async (paymentId: string) => {
    try {
      await PaymentService.validate(paymentId);
    } catch (error) {
      console.error('Validation error:', error);
    }
  };

  const handleReject = async (paymentId: string) => {
    if (!reason.trim()) {
      alert('Le motif du rejet est obligatoire');
      return;
    }
    try {
      await PaymentService.reject(paymentId, reason);
      setReason('');
    } catch (error) {
      console.error('Rejection error:', error);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Validation des versements</h1>

      <Card>
        <div className="space-y-3">
          {payments.map(payment => (
            <div key={payment.id} className="border-b pb-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold">{payment.receipt_number || 'En attente'}</p>
                  <p className="text-sm text-gray-600">{payment.amount} FCFA - {payment.mode}</p>
                  <p className="text-xs text-gray-500">{new Date(payment.created_at).toLocaleString()}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs ${
                  payment.status === 'validated' ? 'bg-green-100 text-green-800' :
                  payment.status === 'rejected' ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'
                }`}>
                  {payment.status}
                </span>
              </div>
              {payment.status === 'declared' && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => handleValidate(payment.id)}>Valider</Button>
                  <Button size="sm" onClick={() => setSelectedPayment(payment)}>Rejeter</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {selectedPayment && (
        <Card>
          <h3 className="font-semibold mb-2">Rejeter le versement</h3>
          <textarea
            className="w-full border rounded p-2"
            placeholder="Motif du rejet (obligatoire)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <Button onClick={() => handleReject(selectedPayment.id)}>Confirmer le rejet</Button>
            <Button onClick={() => setSelectedPayment(null)}>Annuler</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
