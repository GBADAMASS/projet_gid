# GID — Vente à crédit avec versements

**Togo · Niger · Mali**

GID est un progiciel de gestion (PGI) pour la **vente à crédit payée par versements**.
Un client choisit un article et le paie en plusieurs fois. Un agent de terrain suit le client et encaisse les
versements, même sans réseau. La comptabilité valide chaque paiement. La direction suit l'activité des trois
pays, chacun séparément ou ensemble.

> **Auteur : GBADAMASSI ABDOU-AKIM**

---

## À qui sert l'application

| Profil | Ce qu'il fait dans GID |
|---|---|
| **Client** | Consulte le catalogue, ses achats, son échéancier et ses paiements. |
| **Agent de terrain** | Enregistre clients, ventes et versements, y compris **hors ligne** (synchronisation au retour du réseau). |
| **Comptable** | Valide ou rejette les paiements déclarés, suit les encaissements et les retards. |
| **Superviseur** | Suit les agents, leurs visites et les appareils autorisés de son agence. |
| **Direction** | Pilote l'activité d'un pays ou des **trois pays consolidés**. |
| **Administrateur** | Gère comptes, rôles et droits, journal d'audit, sauvegardes, couleurs de l'interface. |

## Principes

- **Une base de données par pays** (Togo, Niger, Mali), plus une base centrale qui ne contient que la
  configuration. Un compte rattaché à un pays ne voit jamais les données d'un autre. Seuls l'administrateur
  central et la direction peuvent passer d'un pays à l'autre.
- **Droits vérifiés par le serveur** pour chaque écran et chaque action (lire, créer, modifier, valider,
  exporter).
- **Journal d'audit infalsifiable** : chaque action sensible est tracée avec son auteur et son motif. Toute
  modification ou suppression d'une ligne est détectée.
- **Montants en entiers (FCFA)**, jamais en nombres décimaux.
- **Sécurité des comptes** : blocage après plusieurs échecs, double authentification pour les rôles sensibles,
  appareils autorisés pour les agents de terrain.
- **Sauvegardes quotidiennes**, chacune vérifiée par une restauration de contrôle.

## Architecture

```
                 ┌──────────────────────────────┐
  Navigateur ───▶│  gid-frontend  (React, Vite) │  http://localhost:5173
  / mobile       └──────────────┬───────────────┘
                                │  /api/v1
                 ┌──────────────▼───────────────┐
                 │  gid-api  (FastAPI, Python)  │  http://localhost:8000
                 └──┬──────────────┬─────────┬──┘
                    │              │         │
          ┌─────────▼──────┐  ┌────▼────┐  ┌─▼─────────────────┐
          │ PostgreSQL 16  │  │  Redis  │  │ Celery            │
          │ gid_central    │  │         │  │ worker + planif.  │
          │ gid_togo       │  └─────────┘  │ (notifications,   │
          │ gid_niger      │               │  webhooks,        │
          │ gid_mali       │               │  sauvegardes)     │
          └────────────────┘               └───────────────────┘
```

| Dossier | Contenu |
|---|---|
| [`gid-api/`](gid-api) | API **FastAPI** (Python 3.12, SQLAlchemy 2, Alembic, Pydantic v2), PostgreSQL 16, Redis, Celery. Tout tourne sous **Docker**. |
| [`gid-frontend/`](gid-frontend) | Interface **React 18 + TypeScript** (Vite, Tailwind CSS, React Router, Recharts). |
| [`docker-compose.yml`](docker-compose.yml) | Bases, migrations, données de démonstration, API, worker et planificateur. |

## Démarrage rapide

**Prérequis** : Docker Desktop (Compose v2), Node.js 20 ou plus récent, Git.

```bash
git clone https://github.com/GBADAMASS/projet_gid.git
cd projet_gid

# 1. Backend : bases, migrations, données de démo, API, worker, planificateur
docker compose up -d --build

# 2. Frontend
cd gid-frontend
npm install
cp .env.example .env        # Windows PowerShell : Copy-Item .env.example .env
npm run dev                 # http://localhost:5173
```

