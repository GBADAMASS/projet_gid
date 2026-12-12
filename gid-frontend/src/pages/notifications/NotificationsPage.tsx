/** Écran 92 — Centre de notifications (mobile). */
import { Bell, Package, Shield, Star } from 'lucide-react';
import { Card, CardBody, PageHeader } from '@/components/ui';

export default function NotificationsPage() {
  const notifications = [
    { id: '1', type: 'livraison', title: 'Votre commande est en route', body: 'LIV-001 sera livrée aujourd\'hui entre 9h et 12h', time: 'Il y a 2h', read: false },
    { id: '2', type: 'sav', title: 'Votre ticket SAV a été mis à jour', body: 'SAV-001 est en cours de réparation', time: 'Hier', read: false },
    { id: '3', type: 'parrainage', title: 'Un parrainage confirmé', body: 'Vous avez gagné 5 000 FCFA', time: 'Il y a 3 jours', read: true },
    { id: '4', type: 'livraison', title: 'Livraison confirmée', body: 'LIV-002 a été livrée avec succès', time: 'Il y a 5 jours', read: true },
  ];

  const iconMap = {
    livraison: Package,
    sav: Shield,
    parrainage: Star,
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle="Centre de notifications" />
      <div className="space-y-2">
        {notifications.map((n) => {
          const Icon = iconMap[n.type as keyof typeof iconMap] || Bell;
          return (
            <Card key={n.id} className={n.read ? 'opacity-60' : ''}>
              <CardBody className="flex gap-3">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${n.read ? 'bg-surface-muted' : 'bg-action/10'}`}>
                  <Icon size={18} className={n.read ? 'text-ink-subtle' : 'text-action'} />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <p className="text-sm font-medium">{n.title}</p>
                    {!n.read && <div className="h-2 w-2 rounded-full bg-action" />}
                  </div>
                  <p className="text-sm text-ink-subtle">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-muted">{n.time}</p>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
      <button className="mt-4 w-full rounded-lg border border-line px-4 py-3 text-sm font-medium">
        Marquer tout comme lu
      </button>
    </>
  );
}
