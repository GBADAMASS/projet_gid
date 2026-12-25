# JOURNAL DE TRAVAIL — AZONOUTCHOU (SAMVICdev)

> **FICHIER LOCAL — NE JAMAIS COMMITER** (protégé par `.gitignore`).
> Auteur des commits : `AZONOUTSOU Kossi SAMVICdev <samuelazovic@gmail.com>` — sans co-auteur.

---

## 2026-12-17 — Reprise du projet PGI (refonte complète)

### Contexte
- Le projet a été **refondu** : nouveau backend `gid-api` (FastAPI + PostgreSQL multi-bases + Redis + Celery, Docker) remplace l'ancien Laravel `gid-backend` (supprimé du dépôt).
- Dispatch lu (`mon_dossier/GID PGI - Dispatch des taches aux assistants.md`) : **je suis AZONOUTCHOU** → modules **CFG, SEC, API, BLK** + relecture sécurité de tous les modules.
- Specs lues : schémas SQL (base centrale + base pays), cas d'utilisation (UC-10, UC-17 notamment), README, AGENTS.md.

### Actions réalisées
- Inventaire de `main` : socle modules 1–3 livré (central, security, integrations, compat).
- `docker compose up -d --build` : images téléchargées (réseau lent), 5 conteneurs up (postgres, redis, migrate, api, worker, beat).
- Migrations + seed OK sur les 4 bases (centrale, TG, NE, ML).
- Test login `admin@gmail.com` / `password123` → JWT valide ✅
- Frontend React démarré sur **http://localhost:5174** (le 5173 est occupé par un autre projet local).
- `.gitignore` racine créé : journal, cahier des charges, maquettes Stitch exclus.

### État
- API : http://localhost:8000 · Docs : http://localhost:8000/docs
- Front : http://localhost:5174
- Comptes démo : admin@gmail.com/password123 · superviseur +228 90 00 33 44 / password

### À faire / en discussion
- Vérifier le rendu frontend avec le dirigeant.
- Périmètre AZO : finir API (clients API, webhooks signés) et BLK (ancrage idempotent, QR).
- Manque : fichier « Prompts des modules » (CFG/SEC/API/BLK) non présent dans mon_dossier.

---

## 2026-12-17 — Module BLK livré (branche `module/blk`)

### Ce qui a été fait
- **Nouveau module `app/modules/blockchain/`** (models, service, router, permissions) — tables pays :
  `anchor`, `smart_contract_instance`, `contract_event`, `verification_log` ; table centrale : `anchor_registry`.
- **Ancrage idempotent** : `POST /blockchain/anchors` calcule une empreinte SHA-256 canonique ;
  `(objet_type, objet_id, hash)` unique → même empreinte = même ancre (`cree:false`). Aucune donnée personnelle.
- **File asynchrone** : tâche Celery `gid.submit_anchors` (beat 60 s) soumet les `en_file` au réseau ;
  adaptateur `mock` déterministe en dev (`BLOCKCHAIN_DRIVER`/`BLOCKCHAIN_URL` pour le réseau privé réel) ;
  retry avec `tentatives`, statut `echec` après 10 essais, endpoint `POST /anchors/{id}/retry` (motif obligatoire).
- **Registre central** : chaque ancre confirmée écrit dans `central.anchor_registry` (ajout seul, sans données métier).
- **Vérification publique QR** : `GET /blockchain/verify/{country}/{anchor_id}` sans auth → recoupe base pays
  + registre central, journalise dans `verification_log` (ajout seul). Route connectée : `/anchors/{id}/verification`.
- **Contrats intelligents** : CRUD `smart_contract_instance` (6 types du schéma) + journal `contract_event`.
- **Triggers ajout-seul** (`forbid_update_delete`) sur `contract_event`, `verification_log`, `anchor_registry` — conforme au schéma PGI.
- **Droits** : `blockchain.anchors`, `blockchain.contracts`, `blockchain.verify` ; superviseur et comptable ont la lecture.
- **Tests** : `tests/test_blockchain.py` (cycle complet idempotence → ancrage → vérif conforme, permissions, contrats).

