import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { BackofficeLayout } from '@/components/layout/BackofficeLayout';
import { DevToolbar } from '@/components/layout/DevToolbar';
import { DossierGate } from '@/components/layout/DossierGate';
import { MobileAppLayout } from '@/components/layout/MobileAppLayout';
import { RequireRole } from '@/components/layout/RequireRole';
import { installmentRoutes } from '@/features/installments/routes';
import type { Role } from '@/types/domain';
import { PROSPECTION_ROUTES } from '@/modules/prospection/routes';

const p = (f: () => Promise<{ default: React.ComponentType }>) => lazy(f);

// Accès
const Splash = p(() => import('@/pages/auth/SplashPage'));
const Country = p(() => import('@/pages/auth/CountryPage'));
const Register = p(() => import('@/pages/auth/RegisterPhonePage'));
const Otp = p(() => import('@/pages/auth/OtpPage'));
const LinkDossier = p(() => import('@/pages/auth/LinkDossierPage'));
const Password = p(() => import('@/pages/auth/PasswordPage'));
const Login = p(() => import('@/pages/auth/LoginPage'));
const Forgot = p(() => import('@/pages/auth/ForgotPasswordPage'));
// Client
const Catalogue = p(() => import('@/pages/client/CataloguePage'));
const Product = p(() => import('@/pages/client/ProductDetailPage'));
const Wallet = p(() => import('@/pages/client/WalletPage'));
const History = p(() => import('@/pages/client/HistoryPage'));
const Receipt = p(() => import('@/pages/client/ReceiptPage'));
const Recap = p(() => import('@/pages/client/MonthlyRecapPage'));
const Profile = p(() => import('@/pages/client/ProfilePage'));
const MobileMoney = p(() => import('@/pages/client/MobileMoneyPage'));
const Reminders = p(() => import('@/pages/client/RemindersPage'));
// Agent
const Day = p(() => import('@/pages/agent/DayPage'));
const AgentClients = p(() => import('@/pages/agent/ClientsPage'));
const AgentClient = p(() => import('@/pages/agent/ClientDetailPage'));
const NewClient = p(() => import('@/pages/agent/NewClientPage'));
const Article = p(() => import('@/pages/agent/ArticlePage'));
const Payment = p(() => import('@/pages/agent/PaymentPage'));
const AgentOps = p(() => import('@/pages/agent/OperationsPage'));
const Visits = p(() => import('@/pages/agent/VisitsPage'));
const Closing = p(() => import('@/pages/agent/ClosingPage'));
const CollectInstallment = p(() => import('@/pages/agent/CollectInstallmentPage'));
const LateRound = p(() => import('@/pages/agent/LateRoundPage'));
// Comptabilité
const Centre = p(() => import('@/pages/compta/CentrePage'));
const Decision = p(() => import('@/pages/compta/DecisionPage'));
const Journal = p(() => import('@/pages/compta/JournalPage'));
const Reconciliation = p(() => import('@/pages/compta/ReconciliationPage'));
const Analysis = p(() => import('@/pages/compta/AnalysisPage'));
const Aging = p(() => import('@/pages/compta/AgingPage'));
const Outstanding = p(() => import('@/pages/compta/OutstandingPage'));
const ScheduleDetail = p(() => import('@/pages/compta/ScheduleDetailPage'));
const RecoveryQueue = p(() => import('@/pages/compta/RecoveryQueuePage'));
const RecoveryCase = p(() => import('@/pages/compta/RecoveryCasePage'));
const Commissions = p(() => import('@/pages/compta/CommissionsPage'));
// Supervision
const Supervision = p(() => import('@/pages/supervision/SupervisionPage'));
const Unvisited = p(() => import('@/pages/supervision/UnvisitedPage'));
const Activity = p(() => import('@/pages/supervision/ActivityPage'));
// Direction & partagés
const Dashboard = p(() => import('@/pages/direction/DashboardPage'));
const Revenue = p(() => import('@/pages/direction/RevenuePage'));
const Performance = p(() => import('@/pages/direction/PerformancePage'));
const Products = p(() => import('@/pages/direction/ProductsPage'));
const OperationsLog = p(() => import('@/pages/shared/OperationsLogPage'));
const Alerts = p(() => import('@/pages/shared/AlertsPage'));
const Reports = p(() => import('@/pages/shared/ReportsPage'));
// Stock — module M (assistant 5)
const StockDashboard = p(() => import('@/pages/stock/StockDashboardPage'));
const StockItems = p(() => import('@/pages/stock/StockItemsPage'));
const StockItemDetail = p(() => import('@/pages/stock/StockItemDetailPage'));
const StockWarehouses = p(() => import('@/pages/stock/StockWarehousesPage'));
const StockMovements = p(() => import('@/pages/stock/StockMovementsPage'));
const StockTransfers = p(() => import('@/pages/stock/StockTransfersPage'));
const StockPurchaseOrders = p(() => import('@/pages/stock/StockPurchaseOrdersPage'));
const StockInventories = p(() => import('@/pages/stock/StockInventoriesPage'));
// Administration & sécurité
const Catalog = p(() => import('@/pages/admin/CatalogPage'));
const PaymentPlans = p(() => import('@/pages/admin/PaymentPlansPage'));
const ClientsAdmin = p(() => import('@/pages/admin/ClientsAdminPage'));
const ClientFile = p(() => import('@/pages/admin/ClientFilePage'));
const Users = p(() => import('@/pages/admin/UsersPage'));
const Assignments = p(() => import('@/pages/admin/AssignmentsPage'));
const Settings = p(() => import('@/pages/admin/SettingsPage'));
const Audit = p(() => import('@/pages/securite/AuditPage'));
const Backups = p(() => import('@/pages/securite/BackupsPage'));
const Roles = p(() => import('@/pages/securite/RolesPage'));
const Devices = p(() => import('@/pages/securite/DevicesPage'));
const AccountSecurity = p(() => import('@/pages/securite/AccountSecurityPage'));
const ScreenIndex = p(() => import('@/pages/ScreenIndexPage'));
const NotFound = p(() => import('@/pages/NotFoundPage'));

