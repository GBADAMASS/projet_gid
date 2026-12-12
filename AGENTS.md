# GID — Notes agent (contexte projet)

Application de **vente à crédit avec versements** — Togo · Niger · Mali.
Espace client, app agent **terrain hors-ligne**, portail admin
(comptabilité, supervision, direction, administration centrale).

## Stack

- `gid-backend/` — **Laravel 11**, PHP 8.2+, Sanctum (Bearer), **SQLite** par défaut (MySQL possible)
- `gid-frontend/` — **React 18 + TypeScript strict**, Vite 5, React Router 6, Tailwind 3, lucide-react, Recharts
- API : `http://localhost:8000/api` · Front : `http://localhost:5173` (`VITE_API_URL`)

## Démarrage

```bash
# Backend
cd gid-backend && composer install && cp .env.example .env
php artisan key:generate && php artisan migrate:fresh --seed && php artisan serve
php artisan test          # tests métier (isolation pays, paiements, OTP)

# Frontend
cd gid-frontend && npm install && cp .env.example .env && npm run dev
npm run build             # vérif TS + build prod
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

Rattachement inscription : tél `+228 91 48 22 10`, nom `Akossiwa Lawson`, reçu `004581`.
OTP en dev : `SMS_DRIVER=log`, code affiché à l'écran.

## Git — règle du formateur

> Chacun crée sa branche depuis `main` : `git checkout -b prenom/sujet`, push sur sa branche.
> **Le formateur récupère tout à la fin.** Ne jamais committer `.env`, `vendor/`, `node_modules/`, `database.sqlite`.

## Architecture clé (backend)

- `app/Support/Visibility.php` — **périmètre de données** : isolation par pays / agent / client. Toute lecture passe par là.
- `app/Services/PaymentService.php` — cycle paiement : déclaré → validé/rejeté, solde `pending`/`paid_validated`, notification, audit.
- `app/Support/Present.php` — format JSON aligné sur `gid-frontend/src/types/domain.ts`.
- `app/Http/Middleware/EnsureRole.php` — `->middleware('role:comptable')`.
- `AuditEntry::record()` — journal d'audit.
- `OtpService` — codes SMS 6 chiffres (hash, 10 min, quotas).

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

## Routes API principales (`/api`)

`POST /auth/login` · `/auth/register/{otp,verify,link,complete}` · `/auth/password/{otp,verify,reset}`
`GET /catalog` · `GET /bootstrap` · `POST /clients` · `POST /clients/{id}/purchases`
`POST /operations` + `/operations/sync` · `POST /visits` · `POST /operations/{id}/{validate,reject}`
`POST /notifications/read` · `/admin/users` · `/admin/products`

## Reste à faire (backlog officiel)

**Backend** : mdp provisoire personnel par SMS · canal WhatsApp OTP · **photo du reçu** (stockage fichiers) · vraie remise de caisse · exports rapports / paramètres / sauvegardes (écrans statiques).

**Frontend** : file hors-ligne agent `localStorage`→IndexedDB+**PWA** · `react-hook-form`+`zod` · photos produits/reçus.

## Choix de tâche en cours

À documenter ici au fur et à mesure (voir section « En cours » ci-dessous).