### Vérifications
- Migration Alembic générée et appliquée : 3 bases pays + centrale (`migrate` OK, seed OK).
- E2E réel : ancre `versement` → worker → `statut=ancre`, `txId`, `bloc`, `canal=mock` → `verify` → `conforme:true`.
- `pytest` : **80 tests passent** (77 socle + 3 BLK).
- Correction en route : `country.code` est la PK (texte) de `central.country`, pas UUID → `country_code` FK.

### Points d'attention
- `sale_id` de `smart_contract_instance` est un UUID libre : la FK vers `sale` (module VTE, AGBOFIN) sera ajoutée par sa migration.
- Le réseau `mock` produit des tx déterministes ; brancher le vrai réseau via `BLOCKCHAIN_DRIVER` + `BLOCKCHAIN_URL`.
- `.gitignore` complété : `gid-backend/`, `mon_dossier/`, `vite-dev.log`, `.env`, `node_modules/` exclus.

### Audit module API (même jour)
- État : clients API à portée limitée, webhooks HMAC signés + retry ×8, outbox notifications avec repli — **solide**.
- Écarts : aucune route métier n'utilise `api_client()` ; EVENTS limité à 5 ; pas de gestion (désactivation/suppression/test) des abonnements webhook ; `notification_template` et `service_health` du schéma non implémentés (à trancher avec le CTO).

### Contrats d'API (branche `module/api`, commit `d64dbd5`)
- `docs/contrats-api.md` créé : règles communes (camelCase, FCFA entiers, UUID, idempotence),
  contrat BLK d'ancrage (implémenté), proposition des événements webhook, proposition VTE→ENC.