const BO: Role[] = ['comptable', 'superviseur', 'direction', 'admin'];
// Assistant 6 — stock terrain, livraison, SAV
const InventoryCount = p(() => import('@/pages/stock/InventoryCountPage'));
const StockReception = p(() => import('@/pages/stock/StockReceptionPage'));
const DeliveryRoute = p(() => import('@/pages/delivery/DeliveryRoutePage'));
const DeliveryProof = p(() => import('@/pages/delivery/DeliveryProofPage'));
const SavTracking = p(() => import('@/pages/sav/SavTrackingPage'));
const SavTickets = p(() => import('@/pages/sav/SavTicketsPage'));
const SavTicketCreate = p(() => import('@/pages/sav/SavTicketCreatePage'));
const CommercialTrace = p(() => import('@/pages/supervision/CommercialTracePage'));
const NotificationCenter = p(() => import('@/pages/notifications/NotificationCenterPage'));
// Module REC — Relances et recouvrement (Assistant BRICE)
const ReminderRules = p(() => import('@/pages/rec/ReminderRulesPage'));
const OverdueCases = p(() => import('@/pages/rec/OverdueCasesPage'));
const PaymentPromises = p(() => import('@/pages/rec/PaymentPromisesPage'));
const Claims = p(() => import('@/pages/rec/ClaimsPage'));
const Penalties = p(() => import('@/pages/rec/PenaltiesPage'));
// Module CPT — Comptabilité complète (Assistant BRICE)
const Accounts = p(() => import('@/pages/cpt/AccountsPage'));
const Journals = p(() => import('@/pages/cpt/JournalsPage'));
const Moves = p(() => import('@/pages/cpt/MovesPage'));
const Invoices = p(() => import('@/pages/cpt/InvoicesPage'));
const Taxes = p(() => import('@/pages/cpt/TaxesPage'));
const FiscalYears = p(() => import('@/pages/cpt/FiscalYearsPage'));
const Partners = p(() => import('@/pages/cpt/PartnersPage'));
const PaymentBatches = p(() => import('@/pages/cpt/PaymentBatchesPage'));
const Budgets = p(() => import('@/pages/cpt/BudgetsPage'));
const Assets = p(() => import('@/pages/cpt/AssetsPage'));
const BankAccounts = p(() => import('@/pages/cpt/BankAccountsPage'));
const Reconciliations = p(() => import('@/pages/cpt/ReconciliationsPage'));
// Module RH — Ressources humaines (Assistant BRICE)
const Employees = p(() => import('@/pages/rh/EmployeesPage'));
const LeaveRequests = p(() => import('@/pages/rh/LeaveRequestsPage'));
const OrgUnits = p(() => import('@/pages/rh/OrgUnitsPage'));
const Positions = p(() => import('@/pages/rh/PositionsPage'));
const Contracts = p(() => import('@/pages/rh/ContractsPage'));
const PayrollRuns = p(() => import('@/pages/rh/PayrollRunsPage'));
const CareerEvents = p(() => import('@/pages/rh/CareerEventsPage'));

