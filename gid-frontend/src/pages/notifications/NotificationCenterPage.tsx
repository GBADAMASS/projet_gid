/** Écran 92 — Centre de notifications (mobile). */
import { useState } from 'react';
import { BellRing, Calendar, CheckCircle2, Package, UserPlus, Settings, X, Filter } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, Flag, SyncBadge } from '@/components/ui';
import { cn } from '@/lib/cn';

type NotificationType = 'echeances' | 'livraisons' | 'sav' | 'parrainage' | 'systeme';

interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  at: string;
  read: boolean;
}

const TYPE_CONFIG: Record<NotificationType, { label: string; icon: any; color: string }> = {
  echeances: { label: 'Échéances', icon: Calendar, color: 'bg-warning-soft text-warning' },
  livraisons: { label: 'Livraisons', icon: Package, color: 'bg-action-soft text-action' },
  sav: { label: 'SAV', icon: CheckCircle2, color: 'bg-danger-soft text-danger' },
  parrainage: { label: 'Parrainage', icon: UserPlus, color: 'bg-success-soft text-success' },
  systeme: { label: 'Système', icon: BellRing, color: 'bg-surface-muted text-ink-muted' },
};

export default function NotificationCenterPage() {
  const [notifications, setNotifications] = useState<Notification[]>([
    { id: '1', type: 'echeances', title: 'Rappel échéance', body: 'Votre échéance de 25 000 FCFA est due demain.', at: 'Il y a 2h', read: false },
    { id: '2', type: 'livraisons', title: 'Votre commande est en route', body: 'Votre livraison arrive dans environ 30 minutes.', at: 'Il y a 5h', read: false },
    { id: '3', type: 'sav', title: 'Ticket SAV mis à jour', body: 'Votre ticket SAV-001 est passé en diagnostic.', at: 'Hier', read: true },
    { id: '4', type: 'parrainage', title: 'Nouveau parrainage', body: 'Koffi Kodjo a utilisé votre code de parrainage.', at: '2 déc', read: true },
    { id: '5', type: 'echeances', title: 'Échéance payée', body: 'Votre versement de 25 000 FCFA a été validé.', at: '1 déc', read: true },
    { id: '6', type: 'systeme', title: 'Maintenance prévue', body: 'Une maintenance est prévue le 15 déc de 2h à 4h.', at: '30 nov', read: true },
  ]);
  const [showPreferences, setShowPreferences] = useState(false);
  const [filterType, setFilterType] = useState<NotificationType | 'all'>('all');

  const markAsRead = (id: string) => {
    setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const filteredNotifications = filterType === 'all' 
    ? notifications 
    : notifications.filter(n => n.type === filterType);

  const groupedNotifications = filteredNotifications.reduce((acc, n) => {
    if (!acc[n.type]) acc[n.type] = [];
    acc[n.type].push(n);
    return acc;
  }, {} as Record<NotificationType, Notification[]>);

  return (
    <>
      <PageHeader 
        title="Notifications" 
        actions={
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" icon={<Filter size={16} />} onClick={() => setFilterType('all')}>
              Filtrer
            </Button>
            <Button variant="ghost" size="sm" icon={<Settings size={16} />} onClick={() => setShowPreferences(!showPreferences)}>
              Préférences
            </Button>
          </div>
        }
      />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flag code="TG" />
          <span className="text-sm font-medium text-ink">Togo</span>
        </div>
        <SyncBadge status="synchronise" />
      </div>

      {/* Filtres par type */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setFilterType('all')}
          className={cn(
            'shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap',
            filterType === 'all' ? 'bg-action text-white' : 'bg-surface-muted text-ink-subtle'
          )}
        >
          Toutes ({notifications.length})
        </button>
        {Object.entries(TYPE_CONFIG).map(([type, config]) => (
          <button
            key={type}
            onClick={() => setFilterType(type as NotificationType)}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap flex items-center gap-1.5',
              filterType === type ? 'bg-action text-white' : 'bg-surface-muted text-ink-subtle'
            )}
          >
            <config.icon size={12} />
            {config.label}
            {notifications.filter(n => n.type === type && !n.read).length > 0 && (
              <span className="ml-1 rounded-full bg-danger px-1.5 py-0.5 text-[10px] text-white">
                {notifications.filter(n => n.type === type && !n.read).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Actions globales */}
      {unreadCount > 0 && (
        <div className="mb-4 flex justify-between">
          <span className="text-sm text-ink-subtle">{unreadCount} notification(s) non lue(s)</span>
          <Button variant="ghost" size="sm" onClick={markAllAsRead}>
            Tout marquer comme lu
          </Button>
        </div>
      )}

      {/* Préférences */}
      {showPreferences && (
        <Card className="mb-4">
          <CardHeader 
            title="Préférences de notification"
            action={
              <button onClick={() => setShowPreferences(false)} className="text-ink-subtle">
                <X size={20} />
              </button>
            }
          />
          <CardBody className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Canaux de réception</p>
              <div className="space-y-2">
                {[
                  { id: 'sms', label: 'SMS' },
                  { id: 'whatsapp', label: 'WhatsApp' },
                  { id: 'email', label: 'E-mail' },
                  { id: 'push', label: 'Notifications in-app' },
                ].map((channel) => (
                  <div key={channel.id} className="flex items-center justify-between">
                    <span className="text-sm">{channel.label}</span>
                    <button
                      className={cn(
                        'h-6 w-11 rounded-full transition-colors',
                        channel.id !== 'email' ? 'bg-action' : 'bg-line'
                      )}
                    >
                      <span className={cn(
                        'block h-5 w-5 rounded-full bg-white shadow transition-transform',
                        channel.id !== 'email' ? 'translate-x-5' : 'translate-x-0.5'
                      )} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Types de notifications</p>
              <div className="space-y-2">
                {Object.entries(TYPE_CONFIG).map(([type, config]) => (
                  <div key={type} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <config.icon size={14} />
                      <span className="text-sm">{config.label}</span>
                    </div>
                    <button className="h-6 w-11 rounded-full bg-action">
                      <span className="block h-5 w-5 translate-x-5 rounded-full bg-white shadow" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <Button className="w-full">Enregistrer les préférences</Button>
          </CardBody>
        </Card>
      )}

      {/* Notifications groupées */}
      <div className="space-y-4">
        {Object.entries(groupedNotifications).map(([type, notifs]) => {
          const config = TYPE_CONFIG[type as NotificationType];
          const TypeIcon = config.icon;
          
          return (
            <Card key={type}>
              <CardHeader 
                title={config.label}
                action={<Badge tone="neutral">{notifs.length}</Badge>}
              />
              <CardBody className="divide-y divide-line">
                {notifs.map((n) => (
                  <div 
                    key={n.id}
                    onClick={() => markAsRead(n.id)}
                    className={cn(
                      'flex gap-3 px-0 py-3 cursor-pointer transition-colors',
                      !n.read && 'bg-action-soft/40'
                    )}
                  >
                    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', config.color)}>
                      <TypeIcon size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn('text-sm font-semibold', !n.read && 'text-ink')}>{n.title}</p>
                        {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-action" />}
                      </div>
                      <p className="text-sm text-ink-muted">{n.body}</p>
                      <p className="mt-1 text-xs text-ink-subtle">{n.at}</p>
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          );
        })}
      </div>

      {filteredNotifications.length === 0 && (
        <Card>
          <CardBody className="py-8 text-center">
            <BellRing size={32} className="mx-auto mb-2 text-ink-subtle" />
            <p className="text-sm text-ink-subtle">Aucune notification</p>
          </CardBody>
        </Card>
      )}
    </>
  );
}
