# GID — Notes agent (contexte projet)

Application de **vente à crédit avec versements** — Togo · Niger · Mali.
Espace client, app agent **terrain hors-ligne**, portail admin
(comptabilité, supervision, direction, administration centrale).

## Stack

- `gid-api/` — **FastAPI** (Python 3.12), SQLAlchemy 2 async, Alembic, Pydantic v2, **PostgreSQL 16** (1 base centrale de configuration + 1 base par pays), Redis, Celery — **Docker**. Le backend Laravel a été supprimé.
- `gid-frontend/` — **React 18 + TypeScript strict**, Vite, React Router 6, Tailwind 3, lucide-react, Recharts
- API : `http://localhost:8000/api/v1` (docs `/docs`) · Front : `http://localhost:5173` (`VITE_API_URL=/api/v1`, proxy Vite)
- Référence des modules : « GID PGI - Prompts des modules pour assistants.md » (socle = modules 1 à 3 livrés).

## Démarrage

```bash
docker compose up -d --build            # postgres, redis, migrations + seed, api, worker, beat
docker compose run --rm api pytest      # tests du socle
cd gid-frontend && npm install && cp .env.example .env && npm run dev
npm run build                           # vérif TS + build prod
```

## Comptes démo (mdp : `password`)

| Profil | Téléphone |
|---|---|
| Client | +228 90 12 34 56 |
| Agent | +228 90 11 22 33 |
| Comptable Togo | +228 90 00 11 22 |
| Superviseur | +228 90 00 33 44 |
| Direction | +228 90 00 55 66 |
| Admin | +228 90 00 77 88 |

Admin central : `+228 90 00 99 00`. Par e-mail : `admin@gmail.com` / `password123` (admin central), ou `<identifiant>@gid.demo` / `password` (ex. `admin.tg@gid.demo`). Niger / Mali : voir `gid-api/README.md`.
Saisir le numéro sans indicatif. OTP / 2FA en dev : `NOTIFY_DRIVER=log`, code renvoyé (`devCode`) et pré-rempli.

## Git — règle du formateur

> Chacun crée sa branche depuis `main` : `git checkout -b prenom/sujet`, push sur sa branche.
> **Le formateur récupère tout à la fin.** Ne jamais committer `.env`, `node_modules/`, les sauvegardes.

## Architecture clé (backend `gid-api/`)

- `app/modules/__init__.py` — registre `MODULES` ; chaque module : models, schemas, service, router, permissions.
- `app/core/deps.py` — `require("ecran", "action")` : droits serveur écran × action (view, create, update, validate, export) ; pays pris du jeton.
- `app/core/modules.py` — `module_enabled(code)` : module activé ou non dans le pays.
- `app/core/audit.py` — `record()` : journal chaîné, motif obligatoire pour les actions sensibles ; table non modifiable.
- `app/core/money.py` (entiers FCFA), `ids.py` (UUID v7), `idempotency.py` (`Idempotency-Key`), `errors.py` (messages FR).
- `app/modules/security/roles.py` — rôles et droits par défaut.
- `app/modules/compat/` — **pont temporaire** `/bootstrap` et `/catalog` (collections vides) pour le front actuel.
- Ajouter un module : voir `gid-api/README.md` § « Ajouter un module ».

## Frontend — structure

```
src/types/domain.ts      Modèle métier (miroir de l'API)
src/lib/api.ts           Client HTTP (jeton Sanctum)
src/data/store.ts        Collections via GET /api/bootstrap
src/data/outbox.ts       File hors-ligne agent → POST /api/operations/sync (idempotent uuid)
src/context/AppContext   Session, pays, périmètre, en ligne/hors ligne
src/components/ui/       Design system (Button, Card, Badge, Form, Kpi, DataTable…)
src/pages/{auth,client,agent,compta,supervision,direction,shared,admin,securite}
src/screens.ts           Registre des 49 écrans
```

Design tokens (`tailwind.config.ts`) : `brand #1B365D`, `action #2563EB`,
`surface #F7F9FC`, `line #E2E8F0`, `success #0F8442`, `warning #9F6707`, `danger #DC2626`.
Règles : statut = icône + texte · montants `tabular-nums` · cibles ≥44px mobile · drapeaux SVG.

## Routes API principales (`/api/v1`)

`POST /auth/{login,2fa/verify,refresh,logout,password}` · `GET /auth/me` · `/users` · `/roles` · `/permissions` · `/devices`
`/agencies` · `/settings/appearance` (public en lecture) · `/audit` (+ export, verify) · `/recycle-bin` · `/admin/backups` · `/central/*` (configuration, plans de paiement, seuils…)
`/consolidated/kpis` · `/integrations/{clients,events,webhooks,deliveries}` · `/notifications` · `/ops/{health,errors}`

## Reste à faire (backlog officiel)

**Backend** : modules 4 à 15 du document de prompts (catalogue, clients, ventes, versements, stock, livraison, SAV, comptabilité…) · inscription client par OTP à reporter depuis l'ancien Laravel · vrais pilotes SMS / WhatsApp / e-mail · reste du socle listé dans `gid-api/README.md`.

**Frontend** : file hors-ligne agent `localStorage`→IndexedDB+**PWA** · `react-hook-form`+`zod` · photos produits/reçus.

## Choix de tâche en cours

À documenter ici au fur et à mesure (voir section « En cours » ci-dessous).
