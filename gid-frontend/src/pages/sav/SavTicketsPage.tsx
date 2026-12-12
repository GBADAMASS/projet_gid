/** Écran 93 — Tickets SAV (web 1440). */
import { useState } from 'react';
import { MoreHorizontal, User, ArrowLeft, Clock, Wrench, CheckCircle2, RefreshCw, Paperclip } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, PageHeader, DataTable } from '@/components/ui';
import { SavStatusBadge, SavPriorityBadge, SavCategoryBadge, SavTimeline, WarrantyBadge, SavOverdueAlert } from '@/components/sav';
import { SAV_TICKETS, actionsOfTicket, ticketStats, updateTicketStatus, addAction, SAV_CATEGORY_LABELS, SAV_ACTION_LABELS, daysOpen, type SavTicketStatus } from '@/data/sav';
import { SavValidator } from '@/validators';
import { AuditService } from '@/services/audit';
import { cn } from '@/lib/cn';

export default function SavTicketsPage() {
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterCountry, setFilterCountry] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [actionType, setActionType] = useState<string>('message');
  const [actionNote, setActionNote] = useState('');

  const stats = ticketStats();

  const filteredTickets = SAV_TICKETS.filter(t => {
    if (filterStatus && t.status !== filterStatus) return false;
    if (filterCountry && filterCountry !== 'ALL' && (t.countryCode || t.country) !== filterCountry) return false;
    if (filterCategory && t.category !== filterCategory) return false;
    return true;
  });

  const currentTicket = selectedTicket ? SAV_TICKETS.find(t => t.id === selectedTicket) : null;
  const currentActions = currentTicket ? actionsOfTicket(currentTicket.id) : [];

  const handleAddAction = () => {
    if (!currentTicket || !actionNote.trim()) return;
    
    // Validation
    const validation = SavValidator.validateAddAction({
      type: actionType,
      note: actionNote,
    });
    
    if (!validation.valid) {
      alert(validation.errors.join('\n'));
      return;
    }
    
    try {
      addAction(currentTicket.id, {
        type: actionType as any,
        note: actionNote,
        userId: 'agent-1', // TODO: Utiliser useApp().user.id
        userName: 'Agent SAV', // TODO: Utiliser useApp().user.name
      });
      
      // Audit trail
      AuditService.log({
        entityId: currentTicket.id,
        entityType: 'sav_ticket',
        action: 'comment',
        userId: 'agent-1',
        userName: 'Agent SAV',
        field: 'action',
        newValue: actionType,
      });
      
      setActionNote('');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Une erreur est survenue');
    }
  };

  const handleUpdateStatus = (status: SavTicketStatus) => {
    if (!currentTicket) return;
    
    // Validation de la transition
    const validation = SavValidator.validateStatusTransition(currentTicket.status, status);
    
    if (!validation.valid) {
      alert(validation.errors.join('\n'));
      return;
    }
    
    try {
      updateTicketStatus(currentTicket.id, status, 'agent-1'); // TODO: Utiliser useApp().user.id
      
      // Audit trail
      AuditService.log({
        entityId: currentTicket.id,
        entityType: 'sav_ticket',
        action: 'status_change',
        userId: 'agent-1',
        userName: 'Agent SAV',
        field: 'status',
        oldValue: currentTicket.status,
        newValue: status,
        reason: 'Changement de statut manuel',
      });
      
      setSelectedTicket(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Une erreur est survenue');
    }
  };

  return (
    <>
      {!currentTicket ? (
        <>
          <PageHeader title="Tickets SAV" subtitle="Gestion des tickets SAV" />
          
          {/* KPI */}
          <div className="mb-4 grid grid-cols-4 gap-3">
            <Card>
              <CardBody className="py-3 text-center">
                <p className="text-2xl font-semibold text-ink">{stats.total}</p>
                <p className="text-xs text-ink-subtle">Total</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="py-3 text-center">
                <p className="text-2xl font-semibold text-info">{stats.ouvert + stats.diagnostic + stats.en_reparation + stats.echange}</p>
                <p className="text-xs text-ink-subtle">Ouverts</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="py-3 text-center">
                <p className="text-2xl font-semibold text-success">{stats.clos}</p>
                <p className="text-xs text-ink-subtle">Clos</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody className="py-3 text-center">
                <p className="text-2xl font-semibold text-danger">{stats.overdue}</p>
                <p className="text-xs text-ink-subtle">En retard</p>
              </CardBody>
            </Card>
          </div>

          {/* Filtres */}
          <div className="mb-4 flex gap-2">
            <select 
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-lg border border-line px-3 py-2 text-sm"
            >
              <option value="">Tous les statuts</option>
              <option value="ouvert">Ouvert</option>
              <option value="diagnostic">Diagnostic</option>
              <option value="en_reparation">En réparation</option>
              <option value="echange">Échange</option>
              <option value="clos">Clos</option>
            </select>
            <select 
              value={filterCountry}
              onChange={(e) => setFilterCountry(e.target.value)}
              className="rounded-lg border border-line px-3 py-2 text-sm"
            >
              <option value="">Tous les pays</option>
              <option value="TG">Togo</option>
              <option value="NE">Niger</option>
              <option value="ML">Mali</option>
              <option value="ALL">Consolidé</option>
            </select>
            <select 
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-lg border border-line px-3 py-2 text-sm"
            >
              <option value="">Toutes catégories</option>
              {Object.entries(SAV_CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          <Card>
            <CardBody>
              <DataTable
                columns={[
                  { 
                    header: 'Réf', 
                    key: 'ref',
                    render: (t) => t.ref,
                  },
                  { 
                    header: 'Client', 
                    key: 'client',
                    render: (t) => (
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted">
                          <User size={14} />
                        </div>
                        <div>
                          <span>{t.clientName}</span>
                          <p className="text-xs text-ink-subtle">{t.clientPhone}</p>
                        </div>
                      </div>
                    ),
                  },
                  { 
                    header: 'Numéro de série', 
                    key: 'serial',
                    render: (t) => <span className="font-mono text-sm">{t.serialValue}</span>,
                  },
                  { 
                    header: 'Article', 
                    key: 'item',
                    render: (t) => t.itemName,
                  },
                  { 
                    header: 'Catégorie', 
                    key: 'category',
                    render: (t) => <SavCategoryBadge category={t.category} />,
                  },
                  { 
                    header: 'Statut', 
                    key: 'status',
                    render: (t) => <SavStatusBadge status={t.status} />,
                  },
                  { 
                    header: 'Priorité', 
                    key: 'priority',
                    render: (t) => <SavPriorityBadge priority={t.priority} />,
                  },
                  { 
                    header: 'Délai', 
                    key: 'delay',
                    render: (t) => {
                      const days = daysOpen(t);
                      return (
                        <span className={cn(
                          'text-sm',
                          days > 7 && t.status !== 'clos' ? 'font-medium text-warning-ink' : 'text-ink-muted'
                        )}>
                          {days}j
                        </span>
                      );
                    },
                  },
                  { 
                    header: 'Actions', 
                    key: 'actions',
                    render: (t) => (
                      <div className="flex gap-1">
                        <Button size="sm" variant="secondary" onClick={() => setSelectedTicket(t.id)}>Voir</Button>
                        <Button size="sm" variant="secondary" icon={<MoreHorizontal size={14} />} />
                      </div>
                    ),
                  },
                ]}
                rows={filteredTickets}
                rowKey={(t) => t.id}
              />
            </CardBody>
          </Card>
        </>
      ) : (
        <>
          <PageHeader 
            title={`Ticket ${currentTicket.ref}`}
            subtitle="Détail du ticket SAV"
            actions={
              <Button variant="secondary" onClick={() => setSelectedTicket(null)}>
                <ArrowLeft size={16} className="mr-2" />
                Retour
              </Button>
            }
          />

          <SavOverdueAlert ticket={currentTicket} />

          <div className="mt-4 grid grid-cols-3 gap-4">
            {/* Colonne principale - Infos ticket */}
            <div className="col-span-2 space-y-4">
              {/* Info client et article */}
              <Card>
                <CardHeader title="Informations" />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-ink-subtle">Client</p>
                      <p className="text-sm font-medium">{currentTicket.clientName}</p>
                      <p className="text-xs text-ink-subtle">{currentTicket.clientPhone}</p>
                    </div>
                    <div>
                      <p className="text-sm text-ink-subtle">Article</p>
                      <p className="text-sm font-medium">{currentTicket.itemName}</p>
                      <p className="text-xs text-ink-subtle">S/N: <span className="font-mono">{currentTicket.serialValue}</span></p>
                    </div>
                  </div>
                  <div className="border-t border-line pt-4">
                    <p className="text-sm text-ink-subtle">Description du problème</p>
                    <p className="text-sm">{currentTicket.description}</p>
                  </div>
                  {currentTicket.diagnosis && (
                    <div className="border-t border-line pt-4">
                      <p className="text-sm text-ink-subtle">Diagnostic</p>
                      <p className="text-sm">{currentTicket.diagnosis}</p>
                    </div>
                  )}
                  {currentTicket.resolution && (
                    <div className="border-t border-line pt-4">
                      <p className="text-sm text-ink-subtle">Résolution</p>
                      <p className="text-sm">{currentTicket.resolution}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-sm text-ink-subtle">Catégorie</p>
                      <SavCategoryBadge category={currentTicket.category} />
                    </div>
                    <div>
                      <p className="text-sm text-ink-subtle">Statut</p>
                      <SavStatusBadge status={currentTicket.status} />
                    </div>
                    <div>
                      <p className="text-sm text-ink-subtle">Priorité</p>
                      <SavPriorityBadge priority={currentTicket.priority} />
                    </div>
                  </div>
                  <WarrantyBadge warranty={currentTicket.warranty} warrantyEnd={currentTicket.warrantyEnd} />
                </CardBody>
              </Card>

              {/* Historique des actions */}
              <Card>
                <CardHeader title="Historique des actions" />
                <CardBody>
                  <SavTimeline actions={currentActions} />
                </CardBody>
              </Card>

              {/* Ajouter une action */}
              <Card>
                <CardHeader title="Ajouter une action" />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1 block text-sm font-medium">Type d'action</label>
                      <select 
                        value={actionType}
                        onChange={(e) => setActionType(e.target.value)}
                        className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                      >
                        {Object.entries(SAV_ACTION_LABELS).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Note</label>
                      <input 
                        className="w-full rounded-lg border border-line px-3 py-2 text-sm" 
                        placeholder="Description de l'action..."
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={handleAddAction} disabled={!actionNote.trim()}>Enregistrer</Button>
                    <Button variant="secondary" icon={<Paperclip size={16} />}>Pièce jointe</Button>
                  </div>
                </CardBody>
              </Card>
            </div>

            {/* Colonne latérale - Actions rapides */}
            <div className="space-y-4">
              <Card>
                <CardHeader title="Actions rapides" />
                <CardBody className="space-y-2">
                  <Button className="w-full" variant="secondary" onClick={() => handleUpdateStatus('diagnostic')} disabled={currentTicket.status === 'diagnostic'}>
                    <Clock size={16} className="mr-2" />
                    Passer en diagnostic
                  </Button>
                  <Button className="w-full" variant="secondary" onClick={() => handleUpdateStatus('en_reparation')} disabled={currentTicket.status === 'en_reparation'}>
                    <Wrench size={16} className="mr-2" />
                    Démarrer réparation
                  </Button>
                  <Button className="w-full" variant="secondary" onClick={() => handleUpdateStatus('echange')} disabled={currentTicket.status === 'echange'}>
                    <RefreshCw size={16} className="mr-2" />
                    Proposer échange
                  </Button>
                  <Button className="w-full" variant="secondary" onClick={() => handleUpdateStatus('clos')} disabled={currentTicket.status === 'clos'}>
                    <CheckCircle2 size={16} className="mr-2" />
                    Clôturer le ticket
                  </Button>
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Statistiques" />
                <CardBody className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-ink-subtle">Ouvert depuis</span>
                    <span className="text-sm font-medium">{daysOpen(currentTicket)} jours</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-ink-subtle">Nombre d'actions</span>
                    <span className="text-sm font-medium">{currentActions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-ink-subtle">Pays</span>
                    <span className="text-sm font-medium">
                      {(currentTicket.countryCode || currentTicket.country) === 'TG' ? 'Togo' : (currentTicket.countryCode || currentTicket.country) === 'NE' ? 'Niger' : 'Mali'}
                    </span>
                  </div>
                  {currentTicket.assignedToName && (
                    <div className="flex justify-between">
                      <span className="text-sm text-ink-subtle">Assigné à</span>
                      <span className="text-sm font-medium">{currentTicket.assignedToName}</span>
                    </div>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}
