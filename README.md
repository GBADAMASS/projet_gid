# GID — Togo · Niger · Mali

Application de vente à crédit avec versements : espace client, application agent (hors ligne), portail d'administration (comptabilité, supervision, direction, administration centrale).

| Dossier | Contenu | Port |
|---|---|---|
| [`gid-backend/`](gid-backend) | API REST **Laravel 11** (Sanctum, SQLite par défaut) | http://localhost:8000 |
| [`gid-frontend/`](gid-frontend) | Interface **React 18 + TypeScript** (Vite, Tailwind) — 49 écrans | http://localhost:5173 |

## Prérequis

- **PHP 8.2+** avec les extensions `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `fileinfo` (vérifier : `php -m`)
- **Composer 2**
- **Node.js 20+** et npm
- Git

## Cloner

```bash
git clone https://github.com/GBADAMASS/projet_gid.git
cd projet_gid
```

## Démarrer l'API (terminal 1)

```bash
cd gid-backend
composer install
cp .env.example .env              # Windows PowerShell : Copy-Item .env.example .env
php artisan key:generate
touch database/database.sqlite    # Windows PowerShell : New-Item database/database.sqlite
php artisan migrate:fresh --seed  # crée les tables et les données de démonstration
php artisan serve                 # → http://localhost:8000
```

## Démarrer le front (terminal 2)

```bash
cd gid-frontend
npm install
cp .env.example .env              # VITE_API_URL=http://localhost:8000/api
npm run dev                       # → http://localhost:5173
```

Ouvrir **http://localhost:5173**. L'API doit tourner en même temps (sinon : « Serveur injoignable »).

## Se connecter

Comptes de démonstration, mot de passe **`password`** :

| Profil | Téléphone |
|---|---|
| Client (Kofi Mensah) | +228 90 12 34 56 |
| Agent (Yao Mensah) | +228 90 11 22 33 |
| Comptable Togo | +228 90 00 11 22 |
| Superviseur | +228 90 00 33 44 |
| Direction | +228 90 00 55 66 |
| Administrateur | +228 90 00 77 88 |

En mode développement, la page `/connexion` propose aussi des boutons « se connecter en tant que », et `/ecrans` liste les 49 écrans.

### Inscription client par SMS

« Créer un compte » → pays → numéro → **code à 6 chiffres** → (rattachement du dossier si un agent l'a déjà créé) → mot de passe.

En développement, aucun SMS n'est envoyé (`SMS_DRIVER=log`) : le code s'affiche **sur l'écran de vérification** et dans `gid-backend/storage/logs/laravel.log`.
Pour tester le rattachement : numéro **+228 91 48 22 10**, nom **Akossiwa Lawson**, reçu **004581**.

Pour de vrais SMS, renseigner dans `gid-backend/.env` : `SMS_DRIVER=http`, `SMS_HTTP_URL`, `SMS_HTTP_TOKEN`, `SMS_FROM` (adapter `app/Services/Sms/HttpSmsSender.php` au format du fournisseur).

## Tests

```bash
cd gid-backend && php artisan test     # règles métier de l'API (isolation par pays, paiements, inscription OTP…)
cd gid-frontend && npm run build       # vérification TypeScript + build de production
```

## Remettre les données de démo à zéro

```bash
cd gid-backend && php artisan migrate:fresh --seed
```

Les dates de démonstration sont recalées sur le jour du seed : relancez cette commande si les écrans « du jour » sont vides.

## Travailler à plusieurs

Chacun crée sa branche à partir de `main` et pousse dessus :

```bash
git checkout main && git pull
git checkout -b prenom/sujet
# … modifications …
git add -A && git commit -m "Description"
git push -u origin prenom/sujet
```

Ne jamais committer `.env`, `vendor/`, `node_modules/` ni `database.sqlite` (déjà ignorés).

## Documentation détaillée

- [gid-backend/README.md](gid-backend/README.md) : points d'entrée de l'API, règles de sécurité, configuration MySQL / SMS.
- [gid-frontend/README.md](gid-frontend/README.md) : structure du front, design system, écrans branchés sur l'API.