- **En attente de validation par l'équipe** (checklist en bas du document).
- Prochaine étape : gestion des abonnements webhook (point 3 de l'audit) sur `module/api`.

---

## 2026-12-23 — Revue sécurité des modules des autres (rôle transverse)

### Arrivée des modules
- `agbofin/module-cli` → `module/cli` (AGBOFIN : CLI, ~5 100 lig.)
- `module/enc`→`rec`→`cpt`→`rh` (BRICE : 4 modules, ~7 000 lig.)
- `module/cat` (AMIIR : CAT+STK+SUP+ESP, ~7 000 lig.)
- **Tout le monde a livré** ; `main` toujours au socle ; 4 têtes Alembic country à fusionner.

### Revues réalisées (rapports dans mon_dossier/, non commités)
- **CLI/AGBOFIN** : usurpation agence/commercial via body, IDOR sans filtre agence, codes clients/cartes factices (`CLI100000`), fausses fonctions, pagination non conforme → corrections requises.
- **RH/BRICE** : `get_db` inexistant → API plante à la fusion ; 103 routes RH sans aucun droit ; ENC : client peut créer un versement, pas de circuit 3 personnes, zéro audit ; webhook Mobile Money = stub → **refus de fusion**.
- **CAT/AMIIR** : le meilleur — module_enabled + require() + audit partout ; 1 faille : portal `client_id` libre → IDOR (un client peut voir le dossier d'un autre) → corriger puis fusion possible.

### Messages à transmettre
- AGBOFIN : points 1-3 du rapport CLI
- BRICE : get_db + require() d'abord, puis circuit 3 personnes + audit
- AMIIR : sécuriser le lien compte↔dossier client (preuve OTP sur le téléphone du dossier)

## 2026-12-23 (suite) — Module API : gestion des abonnements webhook

- `module/api` : 3 nouveaux endpoints dans `integrations/router.py` :
  - `PATCH /integrations/webhooks/{id}` — activer/désactiver (`integrations.webhooks:update`)
  - `DELETE /integrations/webhooks/{id}` — suppression douce motivée, historique conservé (204)
  - `POST /integrations/webhooks/{id}/test` — événement `test.ping` signé HMAC via la file (202)
- Schémas `WebhookPatch`, `TestDeliveryOut` ; audit sur chaque action (`webhook.toggle/delete/test`).
- Test `test_webhook_subscription_lifecycle` ajouté — **8/8 tests integrations passent**.
- Commit `a658e46`, poussé après merge de `origin/module/api` (le distant avait l'ancien commit contrats `d64dbd5` ; merge propre, `d5aeeb1`).
- Reste du périmètre API : trancher avec le CTO `notification_template`, `service_health`, routes métier `api_client()`.

## 2026-12-23 (suite 2) — Relecture correction AGBOFIN + état des autres

- `module/cli` @ `25c8e38` : AGBOFIN a corrigé les points critiques (usurpation, IDOR→404, pagination, codes factices). Vérifié dans le code → **quasi-fusionnable**.
- Point résiduel signalé : `commercial_id` encore libre pour les rôles non-agent (superviseur peut affecter à un commercial d'une autre agence) → réponse rédigée : `mon_dossier/REPONSE_revue_cli_AGBOFIN_SAMVICdev.md`.
- `module/cat` : date du commit rafraîchie mais **faille portal `client_id` toujours présente** (`link_dossier` accepte `body.client_id` sans preuve) → AMIIR n'a pas encore corrigé.
- BRICE (`module/enc`→`rh`) : **aucune correction poussée** depuis la revue.

## 2026-12-23 (suite 3) — Vérification corrections tous modules

- `module/cli` @ `432d9b4` : AGBOFIN a corrigé le point résiduel (`commercial_id` vérifié contre l'agence du superviseur) → **CLI VALIDÉE, fusionnable**. Réponse mise à jour : `mon_dossier/REPONSE_revue_cli_AGBOFIN_SAMVICdev.md`.
- `module/cat` : aucun nouveau commit, faille portal `client_id` toujours présente → AMIIR n'a pas corrigé.
- `module/enc`/`rec`/`cpt`/`rh` : aucun nouveau commit depuis la revue → BRICE n'a pas corrigé (`get_db` inexistant, routes sans droits, pas de circuit 3 personnes, zéro audit).
- Seul AGBOFIN a répondu à sa revue à ce jour.

## 2026-12-23 (suite 4) — Revue BRICE v2 (revérification complète)

- Aucune correction poussée sur `module/enc`/`rec`/`cpt`/`rh`.
- **Confirmé** : `rh/router.py` importe `get_db` inexistant (vérifié sur main) → API plante à la fusion.
- Couverture droits mesurée : enc 3/12 routes, rec 13/21, cpt 48/48 ✅, rh **0/103**.
- `audit.record` = **0 dans les 4 services** — aucune trace des opérations financières.
- Circuit espèces `declared→validated` en 1 appel, pas de 3 personnes.
- Webhook Mobile Money = stub TODO dans les deux versions.
- **Découverte majeure** : DEUX implémentations divergentes d'ENC — ancienne dans la chaîne rh (`18da1df`) vs nouvelle sur `module/enc` seule (`7793535`, avec notifications + frontend). Conflit de merge certain si on fusionne les deux. Question posée à BRICE : laquelle est la bonne ?
- Rapport v2 : `mon_dossier/REVIEW_module_rh_BRICE_SAMVICdev.md` — verdict refus de fusion, P0/P1/P2 listés.

## 2026-12-23 (suite 5) — Revue AMIIR v2 (revérification complète)

- `module/cat` @ `62dfcc5` : aucun nouveau commit — faille portal `client_id` toujours présente (`link_dossier` + `register/complete`).
- Mesures revérifiées : catalog 30 routes / stock 45 / supervision 16 / portal 11 — `require()`/`can()` et `audit.record` bien couverts partout, `agency_filter` sur supervision, IDs depuis le principal.
- Correctif précisé : le OTP prouve le téléphone mais pas le dossier → exiger `phone` OTP == `phone` du dossier client.
- Rapport v2 : `mon_dossier/REVIEW_module_cat_AMIIR_SAMVICdev.md`.
- **Bilan des 3 revues : seul AGBOFIN a corrigé. BRICE et AMIIR n'ont rien poussé.**

## 2026-12-24 — Audit de complétude des livraisons (dispatch : 4 modules chacun)

Vérifié sur les branches distantes :

| Assistant | Assignés | Backend | Migrations | Tests | Frontend | Verdict |
|---|---|---|---|---|---|---|
| AZO | CFG,SEC,API,BLK | ✅ | ✅ | ✅ | ✅ | Complet |
| AMIIR | CAT,STK,SUP,ESP | ✅ 4 modules | ✅ 3 | ✅ 4 fichiers | ✅ ~15 pages | Complet (1 faille portal) |
| AGBOFIN | CLI,REG,VTE,PAR | ⚠️ cli seul | ✅ | ✅ test_cli | ✅ | **MANQUE REG, VTE, PAR** |
| BRICE | ENC,REC,CPT,RH | ⚠️ éclaté sur 2 branches | ✅ 4 pays | ❌ **aucun test** | ⚠️ écrans sur module/enc seul | **Fragmenté + non testé** |

### BRICE — livraison fragmentée
- `module/rh` (chaîne) : ENC ancienne + REC + CPT + RH backend — **0 test, 0 écran frontend, get_db cassé**
- `module/enc` (seule) : ENC nouvelle + notifications + **tous les écrans front** (enc/rec/cpt/rh) — **0 test backend**
- Aucun des deux ne contient l'ensemble ; fusionner les deux = conflit sur `app/modules/enc/*`
- Le dispatch exige : « une demande de revue sans tests n'est pas relue » → BRICE ne peut pas être relu tant que les tests manquent

### AGBOFIN — 3 modules manquants
- VTE (vente/contrant/échelonnement) = cœur du métier, bloque ENC→PAR→CPT→RH en cascade
- REG (régie), PAR (parrainage) absents — aucune branche sur GitHub

## 2026-12-24 — Correctif portal (faille IDOR d'AMIIR) appliqué par AZO

- Demande utilisateur : corriger la partie d'AMIIR (faille lien dossier `client_id` libre).
- Branche `fix/portal-dossier-link` créée depuis `origin/module/cat`, commit `e2eb5be` (auteur SAMVICdev), **poussée**.
- Correctif : `portal/service.py` — `dossier_phone()` (lazy-import `cli.models.Client`, normalize_phone) + `assert_dossier_link_allowed()` ; `router.py` — `link_dossier` vérifie le téléphone du User ; `complete_registration` vérifie quand `client_id` fourni. Dossier introuvable/non vérifiable → 404/403.
- ⚠️ Limite assumée : tant que `module/cli` n'est pas fusionné, `dossier_phone` retourne None → **toute liaison dossier est refusée** (faille fermée, feature inactive — normal, les dossiers n'existent pas encore).
- Test `test_portal_cannot_link_foreign_or_unknown_dossier` ajouté — **2/2 tests portal passent** (docker exec api, car `compose run` butait sur les migrations blk vs cat).
- À faire : AMIIR merge `fix/portal-dossier-link` dans `module/cat` (ou le CTO) ; après fusion cli+cat, la vérif téléphone matchera automatiquement.

## 2026-12-24 — Vérification corrections BRICE (module/brice-corrige) + VTE AGBOFIN

### BRICE a poussé `module/brice-corrige` (5 commits de correction)
Corrigé et vérifié dans le code :
- ✅ `get_db` supprimé, 103 routes RH sur `require()` (103/103), enc 11/12 routes protégées
- ✅ `commercial_id` forcé depuis `ctx.principal` dans create_payment
- ✅ `audit.record` ajouté… mais **seulement dans enc** (3 appels) — rec/cpt/rh toujours 0
- ✅ 4 fichiers de tests ajoutés (test_enc/rec/cpt/rh)
- ⚠️ Webhook MM : signature HMAC présente MAIS secret = placeholder codé en dur "webhook_secret_placeholder" → toujours non fonctionnel
- ⚠️ Circuit espèces `declared→validated` toujours en 1 appel (problème 6 non traité)
- ⚠️ `client_id` encore libre dans PaymentCreate

### 🔴 BLOQUANT : chaîne Alembic cassée
- `brice-corrige` base = nouvelle ENC (`module/enc`, migration `63367e1f8adc` down=e12c87423466)
- mais `b783a2f2a2ba` (rec) pointe vers `f3372a636866` (ancienne migration ENC **absente**) → KeyError, migrate plante, tests en erreur au setup
- **Les tests n'ont pas pu s'exécuter** (6 min, erreur Alembic)
- Correctif : rebaser `down_revision` de b783a2f2a2ba sur 63367e1f8adc + vérifier cpt/rh

### AGBOFIN a poussé VTE sur module/cli (commit ab91a98)
- `app/modules/vte/` : models/schemas/service/router/permissions + migration `202624_vte_tables`
- 7 require() router, 1 audit — **mais AUCUN test_vte.py** (dispatch : pas de revue sans tests)
