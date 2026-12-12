/** Écran 89 — Ma tournée de livraison (livreur, mobile) : livraisons du jour du livreur connecté (API). */
import { useCallback } from 'react';
import { Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardBody, Flag, PageHeader } from '@/components/ui';
import { DeliveryCard } from '@/components/delivery';
import { ModuleLPageState } from '@/components/ModuleLPageState';
import { useApp } from '@/context/AppContext';
import { useApiResource } from '@/hooks/useApiResource';
import { deliveryApi } from '@/lib/delivery-api';

export default function DeliveryRoutePage() {
  const navigate = useNavigate();
  const { country } = useApp();
  const { data, loading, error, retry } = useApiResource(useCallback(() => deliveryApi.routeDashboard({}), []));
  const deliveries = data?.deliveries ?? [];
  const kpi = data?.kpi;
  const next = deliveries.find((d) => d.status === 'en_route') ?? deliveries.find((d) => d.status === 'a_livrer');

  return (
    <>
      <PageHeader title="Ma tournée de livraison" subtitle={`Livraisons du ${new Date().toLocaleDateString('fr-FR')}`} />
      <div className="mb-4 flex items-center gap-2">
        <Flag code={country} />
        <span className="text-sm font-medium text-ink">{deliveries.length} livraison(s) aujourd'hui</span>
      </div>

      <ModuleLPageState loading={loading} error={error} onRetry={retry}>
        <>
          <div className="mb-4 grid grid-cols-4 gap-2">
            {[
              ['À livrer', kpi?.a_livrer ?? 0, 'text-ink'],
              ['En route', kpi?.en_route ?? 0, 'text-action'],
              ['Livrées', kpi?.livre ?? 0, 'text-success'],
              ['Échecs', kpi?.echec ?? 0, 'text-danger'],
            ].map(([label, value, tone]) => (
              <Card key={label as string}>
                <CardBody className="px-1 py-3 text-center">
                  <p className={`text-2xl font-semibold ${tone}`}>{value}</p>
                  <p className="text-xs text-ink-subtle">{label}</p>
                </CardBody>
              </Card>
            ))}
          </div>

          {next && (
            <Card className="mb-4 border-action/40">
              <CardBody className="text-sm">
                <p className="font-medium">Prochaine livraison : {next.clientName}</p>
                <p className="text-ink-subtle">{next.address} · prévue à {new Date(next.scheduledAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
              </CardBody>
            </Card>
          )}

          <div className="space-y-3">
            {deliveries.map((delivery) => (
              <DeliveryCard key={delivery.id} delivery={delivery}
                onClick={() => navigate(`/livreur/preuve/${delivery.id}`)} />
            ))}
          </div>

          {deliveries.length === 0 && (
            <div className="py-12 text-center text-ink-subtle">
              <Truck size={48} className="mx-auto mb-4 opacity-30" />
              <p>Aucune livraison pour aujourd'hui</p>
            </div>
          )}
        </>
      </ModuleLPageState>
    </>
  );
}
