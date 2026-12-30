/** Écran QR de paiement du commercial (ENC-07) */
import { useState } from 'react';
import { CommercialQRService } from '@/services';
import type { CommercialQR } from '@/types/enc';
import { Button, Card } from '@/components/ui';

export default function CommercialQRPage() {
  const [qr, setQr] = useState<CommercialQR | null>(null);
  const [expiresHours, setExpiresHours] = useState(24);

  const handleGenerate = async () => {
    try {
      const newQr = await CommercialQRService.generate({
        commercial_id: 'current-user-id',
        expires_hours: expiresHours,
      });
      setQr(newQr);
    } catch (error) {
      console.error('QR generation error:', error);
    }
  };

  const handleDeactivate = async () => {
    if (!qr) return;
    try {
      await CommercialQRService.deactivate(qr.id);
      setQr(null);
    } catch (error) {
      console.error('QR deactivation error:', error);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">QR de paiement</h1>

      <Card>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Durée de validité (heures)</label>
            <input
              type="number"
              className="border rounded p-2 w-full"
              value={expiresHours}
              onChange={(e) => setExpiresHours(Number(e.target.value))}
              min={1}
            />
          </div>
          <Button onClick={handleGenerate}>Générer un QR</Button>
        </div>
      </Card>

      {qr && (
        <Card>
          <div className="text-center space-y-4">
            <div className="bg-white p-4 inline-block rounded border">
              <div className="w-48 h-48 bg-gray-200 flex items-center justify-center">
                <span className="text-gray-500">QR Code</span>
              </div>
            </div>
            <p className="font-mono text-sm">{qr.qr_code}</p>
            <p className="text-sm text-gray-600">
              Expire: {qr.expires_at ? new Date(qr.expires_at).toLocaleString() : 'Jamais'}
            </p>
            <Button onClick={handleDeactivate}>Désactiver</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
