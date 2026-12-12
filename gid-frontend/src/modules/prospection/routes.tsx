import { lazy, type ReactElement } from 'react';
import { Route } from 'react-router-dom';
import { ProspectionLayout, RequireProspection } from './components';

const p = (f: () => Promise<{ default: React.ComponentType }>) => lazy(f);

const Accueil = p(() => import('./pages/AccueilPage'));
const Prospects = p(() => import('./pages/ProspectsPage'));
const ProspectDetail = p(() => import('./pages/ProspectDetailPage'));
const Duplicate = p(() => import('./pages/DuplicatePage'));
const Tournee = p(() => import('./pages/TourneePage'));
const Visite = p(() => import('./pages/VisitePage'));
const Echeancier = p(() => import('./pages/EcheancierPage'));
const Operations = p(() => import('./pages/OperationsPage'));
const NouveauProspect = p(() => import('./pages/NouveauProspectPage'));

/**
 * Arbre de routes du module K — à insérer dans App.tsx, dans <Routes> :
 *
 *   import { PROSPECTION_ROUTES } from '@/modules/prospection/routes';
 *   ...
 *   {PROSPECTION_ROUTES}
 *
 * Le rôle 'commercial' devra être ajouté à l'union Role (types/domain.ts)
 * et au backend ; RequireProspection accepte déjà 'commercial' et, en dev,
 * bascule sur le compte agent pour parcourir les écrans.
 */
export const PROSPECTION_ROUTES: ReactElement = (
  <Route element={<RequireProspection><ProspectionLayout /></RequireProspection>}>
    <Route path="/prospection" element={<Accueil />} />
    <Route path="/prospection/prospects" element={<Prospects />} />
    <Route path="/prospection/prospects/nouveau" element={<NouveauProspect />} />
    <Route path="/prospection/prospects/:id" element={<ProspectDetail />} />
    <Route path="/prospection/prospects/:id/visite" element={<Visite />} />
    <Route path="/prospection/prospects/:id/echeancier" element={<Echeancier />} />
    <Route path="/prospection/operations" element={<Operations />} />
    <Route path="/prospection/doublon" element={<Duplicate />} />
    <Route path="/prospection/tournee" element={<Tournee />} />
  </Route>
);
