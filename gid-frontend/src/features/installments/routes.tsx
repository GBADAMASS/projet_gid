import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { DossierGate } from '@/components/layout/DossierGate';

const Choice = lazy(() => import('@/pages/client/installments/PaymentChoicePage'));
const Simulator = lazy(() => import('@/pages/client/installments/SimulatorPage'));
const Contract = lazy(() => import('@/pages/client/installments/ContractPage'));
const Schedule = lazy(() => import('@/pages/client/installments/SchedulePage'));

/** Routes des écrans 64 à 67, à placer sous la route `/client`. */
export const installmentRoutes = (
  <>
    <Route path="produit/:id/paiement" element={<Choice />} />
    <Route path="produit/:id/simulateur" element={<Simulator />} />
    <Route path="produit/:id/contrat" element={<DossierGate><Contract /></DossierGate>} />
    <Route path="echeancier" element={<DossierGate><Schedule /></DossierGate>} />
    <Route path="echeancier/:contractId" element={<DossierGate><Schedule /></DossierGate>} />
  </>
);
