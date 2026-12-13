# gid-api — socle backend du PGI GID

FastAPI · SQLAlchemy 2 (async) · Alembic · Pydantic v2 · PostgreSQL 16 · Redis · Celery — le tout sous Docker.

Ce dossier remplace l'ancien backend Laravel (supprimé). Il livre le **socle** : modules 1 à 3 du document
« GID PGI - Prompts des modules pour assistants ». Les assistants ajoutent les modules 4 à 15 par-dessus.

| Module | Contenu livré |
|---|---|
| 1 · Configuration centrale | pays, devises, sociétés, activation des modules, types d'article, plans de paiement versionnés (couverture, simulation), seuils, modèles de documents, circuits de validation, instantané de configuration signé, KPI consolidés |
| 2 · Utilisateurs, rôles, sécurité | connexion JWT + jeton de rafraîchissement tournant, verrouillage après 5 échecs, double authentification (OTP), rôles et droits écran × action, appareils, journal d'audit chaîné infalsifiable, corbeille, sauvegardes / test de restauration, agences, couleurs de l'interface par pays |
| 3 · Intégrations, notifications, exploitation | clients d'API (clés à portée pays/module/action, quotas Redis), événements et webhooks signés HMAC avec relances, notifications (repli WhatsApp → SMS → e-mail), santé et erreurs |

## Démarrer

Depuis la racine du dépôt :

```bash
docker compose up -d --build        # postgres, redis, migrations + données de démo, api, worker, beat
# API : http://localhost:8000/api/v1 · documentation : http://localhost:8000/docs
docker compose run --rm api pytest  # tests (bases gidtest_* recréées à chaque lancement)
docker compose logs -f api          # journaux JSON
```

Front : `cd gid-frontend && npm run dev`. Vite relaie `/api` vers `http://127.0.0.1:8000`
(`VITE_API_URL=/api/v1`) ; c'est ce qui permet aussi l'accès depuis le réseau local (`npx vite --host`).

Ports hôte : PostgreSQL **5433**, Redis **6380** (modifiables avec `PG_PORT` / `REDIS_PORT`).

Commandes utiles (`docker compose run --rm api python -m app.cli …`) :

| Commande | Effet |
|---|---|
| `migrate` | met à jour la base centrale puis chaque base pays |
| `downgrade central -1` / `downgrade country -1` | annule une révision |
| `makemigration country "module x : tables"` | génère une révision (autogénération) |
| `seed` | données de démonstration (idempotent, relançable) |
| `verify-audit` | vérifie la chaîne d'empreintes du journal d'audit de chaque pays |

## Comptes de démonstration (mot de passe : `password`, développement uniquement)

| Profil | Togo | Niger | Mali |
|---|---|---|---|
| Client | +228 90 12 34 56 | | |
| Agent | +228 90 11 22 33 | +227 90 11 22 33 | +223 90 11 22 33 |
| Comptable | +228 90 00 11 22 | +227 90 00 11 22 | +223 90 00 11 22 |
| Superviseur | +228 90 00 33 44 | | |
| Direction | +228 90 00 55 66 | | |
| Administrateur pays | +228 90 00 77 88 | +227 90 00 77 88 | +223 90 00 77 88 |
| Administrateur central | +228 90 00 99 00 | | |

Le magasinier, le régisseur et le caissier du Togo sont dans [`app/seed.py`](app/seed.py).

**Connexion par e-mail** : chaque compte de démonstration a aussi l'adresse `<identifiant>@gid.demo`
(ex. `admin.tg@gid.demo`, `comptable.ne@gid.demo`), avec le mot de passe `password`.
Compte administrateur par e-mail : **`admin@gmail.com` / `password123`** (administrateur central, Togo).
Ces comptes ne sont créés qu'en développement (`APP_ENV=development`).

La double authentification est désactivée en développement (`ENFORCE_2FA=false`). Avec `NOTIFY_DRIVER=log`,
le code est renvoyé dans la réponse (`devCode`) et pré-rempli par l'écran de connexion.

## Architecture

```
app/
  core/          config, ids (UUID v7), money (entiers FCFA), errors (messages FR), security (argon2, JWT, HMAC),
                 audit, permissions (registre des écrans), deps (Principal, require, Ctx), modules (module_enabled),
                 idempotency (en-tête Idempotency-Key), pagination, schemas (JSON camelCase)
  db/            bases SQLAlchemy (CentralBase / CountryBase), sessions, modèles partagés (audit, idempotence…)
  modules/
    central/       module 1 — base gid_central, AUCUNE donnée opérationnelle
    security/      module 2 — base pays
    integrations/  module 3 — base pays
    compat/        PONT TEMPORAIRE : /catalog et /bootstrap vides au format attendu par le front
  worker.py      tâches Celery + planification (webhooks, notifications, contrôle d'audit, sauvegardes)
  cli.py, seed.py
migrations/      deux arbres Alembic : central/ et country/ (une base par pays : gid_togo, gid_niger, gid_mali)
tests/
```

