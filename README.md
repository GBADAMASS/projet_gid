# GID — Togo · Niger · Mali

PGI de vente à crédit avec versements : espace client, application agent (hors ligne), portail d'administration
(comptabilité, supervision, direction, administration centrale).

| Dossier | Contenu | Port |
|---|---|---|
| [`gid-api/`](gid-api) | API **FastAPI** `/api/v1` · PostgreSQL 16 (une base centrale + une base par pays) · Redis · Celery — sous Docker | http://localhost:8000 |
| [`gid-frontend/`](gid-frontend) | Interface **React 18 + TypeScript** (Vite, Tailwind) | http://localhost:5173 |

L'ancien backend Laravel a été supprimé ; il reste consultable dans l'historique git.

## Prérequis

- **Docker Desktop** (Compose v2)
- **Node.js 20+** et npm
- Git

## Démarrer l'API (terminal 1)

```bash
docker compose up -d --build     # bases, migrations + données de démo, API, worker, planificateur
```

Documentation interactive : **http://localhost:8000/docs**.

## Démarrer le front (terminal 2)

```bash
cd gid-frontend
npm install
cp .env.example .env              # VITE_API_URL=/api/v1 (Vite relaie /api vers l'API)
npm run dev                       # → http://localhost:5173
npx vite --host                   # variante : accessible depuis le réseau local
```

## Se connecter

Comptes de démonstration, mot de passe **`password`** :

| Profil | Téléphone |
|---|---|
| Client | +228 90 12 34 56 |
| Agent | +228 90 11 22 33 |
| Comptable Togo | +228 90 00 11 22 |
| Superviseur | +228 90 00 33 44 |
| Direction | +228 90 00 55 66 |
| Administrateur pays | +228 90 00 77 88 |
| Administrateur central | +228 90 00 99 00 |

Connexion par e-mail (onglet « E-mail ») : **`admin@gmail.com` / `password123`** (administrateur central),
ou `<identifiant>@gid.demo` / `password` pour les comptes ci-dessus (ex. `admin.tg@gid.demo`).

Saisir le numéro **sans** l'indicatif : le champ affiche déjà +228. Les comptes du Niger et du Mali sont listés
dans [gid-api/README.md](gid-api/README.md).

Tant que les modules métier (catalogue, clients, versements…) ne sont pas livrés, les écrans s'affichent avec des
listes vides (pont temporaire `/bootstrap`).

## Tests

```bash
docker compose run --rm api pytest     # socle API : configuration centrale, sécurité, intégrations, sauvegardes
cd gid-frontend && npm run build       # vérification TypeScript + build de production
```

## Remettre les données à zéro

```bash
docker compose down -v && docker compose up -d --build
```

## Travailler à plusieurs

Chacun crée sa branche à partir de `main` et pousse dessus :

```bash
git checkout main && git pull
git checkout -b prenom/sujet
# … modifications …
git add -A && git commit -m "Description"
git push -u origin prenom/sujet
```

Ne jamais committer `.env`, `node_modules/` ni les sauvegardes.

## Documentation détaillée

- [gid-api/README.md](gid-api/README.md) : architecture, principes, **comment ajouter un module**, reste à faire.
- [gid-frontend/README.md](gid-frontend/README.md) : structure du front, design system.
