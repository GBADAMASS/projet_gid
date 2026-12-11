# GID — API Laravel

API REST du projet GID (Togo · Niger · Mali), consommée par le front React `../gid-frontend`.

Laravel 11 · PHP 8.2+ · Sanctum (jetons Bearer) · SQLite par défaut (MySQL possible).

## Démarrer

```bash
composer install
cp .env.example .env          # puis : php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve             # http://localhost:8000
php artisan test              # tests des règles métier
```

Le seeder recrée les données de la maquette (mêmes clients, opérations, comptes), recalées pour que la « journée de démonstration » tombe aujourd'hui, et ajoute 6 mois d'historique pour les tableaux de bord.

### Comptes de démonstration (mot de passe : `password`)

| Profil | Téléphone | Périmètre |
|---|---|---|
| Client (Kofi Mensah) | +228 90 12 34 56 | son dossier |
| Agent (Yao Mensah) | +228 90 11 22 33 | ses clients affectés |
| Comptable Togo | +228 90 00 11 22 | Togo |
| Comptable Niger / Mali | +227 90 00 11 22 / +223 70 00 11 22 | Niger / Mali |
| Superviseur | +228 90 00 33 44 | Togo |
| Direction | +228 90 00 55 66 | 3 pays (consolidé) |
| Administrateur | +228 90 00 77 88 | 3 pays (consolidé) |

### MySQL

Dans `.env` : `DB_CONNECTION=mysql`, puis `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, et `php artisan migrate:fresh --seed`.

## Points d'entrée (`/api`)

| Méthode | Route | Profil | Rôle |
|---|---|---|---|
| POST | `/auth/login` | public | `{ phone, password }` → `{ token, user }`. Blocage après 5 échecs, 10 essais/min |
| GET | `/catalog` | public | catégories, articles, prix par pays |
| GET | `/auth/me` · POST `/auth/logout` | connecté | |
| GET | `/bootstrap` | connecté | toutes les données visibles par l'utilisateur, en un appel |
| GET | `/clients/{id}` · `/operations/{id}` | connecté | dans le périmètre uniquement (404 sinon) |
| POST | `/clients` | agent | nouveau dossier ; doublon de téléphone refusé (par pays) |
| POST | `/clients/{id}/purchases` | agent | achat au prix du pays, figé |
| POST | `/operations` | agent | paiement déclaré ; reçu unique par pays ; montant ≤ solde restant |
| POST | `/operations/sync` | agent | file hors ligne en lot, idempotente sur `uuid` |
| POST | `/visits` | agent | résultat des visites (motif obligatoire si non visité) |
| POST | `/operations/{id}/validate` · `/reject` | comptable | crédite le portefeuille et notifie le client · rejet avec motif |
| POST | `/notifications/read` | client | tout marquer comme lu |
| GET/POST/PATCH | `/admin/users[/{id}]` | admin | comptes du personnel, activation, déblocage |
| POST/PUT | `/admin/products[/{id}]` | admin | catalogue et prix par pays (audités) |

Erreurs : JSON Laravel standard (`422` avec `errors.champ[]` en français pour les règles métier, `401`, `403`, `404`).

## Où est la logique

- `app/Support/Visibility.php` : **périmètre de données** (isolation par pays, par agent, par client). Toute lecture passe par là.
- `app/Services/PaymentService.php` : cycle d'un paiement (déclaré → validé / rejeté), solde `pending` / `paid_validated`, notification, audit.
- `app/Support/Present.php` : format JSON attendu par le front (`src/types/domain.ts`).
- `app/Http/Middleware/EnsureRole.php` : `->middleware('role:comptable')`.
- `app/Models/AuditEntry::record()` : journal d'audit (connexion, saisie, validation, rejet, prix, comptes).

## Reste à faire

- Inscription client par OTP SMS et rattachement de dossier (écrans 03 à 06 : encore statiques côté front) ; envoi du mot de passe provisoire par SMS.
- Photo du reçu (stockage de fichiers), remise de caisse réelle (aujourd'hui « reçu » = opérations synchronisées non rejetées).
- Exports de rapports, paramètres opérationnels, sauvegardes : écrans encore statiques.
