/** Écran 89 — Ma tournée de livraison (livreur, mobile). */
import { Route, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardBody, PageHeader, Flag, SyncBadge } from '@/components/ui';
import { DeliveryCard } from '@/components/delivery';
import { deliveriesOfDriver } from '@/data/delivery';

export default function DeliveryRoutePage() {
  const navigate = useNavigate();
  // Mock : livreur connecté (à remplacer par useApp().user.id)
  const driverId = 'drv-1';
  
  const deliveries = deliveriesOfDriver(driverId);

  const completedCount = deliveries.filter(d => d.status === 'livre').length;
  const failedCount = deliveries.filter(d => d.status === 'echec').length;

  return (
    <>
      <PageHeader title="Ma tournée de livraison" subtitle={`Livraisons du ${new Date().toLocaleDateString('fr-FR')}`} />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flag code="TG" />
          <span className="text-sm font-medium text-ink">Togo</span>
        </div>
        <SyncBadge status="synchronise" />
      </div>
      
      {/* KPI du jour */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Card>
          <CardBody className="py-3 text-center">
            <p className="text-2xl font-semibold text-ink">{deliveries.length}</p>
            <p className="text-xs text-ink-subtle">Total</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="py-3 text-center">
            <p className="text-2xl font-semibold text-success">{completedCount}</p>
            <p className="text-xs text-ink-subtle">Livré</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="py-3 text-center">
            <p className="text-2xl font-semibold text-danger">{failedCount}</p>
            <p className="text-xs text-ink-subtle">Échec</p>
          </CardBody>
        </Card>
      </div>

      {/* Carte compacte */}
      <Card className="mb-4 overflow-hidden">
        <div className="flex h-32 items-center justify-center bg-surface-muted text-ink-subtle">
          <div className="text-center">
            <Route size={32} className="mx-auto mb-2 text-ink-muted" />
            <p className="text-sm">Carte de la tournée</p>
            <p className="text-xs">{deliveries.length} points de livraison</p>
          </div>
        </div>
      </Card>

      {/* Liste des livraisons */}
      <div className="space-y-3">
        {deliveries.map((delivery) => (
          <DeliveryCard 
            key={delivery.id} 
            delivery={delivery}
            onClick={() => navigate(`/livreur/preuve/${delivery.id}`)}
          />
        ))}
      </div>

      {deliveries.length === 0 && (
        <div className="py-12 text-center text-ink-subtle">
          <Truck size={48} className="mx-auto mb-4 opacity-30" />
          <p>Aucune livraison pour aujourd'hui</p>
        </div>
      )}
    </>
  );
}