const g = (roles: Role[], el: ReactNode) => <RequireRole roles={roles}>{el}</RequireRole>;

// Assistant 6 roles
const MAGASINIER: Role[] = ['magasinier'];
const LIVREUR: Role[] = ['livreur'];

export default function App() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-ink-subtle">Chargement…</div>}>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/pays" element={<Country />} />
        <Route path="/inscription" element={<Register />} />
        <Route path="/verification" element={<Otp />} />
        <Route path="/rattachement" element={<LinkDossier />} />
        <Route path="/mot-de-passe" element={<Password />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/mot-de-passe-oublie" element={<Forgot />} />
        <Route path="/ecrans" element={<ScreenIndex />} />

        <Route path="/client" element={g(['client'], <MobileAppLayout kind="client" />)}>
          <Route path="catalogue" element={<Catalogue />} />
          <Route path="produit/:id" element={<Product />} />
          <Route path="portefeuille" element={<DossierGate><Wallet /></DossierGate>} />
          <Route path="historique" element={<DossierGate><History /></DossierGate>} />
          <Route path="recus/:id" element={<DossierGate><Receipt /></DossierGate>} />
          <Route path="notifications" element={<NotificationCenter />} />
          <Route path="sav/suivi" element={<SavTracking />} />
          <Route path="sav/nouveau" element={<SavTicketCreate />} />
          <Route path="recapitulatif" element={<DossierGate><Recap /></DossierGate>} />
          <Route path="profil" element={<DossierGate><Profile /></DossierGate>} />
          <Route path="echeances/payer" element={<DossierGate><MobileMoney /></DossierGate>} />
          <Route path="rappels" element={<DossierGate><Reminders /></DossierGate>} />
          {installmentRoutes}
        </Route>

        <Route path="/agent" element={g(['agent'], <MobileAppLayout kind="agent" />)}>
          <Route index element={<Day />} />
          <Route path="clients" element={<AgentClients />} />
          <Route path="clients/nouveau" element={<NewClient />} />
          <Route path="clients/:id" element={<AgentClient />} />
          <Route path="vente/article" element={<Article />} />
          <Route path="paiement" element={<Payment />} />
          <Route path="operations" element={<AgentOps />} />
          <Route path="visites" element={<Visits />} />
          <Route path="cloture" element={<Closing />} />
          <Route path="echeances/encaisser" element={<CollectInstallment />} />
          <Route path="retards" element={<LateRound />} />
        </Route>

        {/* Assistant 6 - Magasinier */}
        <Route path="/magasinier" element={g(MAGASINIER, <MobileAppLayout kind="magasinier" />)}>
          <Route index element={<InventoryCount />} />
          <Route path="inventaire" element={<InventoryCount />} />
          <Route path="reception" element={<StockReception />} />
        </Route>

        {/* Assistant 6 - Livreur */}
        <Route path="/livreur" element={g(LIVREUR, <MobileAppLayout kind="livreur" />)}>
          <Route index element={<DeliveryRoute />} />
          <Route path="tournee" element={<DeliveryRoute />} />
          <Route path="preuve/:id" element={<DeliveryProof />} />
        </Route>

        <Route element={<BackofficeLayout />}>
          <Route path="/compta" element={g(['comptable'], <Centre />)} />
          <Route path="/compta/operations/:id" element={g(['comptable'], <Decision />)} />
          <Route path="/compta/journal" element={g(['comptable', 'direction', 'admin'], <Journal />)} />
          <Route path="/compta/rapprochement" element={g(['comptable'], <Reconciliation />)} />
          <Route path="/compta/analyse" element={g(['comptable', 'direction', 'admin'], <Analysis />)} />
          <Route path="/compta/retards" element={g(['comptable', 'superviseur', 'direction', 'admin'], <Aging />)} />
          <Route path="/compta/encours-echeances" element={g(['comptable', 'direction', 'admin'], <Outstanding />)} />
          <Route path="/compta/echeanciers/:id" element={g(['comptable', 'direction', 'admin'], <ScheduleDetail />)} />
          <Route path="/compta/recouvrement" element={g(['comptable', 'superviseur', 'direction', 'admin'], <RecoveryQueue />)} />
          <Route path="/compta/recouvrement/:id" element={g(['comptable', 'superviseur', 'direction', 'admin'], <RecoveryCase />)} />
          <Route path="/compta/commissions" element={g(['comptable', 'superviseur', 'direction', 'admin'], <Commissions />)} />
          <Route path="/supervision" element={g(['superviseur', 'direction', 'admin'], <Supervision />)} />
          <Route path="/supervision/non-visites" element={g(['superviseur', 'direction', 'admin'], <Unvisited />)} />
          <Route path="/supervision/activite" element={g(['superviseur', 'admin'], <Activity />)} />
          <Route path="/supervision/commerciaux" element={g(['superviseur', 'direction', 'admin'], <CommercialTrace />)} />
          <Route path="/direction" element={g(['direction', 'admin'], <Dashboard />)} />
          <Route path="/direction/recettes" element={g(['direction', 'admin'], <Revenue />)} />
          <Route path="/direction/performances" element={g(['direction', 'admin'], <Performance />)} />
          <Route path="/direction/produits" element={g(['direction', 'admin'], <Products />)} />
          <Route path="/operations" element={g(BO, <OperationsLog />)} />
          <Route path="/alertes" element={g(['direction', 'superviseur', 'admin'], <Alerts />)} />
          <Route path="/rapports" element={g(['direction', 'comptable', 'admin'], <Reports />)} />
          <Route path="/admin/catalogue" element={g(['admin'], <Catalog />)} />
          <Route path="/admin/plans-paiement" element={g(['admin'], <PaymentPlans />)} />
          <Route path="/admin/clients" element={g(['admin'], <ClientsAdmin />)} />
          <Route path="/admin/clients/:id" element={g(BO, <ClientFile />)} />
          <Route path="/admin/utilisateurs" element={g(['admin'], <Users />)} />
          <Route path="/admin/affectations" element={g(['admin'], <Assignments />)} />
          <Route path="/admin/parametres" element={g(['admin'], <Settings />)} />
          {/* Assistant 6 - SAV Tickets */}
          <Route path="/sav/tickets" element={g(['admin', 'direction', 'comptable', 'superviseur'], <SavTickets />)} />
          <Route path="/securite/audit" element={g(['admin'], <Audit />)} />
          <Route path="/securite/sauvegardes" element={g(['admin'], <Backups />)} />
          <Route path="/securite/roles" element={g(['admin'], <Roles />)} />
          <Route path="/securite/appareils" element={g(['admin', 'superviseur'], <Devices />)} />
          <Route path="/securite/compte" element={g(BO, <AccountSecurity />)} />
          <Route path="/stock" element={g(BO, <StockDashboard />)} />
          <Route path="/stock/articles" element={g(BO, <StockItems />)} />
          <Route path="/stock/articles/:id" element={g(BO, <StockItemDetail />)} />
          <Route path="/stock/entrepots" element={g(BO, <StockWarehouses />)} />
          <Route path="/stock/mouvements" element={g(BO, <StockMovements />)} />
          <Route path="/stock/transferts" element={g(BO, <StockTransfers />)} />
          <Route path="/stock/commandes" element={g(BO, <StockPurchaseOrders />)} />
          <Route path="/stock/inventaires" element={g(BO, <StockInventories />)} />
          {/* Module REC — Relances et recouvrement */}
          <Route path="/rec/regles-relance" element={g(['admin'], <ReminderRules />)} />
          <Route path="/rec/cas-retard" element={g(['comptable', 'superviseur', 'direction', 'admin'], <OverdueCases />)} />
          <Route path="/rec/promesses-paiement" element={g(['comptable', 'superviseur', 'direction', 'admin'], <PaymentPromises />)} />
          <Route path="/rec/reclamations" element={g(['admin', 'direction', 'comptable', 'superviseur'], <Claims />)} />
          <Route path="/rec/penalites" element={g(['comptable', 'direction', 'admin'], <Penalties />)} />
          {/* Module CPT — Comptabilité complète */}
          <Route path="/cpt/comptes" element={g(['comptable', 'direction', 'admin'], <Accounts />)} />
          <Route path="/cpt/journaux" element={g(['comptable', 'direction', 'admin'], <Journals />)} />
          <Route path="/cpt/ecritures" element={g(['comptable', 'direction', 'admin'], <Moves />)} />
          <Route path="/cpt/factures" element={g(['comptable', 'direction', 'admin'], <Invoices />)} />
          <Route path="/cpt/taxes" element={g(['comptable', 'direction', 'admin'], <Taxes />)} />
          <Route path="/cpt/exercices" element={g(['comptable', 'direction', 'admin'], <FiscalYears />)} />
          <Route path="/cpt/tiers" element={g(['comptable', 'direction', 'admin'], <Partners />)} />
          <Route path="/cpt/lots-paiement" element={g(['comptable', 'direction', 'admin'], <PaymentBatches />)} />
          <Route path="/cpt/budgets" element={g(['comptable', 'direction', 'admin'], <Budgets />)} />
          <Route path="/cpt/immobilisations" element={g(['comptable', 'direction', 'admin'], <Assets />)} />
          <Route path="/cpt/comptes-bancaires" element={g(['comptable', 'direction', 'admin'], <BankAccounts />)} />
          <Route path="/cpt/rapprochements" element={g(['comptable', 'direction', 'admin'], <Reconciliations />)} />
          {/* Module RH — Ressources humaines */}
          <Route path="/rh/employes" element={g(['admin', 'direction'], <Employees />)} />
          <Route path="/rh/conges" element={g(['admin', 'direction'], <LeaveRequests />)} />
          <Route path="/rh/unites" element={g(['admin', 'direction'], <OrgUnits />)} />
          <Route path="/rh/postes" element={g(['admin', 'direction'], <Positions />)} />
          <Route path="/rh/contrats" element={g(['admin', 'direction'], <Contracts />)} />
          <Route path="/rh/executions-paie" element={g(['admin', 'direction'], <PayrollRuns />)} />
          <Route path="/rh/evenements-carriere" element={g(['admin', 'direction'], <CareerEvents />)} />
        </Route>

        {PROSPECTION_ROUTES}

        <Route path="*" element={<NotFound />} />
      </Routes>
      <DevToolbar />
    </Suspense>
  );
}
