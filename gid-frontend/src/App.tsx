import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { BackofficeLayout } from '@/components/layout/BackofficeLayout';
import { DevToolbar } from '@/components/layout/DevToolbar';
import { DossierGate } from '@/components/layout/DossierGate';
import { MobileAppLayout } from '@/components/layout/MobileAppLayout';
import { RequireRole } from '@/components/layout/RequireRole';
import type { Role } from '@/types/domain';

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
const Notifications = p(() => import('@/pages/client/NotificationsPage'));
const Recap = p(() => import('@/pages/client/MonthlyRecapPage'));
const Profile = p(() => import('@/pages/client/ProfilePage'));
// Assistant 6 - Client
const SavTracking = p(() => import('@/pages/sav/SavTrackingPage'));
// Assistant 6 - Magasinier
const InventoryCount = p(() => import('@/pages/stock/InventoryCountPage'));
const StockReception = p(() => import('@/pages/stock/StockReceptionPage'));
// Assistant 6 - Livreur
const DeliveryRoute = p(() => import('@/pages/delivery/DeliveryRoutePage'));
const DeliveryProof = p(() => import('@/pages/delivery/DeliveryProofPage'));
// Assistant 6 - SAV
const SavTickets = p(() => import('@/pages/sav/SavTicketsPage'));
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
// Comptabilité
const Centre = p(() => import('@/pages/compta/CentrePage'));
const Decision = p(() => import('@/pages/compta/DecisionPage'));
const Journal = p(() => import('@/pages/compta/JournalPage'));
const Reconciliation = p(() => import('@/pages/compta/ReconciliationPage'));
const Analysis = p(() => import('@/pages/compta/AnalysisPage'));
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
// Administration & sécurité
const Catalog = p(() => import('@/pages/admin/CatalogPage'));
const ClientsAdmin = p(() => import('@/pages/admin/ClientsAdminPage'));
const ClientFile = p(() => import('@/pages/admin/ClientFilePage'));
const Users = p(() => import('@/pages/admin/UsersPage'));
const Assignments = p(() => import('@/pages/admin/AssignmentsPage'));
const Settings = p(() => import('@/pages/admin/SettingsPage'));
const Audit = p(() => import('@/pages/securite/AuditPage'));
const Backups = p(() => import('@/pages/securite/BackupsPage'));
const AccountSecurity = p(() => import('@/pages/securite/AccountSecurityPage'));
const ScreenIndex = p(() => import('@/pages/ScreenIndexPage'));
const NotFound = p(() => import('@/pages/NotFoundPage'));

const BO: Role[] = ['comptable', 'superviseur', 'direction', 'admin'];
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
          <Route path="notifications" element={<Notifications />} />
          <Route path="recapitulatif" element={<DossierGate><Recap /></DossierGate>} />
          <Route path="profil" element={<DossierGate><Profile /></DossierGate>} />
          {/* Assistant 6 - Client SAV */}
          <Route path="sav/suivi" element={<SavTracking />} />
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
          <Route path="/supervision" element={g(['superviseur', 'direction', 'admin'], <Supervision />)} />
          <Route path="/supervision/non-visites" element={g(['superviseur', 'direction', 'admin'], <Unvisited />)} />
          <Route path="/supervision/activite" element={g(['superviseur', 'admin'], <Activity />)} />
          <Route path="/direction" element={g(['direction', 'admin'], <Dashboard />)} />
          <Route path="/direction/recettes" element={g(['direction', 'admin'], <Revenue />)} />
          <Route path="/direction/performances" element={g(['direction', 'admin'], <Performance />)} />
          <Route path="/direction/produits" element={g(['direction', 'admin'], <Products />)} />
          <Route path="/operations" element={g(BO, <OperationsLog />)} />
          <Route path="/alertes" element={g(['direction', 'superviseur', 'admin'], <Alerts />)} />
          <Route path="/rapports" element={g(['direction', 'comptable', 'admin'], <Reports />)} />
          <Route path="/admin/catalogue" element={g(['admin'], <Catalog />)} />
          <Route path="/admin/clients" element={g(['admin'], <ClientsAdmin />)} />
          <Route path="/admin/clients/:id" element={g(['admin'], <ClientFile />)} />
          <Route path="/admin/utilisateurs" element={g(['admin'], <Users />)} />
          <Route path="/admin/affectations" element={g(['admin'], <Assignments />)} />
          <Route path="/admin/parametres" element={g(['admin'], <Settings />)} />
          {/* Assistant 6 - SAV Tickets */}
          <Route path="/sav/tickets" element={g(['admin', 'direction'], <SavTickets />)} />
          <Route path="/securite/audit" element={g(['admin'], <Audit />)} />
          <Route path="/securite/sauvegardes" element={g(['admin'], <Backups />)} />
          <Route path="/securite/compte" element={g(BO, <AccountSecurity />)} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <DevToolbar />
    </Suspense>
  );
}