Principes à respecter (rappel du prompt commun) :

- **Une base par pays** + une base centrale de configuration. Le pays vient du jeton, jamais du corps de la requête.
- **Droits côté serveur** : chaque route déclare `Depends(require("ecran", "action"))`. Actions : `view`,
  `create`, `update`, `validate`, `export`. Le filtre agence est porté par `ctx.principal`.
- **Audit** : `await audit.record(...)` pour toute écriture ; un **motif** est obligatoire pour les actions
  sensibles. La table `audit_log` refuse UPDATE, DELETE et TRUNCATE (déclencheur PostgreSQL).
- **Argent en entiers** (FCFA), jamais de flottants : utiliser `app/core/money.py`.
- **Identifiants UUID v7** (`app/core/ids.py`) et **clé d'idempotence** pour les écritures rejouables
  (synchronisation hors ligne).
- Erreurs en français via `app/core/errors.py` (`NotFound`, `Forbidden`, `Conflict`, `ValidationFailed`…),
  format : `{"detail", "code", "fields"}`.
- Migrations **réversibles**, couche service, pagination, aucun secret dans le code.

## Ajouter un module (assistants)

1. Créer `app/modules/<nom>/` avec `models.py` (hériter de `CountryBase`, ou `CentralBase` pour de la
   configuration pure), `schemas.py`, `service.py`, `router.py` et `permissions.py`.
2. Dans `permissions.py`, déclarer les écrans :
   `register("<nom>", {"<nom>.ecran": "Libellé", ...})`.
3. Ajouter le module à `MODULES` dans [`app/modules/__init__.py`](app/modules/__init__.py).
4. Protéger les routes : `ctx: Ctx = Depends(require("<nom>.ecran", "create"))`. Si le module peut être
   désactivé par pays, ajouter aussi `Depends(module_enabled("<code_module>"))`.
5. Ajuster si besoin les droits par défaut des rôles dans
   [`app/modules/security/roles.py`](app/modules/security/roles.py), puis relancer `seed`.
6. Générer la migration : `python -m app.cli makemigration country "module <nom> : tables"`. Relire le fichier
   produit et vérifier que `downgrade()` défait tout.
7. Écrire les tests dans `tests/test_<nom>.py` (les fixtures de `conftest.py` donnent un client connecté par rôle).
8. Remplir la partie concernée du pont [`compat/router.py`](app/modules/compat/router.py), ou migrer l'écran
   du front vers la nouvelle route `/api/v1/...`.
9. Pour une écriture comptable, passer par le module 13 (comptabilité), jamais directement.

## Durcissement livré

- **Secrets de webhook chiffrés en base** (`SECRETS_KEY`, Fernet). Ne plus changer cette clé une fois en service.
- **Appareils autorisés** (`ENFORCE_DEVICES=true`) pour les rôles terrain (`DEVICE_ROLES`). Le premier téléphone
  est enregistré à la première connexion. Les suivants sont refusés tant qu'un superviseur n'a pas verrouillé ou
  effacé l'ancien (`MAX_DEVICES_PER_USER`). Un appareil n'appartient qu'à un seul compte. Le front envoie
  `X-Device-Id`.
- **Pilotes d'envoi réels** (`NOTIFY_DRIVER=providers`) : passerelle SMS HTTP, WhatsApp Business Cloud API, SMTP.
  Un canal non configuré est sauté (repli WhatsApp → SMS → e-mail).
- **Pas d'élévation de privilèges** : on n'accorde à un rôle que des droits qu'on détient soi-même, et on ne
  retire pas à son propre rôle la gestion des rôles (seul l'administrateur central est exempté).
- **Rétention des sauvegardes** : `BACKUP_RETENTION_DAYS` (30) en gardant toujours les `BACKUP_KEEP_MIN` (3)
  dernières de chaque base ; `GET /admin/backups/policy`.
- **Écrans front** branchés : Utilisateurs, Rôles & droits, Appareils, Journal d'audit (filtres, détail avant/après,
  vérification de la chaîne, export CSV), Sauvegardes, Apparence.
- **Garde-fou de production** : avec `APP_ENV=production`, l'API refuse de démarrer si une clé vaut encore
  « change-me », si la 2FA est coupée ou si `NOTIFY_DRIVER=log`.

## Reste à faire sur le socle

- Adapter `ProvidersDriver` au format exact du fournisseur SMS retenu, et créer les modèles de message WhatsApp
  approuvés par Meta (obligatoires hors de la fenêtre de 24 h).
- Tâche d'envoi des KPI pays vers la base centrale (les KPI consolidés lisent pour l'instant chaque pays).
- Production : retrait de `--reload` du service api, copie des sauvegardes hors du serveur.
- Inscription client par OTP, à refaire avec le module Clients.
- Supprimer le pont `compat` une fois les modules 4 à 12 livrés.
