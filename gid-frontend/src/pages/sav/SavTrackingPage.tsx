/** Écran 91 — Suivi de ma commande et SAV (client, mobile). */
import { useState } from 'react';
import { CheckCircle, Package, Truck, Wrench, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, Flag, SyncBadge } from '@/components/ui';
import { SavStatusBadge, WarrantyBadge, SavTicketForm } from '@/components/sav';
import { SAV_TICKETS, SAV_STATUS_LABELS, createTicket } from '@/data/sav';
import { SavValidator } from '@/validators';
import { AuditService } from '@/services/audit';
import { cn } from '@/lib/cn';

type DeliveryStep = 'validee' | 'preparee' | 'en_livraison' | 'livree' | 'sav';

interface Step {
  id: DeliveryStep;
  label: string;
  date?: string;
  icon: any;
  status: 'completed' | 'current' | 'pending';
}

export default function SavTrackingPage() {
  const navigate = useNavigate();
  const [showTicketForm, setShowTicketForm] = useState(false);
  
  // Mock : client connecté (à remplacer par useApp().user.id)
  const clientId = 'cl-1';
  
  // Récupérer les tickets SAV du client
  const clientTickets = SAV_TICKETS.filter(t => t.clientId === clientId && t.status !== 'clos');
  const closedTickets = SAV_TICKETS.filter(t => t.clientId === clientId && t.status === 'clos');
  
  // Mock : commande/livraison récente
  const order = {
    ref: 'PUR-2026-001',
    article: 'Samsung Galaxy A54 128GB Noir',
    serial: 'SN3567000001',
    warrantyEnd: '11 déc 2027',
    hasWarranty: true,
    serialId: 'sn-it-tg-phone-0',
    itemId: 'it-tg-phone',
  };

  const steps: Step[] = [
    { id: 'validee', label: 'Commande validée', date: '10 déc 2026', icon: CheckCircle, status: 'completed' },
    { id: 'preparee', label: 'Préparée en stock', date: '10 déc 2026', icon: Package, status: 'completed' },
    { id: 'en_livraison', label: 'En livraison', date: '11 déc 2026', icon: Truck, status: 'completed' },
    { id: 'livree', label: 'Livré', date: '11 déc 2026', icon: CheckCircle, status: 'completed' },
    { id: 'sav', label: 'SAV', icon: Wrench, status: clientTickets.length > 0 ? 'current' : 'pending' },
  ];

  const handleReportProblem = () => {
    setShowTicketForm(true);
  };

  const handleSubmitTicket = (data: { category: any; description: string; photos?: string[] }) => {
    // Validation
    const validation = SavValidator.validateCreate({
      serialNumberId: order.serialId,
      category: data.category,
      description: data.description,
      clientId,
    });
    
    if (!validation.valid) {
      alert(validation.errors.join('\n'));
      return;
    }
    
    try {
      const ticket = createTicket({
        clientId,
        clientName: 'Kossi Amegbor',
        clientPhone: '+228 90 11 22 33',
        countryCode: 'TG',
        serialNumberId: order.serialId,
        serialValue: order.serial,
        itemId: order.itemId,
        itemName: order.article,
        category: data.category,
        description: data.description,
        photos: data.photos,
      });
      
      // Audit trail
      AuditService.log({
        entityId: ticket.id,
        entityType: 'sav_ticket',
        action: 'create',
        userId: clientId,
        userName: 'Kossi Amegbor',
        field: 'status',
        newValue: 'ouvert',
      });
      
      setShowTicketForm(false);
      navigate('/client/sav/suivi'); // Rafraîchir la page
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Une erreur est survenue');
    }
  };

  if (showTicketForm) {
    return (
      <>
        <PageHeader title="Signaler un problème" subtitle="Créer un ticket SAV" />
        <Card>
          <CardBody>
            <SavTicketForm 
              onSubmit={handleSubmitTicket}
              serialValue={order.serial}
              itemName={order.article}
              clientName="Kossi Amegbor"
            />
          </CardBody>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Ma commande" subtitle={`Suivi de livraison et SAV · ${order.ref}`} />
      
      {/* Pays courant */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flag code="TG" />
          <span className="text-sm font-medium text-ink">Togo</span>
        </div>
        <SyncBadge status="synchronise" />
      </div>
      
      {/* Étapes de livraison */}
      <Card className="mb-4">
        <CardHeader title="Suivi de livraison" />
        <CardBody>
          <div className="space-y-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isLast = index === steps.length - 1;
              
              return (
                <div key={step.id} className="relative">
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                      step.status === 'completed' ? 'bg-success-soft text-success' :
                      step.status === 'current' ? 'bg-action-soft text-action' :
                      'bg-surface-muted text-ink-subtle'
                    )}>
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn(
                        'text-sm font-medium',
                        step.status === 'pending' && 'text-ink-subtle'
                      )}>
                        {step.label}
                      </p>
                      {step.date && (
                        <p className="text-xs text-ink-subtle">{step.date}</p>
                      )}
                    </div>
                  </div>
                  {!isLast && (
                    <div className={cn(
                      'absolute left-4 top-8 h-8 w-0.5',
                      step.status === 'completed' ? 'bg-success-soft' : 'bg-line'
                    )} />
                  )}
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {/* Info article et garantie */}
      <Card className="mb-4">
        <CardHeader title="Informations article" />
        <CardBody className="space-y-3">
          <div>
            <p className="text-sm font-medium">{order.article}</p>
            <p className="text-xs text-ink-subtle">Réf: {order.ref}</p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="mb-1 text-sm text-ink-subtle">Numéro de série</p>
            <p className="font-mono text-sm">{order.serial}</p>
          </div>
          <WarrantyBadge warranty={order.hasWarranty} warrantyEnd={order.warrantyEnd} />
        </CardBody>
      </Card>

      {/* Tickets SAV ouverts */}
      {clientTickets.length > 0 && (
        <Card className="mb-4">
          <CardHeader 
            title="Tickets SAV en cours"
            action={<Badge tone="warning">{clientTickets.length}</Badge>}
          />
          <CardBody className="space-y-2">
            {clientTickets.map((ticket) => (
              <div key={ticket.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{ticket.ref}</p>
                  <p className="text-xs text-ink-subtle">{ticket.category} · {new Date(ticket.openedAt).toLocaleDateString('fr-FR')}</p>
                </div>
                <SavStatusBadge status={ticket.status} />
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* Historique tickets clos */}
      {closedTickets.length > 0 && (
        <Card className="mb-4">
          <CardHeader title="Historique SAV" />
          <CardBody className="space-y-2">
            {closedTickets.slice(0, 3).map((ticket) => (
              <div key={ticket.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{ticket.ref}</p>
                  <p className="text-xs text-ink-subtle">{ticket.category} · Clos</p>
                </div>
                <Badge tone="success">{SAV_STATUS_LABELS.clos}</Badge>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* Bouton signaler problème */}
      <Button 
        className="w-full" 
        variant={order.hasWarranty ? 'primary' : 'secondary'}
        onClick={handleReportProblem}
      >
        <AlertTriangle size={16} className="mr-2" />
        Signaler un problème
      </Button>
      {!order.hasWarranty && (
        <p className="mt-2 text-center text-xs text-ink-subtle">
          Votre appareil est hors garantie. Les frais de réparation s'appliqueront.
        </p>
      )}
    </>
  );
}
