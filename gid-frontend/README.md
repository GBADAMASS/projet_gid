# GID — Interfaces React + TypeScript

Application unique Togo · Niger · Mali : espace client, application agent (hors ligne) et portail web d'administration (comptabilité, supervision, direction, administration centrale).

**49 écrans** issus de l'audit des maquettes Google Stitch → voir [`docs/AUDIT_MAQUETTES.md`](docs/AUDIT_MAQUETTES.md).

Les données viennent de l'API Python (FastAPI) **`../gid-api`** (voir son README).

Auteur : **GBADAMASSI ABDOU-AKIM**.

## Démarrer

```bash
# 1. API (à la racine du dépôt) : PostgreSQL, migrations, données de démo, API sous Docker
docker compose up -d --build      # http://localhost:8000/docs

# 2. Front (ici)
npm install
cp .env.example .env              # VITE_API_URL=/api/v1 (Vite relaie /api vers l'API)
npm run dev                       # http://localhost:5173
npm run build                     # vérification TypeScript + build de production
```

- Connexion : par téléphone ou par e-mail (`admin@gmail.com` / `password123`, ou comptes de démo avec le mot de passe `password` : liste dans le README à la racine).
- Sur `/connexion`, des raccourcis « se connecter en tant que » (mode dev) ouvrent le compte de démo de chaque profil.
- `http://localhost:5173/ecrans` : index de tous les écrans. En mode dev, ouvrir un écran d'un autre profil connecte automatiquement le compte de démo correspondant ; en production, la garde renvoie vers `/connexion` (ou « Accès refusé »).
- Bouton rond en bas à droite (mode dev) : **simuler le hors ligne** (les paiements partent dans la file de l'appareil, envoyée au retour du réseau), ouvrir l'index.

## Pile technique

Vite 5 · React 18 · TypeScript strict · React Router 6 · Tailwind CSS 3 · lucide-react (icônes) · Recharts (graphiques) · police Inter (auto-hébergée, aucune dépendance Google Fonts).

## Structure

```
src/
  types/domain.ts          Modèle métier (Client, Purchase, Operation, Visit…) — même format que l'API
  lib/api.ts               Client HTTP (jeton Sanctum, erreurs 422 lisibles champ par champ)
  data/store.ts            Collections chargées par GET /api/bootstrap (le serveur ne renvoie que le périmètre de l'utilisateur)
  data/outbox.ts           File hors ligne de l'agent → POST /api/operations/sync (idempotent)
  data/selectors.ts        Filtrage par pays côté écran (vue pays / consolidée) ; l'isolation réelle est faite par l'API
  context/AppContext.tsx   Session (connexion, déconnexion, rechargement), pays, périmètre, en ligne/hors ligne
  components/ui/           Design system : Button, Card, Badge (statuts), Form, Kpi, DataTable, Segmented, Progress, Flag…
  components/layout/       AuthLayout · MobileAppLayout (client/agent) · BackofficeLayout · ScopeSwitcher · RequireRole
  pages/auth|client|agent|compta|supervision|direction|shared|admin|securite
  screens.ts               Registre des 49 écrans (route, profil, section du cahier)
tailwind.config.ts         Tokens de couleur du design system retenu
```

## Design system

| Jeton | Valeur | Usage |
|---|---|---|
| `brand` | `#1B365D` | Barre latérale, cartes de solde, identité |
| `action` | `#2563EB` | Boutons principaux, liens, sélection |
| `surface` | `#F7F9FC` | Fond de travail |
| `line` | `#E2E8F0` | Bordures des cartes |
| `success` / `warning` / `danger` | `#0F8442` / `#9F6707` / `#DC2626` | Statuts validé / en attente / rejeté |

Règles : chaque statut = **icône + texte** (jamais la couleur seule) ; montants en `tabular-nums` ; cibles tactiles ≥ 44 px sur mobile ; drapeaux en SVG (les emojis ne s'affichent pas sous Windows).

## Écrans branchés sur l'API

| Écran | Action |
|---|---|
| Connexion | `POST /auth/login`, session conservée (jeton), déconnexion depuis les menus |
| Inscription client (pays → numéro → code SMS → rattachement → mot de passe) | `POST /auth/register/*` ; état du parcours dans `src/data/registration.ts` ; en dev le code s'affiche à l'écran |
| Mot de passe oublié | `POST /auth/password/*` (même écran de code, puis nouveau mot de passe) |
| Agent — nouveau client → article → paiement | création du dossier (doublons refusés), achat au prix du pays, paiement avec reçu unique ; hors ligne : file d'attente |
| Agent — visites du jour | enregistrement visité / non visité + motif |
| Comptabilité — décision | validation (3 contrôles cochés) ou rejet avec motif ; portefeuille et notification client mis à jour |
| Client — notifications | « Tout marquer comme lu » |
| Admin — catalogue & prix | ajout, modification, prix par pays, retrait / réactivation (audités) |
| Admin — utilisateurs | liste réelle, création (mot de passe provisoire), désactivation, déblocage |

Tous les autres écrans lisent les données réelles de l'API (tableaux de bord, journaux, supervision, audit…).

## Prochaines étapes

1. Un client inscrit sans dossier voit le catalogue ; portefeuille, historique et profil affichent « Pas encore de dossier » (`DossierGate`) jusqu'à ce qu'un agent l'ouvre.
2. **Hors ligne (agent)** : la file est dans `localStorage` ; passer à IndexedDB + service worker (vite-plugin-pwa) pour une vraie appli installable. La création de dossier demande encore le réseau.
3. **Formulaires** : react-hook-form + zod pour la validation côté écran (le serveur valide déjà tout).
4. **Photos** : photo du reçu et `imageUrl` des produits (stockage de fichiers côté API).
5. Retirer `DevToolbar` et les raccourcis de démo de `/connexion` (déjà masqués en production via `import.meta.env.DEV`).