| Service | Adresse |
|---|---|
| Application | http://localhost:5173 |
| API | http://localhost:8000/api/v1 |
| Documentation de l'API | http://localhost:8000/docs |

**Accès depuis le réseau local** : lancez `npx vite --host` à la place de `npm run dev`. Ouvrez ensuite
`http://<adresse-IP-du-PC>:5173` depuis un autre appareil du même réseau.

## Se connecter

L'écran de connexion propose deux onglets : **Téléphone** et **E-mail**.

**Compte administrateur** (onglet E-mail) : **`admin@gmail.com`** / **`password123`**.
C'est l'administrateur central : il a tous les droits et peut passer d'un pays à l'autre.

**Comptes de démonstration** (mot de passe **`password`**) :

| Profil | Téléphone (Togo) | E-mail |
|---|---|---|
| Client | 90 12 34 56 | `client.demo@gid.demo` |
| Agent | 90 11 22 33 | `agent.demo@gid.demo` |
| Comptable | 90 00 11 22 | `comptable.tg@gid.demo` |
| Superviseur | 90 00 33 44 | `superviseur.tg@gid.demo` |
| Direction | 90 00 55 66 | `direction.tg@gid.demo` |
| Administrateur pays | 90 00 77 88 | `admin.tg@gid.demo` |
| Administrateur central | 90 00 99 00 | `admin.central@gid.demo` |

Saisissez le numéro **sans l'indicatif** : le champ affiche déjà +228.
Les comptes du Niger (+227) et du Mali (+223) sont listés dans [gid-api/README.md](gid-api/README.md).

> Ces comptes ne sont créés qu'en développement. En production, l'API refuse de démarrer avec des clés par
> défaut, sans double authentification ou sans envoi réel des SMS.

## État d'avancement

**Socle livré** : modules 1 à 3 du document « GID PGI - Prompts des modules pour assistants ».

| Module | Contenu |
|---|---|
| 1. Configuration centrale | Pays, devises, sociétés, activation des modules par pays, types d'article, plans de paiement versionnés, seuils, modèles de documents, circuits de validation |
| 2. Utilisateurs et sécurité | Connexion par téléphone ou e-mail, double authentification, rôles et matrice de droits, appareils autorisés, journal d'audit, corbeille, sauvegardes |
| 3. Intégrations et exploitation | Clés d'API, webhooks signés avec relances, notifications (WhatsApp, puis SMS, puis e-mail), supervision technique |

Les écrans **Utilisateurs**, **Rôles & droits**, **Appareils**, **Journal d'audit**, **Sauvegardes** et
**Apparence** (couleurs de l'interface par pays) utilisent l'API.

**À venir** : modules métier 4 à 15 (catalogue, clients, ventes, versements, stock, livraison, SAV,
comptabilité…). D'ici là, les autres écrans s'affichent avec des listes vides. La façon d'ajouter un module est
décrite dans [gid-api/README.md](gid-api/README.md).

## Tests

```bash
docker compose run --rm api pytest     # tests de l'API (bases de test recréées à chaque lancement)
cd gid-frontend && npm run build       # vérification TypeScript + build de production
```

## Commandes utiles

```bash
docker compose ps                          # état des services
docker compose logs -f api                 # journaux de l'API
docker compose down -v && docker compose up -d --build   # remettre toutes les données à zéro
```

## Travailler à plusieurs

Chacun crée sa branche à partir de `main` et pousse dessus :

```bash
git checkout main && git pull
git checkout -b prenom/sujet
# … modifications …
git add -A && git commit -m "Description claire du changement"
git push -u origin prenom/sujet
```

Ne jamais committer de fichier `.env`, `node_modules/` ni les sauvegardes.

## Documentation détaillée

- [gid-api/README.md](gid-api/README.md) : architecture du backend, règles à respecter, **comment ajouter un
  module**, configuration (SMS, WhatsApp, e-mail, appareils), reste à faire.
- [gid-frontend/README.md](gid-frontend/README.md) : structure du front et design system.

## Auteur

**GBADAMASSI ABDOU-AKIM** : conception et développement.
