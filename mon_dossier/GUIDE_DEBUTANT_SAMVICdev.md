# GUIDE DÉBUTANT — Projet GID PGI
### Tout ce qu'il faut savoir pour travailler sur le projet
*Rédigé pour AZONOUTCHOU (SAMVICdev) — 18 décembre 2026*

---

## 1. Le projet en 5 minutes (la logique, sans jargon)

GID est une application de **vente à crédit avec versements** pour trois pays :
**Togo, Niger, Mali**. Les clients achètent à crédit et remboursent par tranches.

Le projet a **deux parties** qui parlent entre elles :

```
Navigateur (ce que vous voyez)
        │
        ▼
┌─────────────────┐         ┌──────────────────────────────────────┐
│  FRONTEND       │ ──────► │  BACKEND (gid-api, FastAPI/Python)   │
│  React + Vite   │  /api   │                                      │
│  localhost:5174 │         │  ┌─────────┐ ┌─────────┐ ┌────────┐  │
└─────────────────┘         │  │Postgres │ │ Redis   │ │ Celery │  │
                            │  │4 bases  │ │files    │ │tâches  │  │
                            │  └─────────┘ └─────────┘ └────────┘  │
                            └──────────────────────────────────────┘
```

**Les 4 bases de données** (PostgreSQL) :

| Base | Rôle |
|---|---|
| `gid_central` | La **configuration** : pays, devises, plans de paiement, seuils, modules activés. Aucune donnée métier. |
| `gid_togo` | Toutes les données du **Togo** : clients, ventes, versements, stock… |
| `gid_niger` | Idem pour le **Niger** |
| `gid_mali` | Idem pour le **Mali** |

> **Règle d'or de l'isolation** : un utilisateur togolais ne voit JAMAIS les données du Mali.
> Chaque requête n'ouvre que la base de son pays. C'est pour ça qu'il y a 3 bases séparées.

**Les « modules »** : le backend est découpé en modules (security, integrations, blockchain,
central…). Chaque assistant de l'équipe a les siens. Un module = 4 fichiers :
`models.py` (tables), `service.py` (logique), `router.py` (routes API), `permissions.py` (droits).

**Les tâches de fond (Celery + Redis)** : tout ce qui ne doit pas bloquer une requête
web tourne en arrière-plan : envoi des webhooks, ancrage blockchain, notifications,
sauvegardes. Le « beat » est le réveil qui lance ces tâches toutes les 15-60 secondes.

---

## 2. Démarrer le projet (les commandes, une par une)

### Ouvrir un terminal

Sous Windows avec cet outil : l'onglet terminal de Devin, ou `cmd`/`PowerShell`.
**Toujours se placer dans le bon dossier d'abord** :

```bash
cd C:\Users\ADN\Desktop\projet_gid
```

> Tout ce qui suit se tape **dans ce dossier** (la racine du projet), sauf indication contraire.

### Étape 1 — Vérifier que Docker Desktop tourne

Docker Desktop doit être **ouvert** (icône baleine dans la barre des tâches).
Si les conteneurs ne répondent pas, c'est souvent lui qui s'est arrêté.

```bash
docker ps
```

- Si ça affiche une erreur ou une liste vide → Docker Desktop est arrêté, relancez-le.
- Si ça affiche des lignes `projet_gid-...` → tout va bien.

### Étape 2 — Lancer toute la stack backend

```bash
docker compose up -d
```

Décryptage : `docker compose` = « gère les conteneurs définis dans docker-compose.yml » ;
`up` = démarre ; `-d` = en arrière-plan (detached, vous récupérez la main).

Au premier lancement, Docker **télécharge les images** (peut prendre 10-30 min selon le réseau).
Ensuite c'est rapide.

### Étape 3 — Vérifier que tout est là

```bash
docker compose ps
```

Vous devez voir **6 lignes** avec le statut `Up` (ou `healthy` pour postgres) :

| Nom | Rôle |
|---|---|
| `projet_gid-postgres-1` | La base de données |
| `projet_gid-redis-1` | La file de tâches |
| `projet_gid-api-1` | L'API (le cerveau) |
| `projet_gid-worker-1` | Exécute les tâches Celery |
| `projet_gid-beat-1` | Le planificateur (réveille le worker) |
| `projet_gid-migrate-1` | `Exited (0)` = normal, il a juste appliqué les migrations puis quitté |

### Étape 4 — Lancer le frontend

```bash
cd gid-frontend
npm run dev -- --port 5174 --host
```

- `cd gid-frontend` : entre dans le dossier du frontend
- `npm run dev` : lance le serveur de développement React
- `-- --port 5174` : tout ce qui est après `--` va à Vite (l'outil frontend)
- `--host` : accessible depuis d'autres appareils du réseau

**Laissez ce terminal ouvert** — si vous le fermez, le site s'arrête.

Puis ouvrez : **http://localhost:5174**

### Étape 5 — Tester la connexion

Sur la page de connexion :

| Onglet | Identifiant | Mot de passe |
|---|---|---|
| **E-mail** | `admin@gmail.com` | `password123` |
| **Téléphone** | `90003344` (sans indicatif) | `password` → superviseur |
| **Téléphone** | `90123456` | `password` → client |

---

## 3. Les commandes du quotidien (et ce qu'elles font VRAIMENT)

### Docker — le plus important

| Commande | Effet | Quand l'utiliser |
|---|---|---|
| `docker compose up -d` | Démarre tout | Le matin, après un crash, après `down` |
| `docker compose ps` | Liste les conteneurs + leur état | **Pour diagnostiquer** : quelque chose ne répond pas ? |
| `docker compose logs api --tail 50` | Dernières lignes du journal de l'API | Une erreur 500 ? Regardez ici en premier |
| `docker compose logs worker --tail 50` | Journal des tâches de fond | Un webhook ou un ancrage n'est pas parti ? |
| `docker compose restart api` | Redémarre un seul service | Après modification du code (l'API a `--reload` mais pas toujours fiable) |
| `docker compose restart worker beat` | Redémarre les tâches de fond | **Obligatoire après avoir modifié `app/worker.py`** — ils chargent le code au démarrage |
| `docker compose down` | Arrête tout | Fin de journée (les données restent dans les volumes) |
| `docker compose up migrate` | Rejoue migrations + seed | Après avoir ajouté une migration |

> ⚠️ **Piège classique** : `Exited (255)` sur postgres/redis = Docker Desktop a planté ou
> le PC a dormi. `docker compose up -d` suffit pour tout relancer. Si ça persiste,
> quittez et rouvrez Docker Desktop.

### Backend — base de données et migrations

| Commande | Où | Effet |
|---|---|---|
| `docker compose run --rm api python -m app.cli migrate` | racine projet | Applique les migrations sur les 4 bases |
| `docker compose run --rm api python -m app.cli makemigration country "message"` | racine | **Génère** une migration après avoir modifié les modèles |
| `docker compose run --rm api python -m app.cli seed` | racine | Recharge les données de démo (idempotent) |
| `docker compose run --rm api python -m app.cli verify-audit` | racine | Vérifie que les journaux d'audit n'ont pas été falsifiés |

> `--rm` = supprime le conteneur après exécution. `run` = « exécute une commande dans l'image api ».

### Tests

| Commande | Où | Effet |
|---|---|---|
| `docker compose run --rm api pytest -x -q` | racine | **Toute la suite** de tests (~80) |
| `docker compose run --rm api pytest tests/test_blockchain.py -x -q` | racine | Un seul fichier de tests |
| `docker compose run --rm api pytest -k "ancre"` | racine | Les tests dont le nom contient « ancre » |

**Comment les tests marchent** (important) : ils ne touchent JAMAIS vos vraies bases.
Au démarrage, ils **détruisent et recréent** 4 bases jetables `gidtest_*`, y appliquent
les migrations Alembic (donc vos migrations sont testées), chargent le seed, puis
lancent les tests contre l'API en mémoire. Comptez ~1 min pour toute la suite.

### Git — vos branches

```bash
git status              # qu'est-ce qui a changé ?
git add <fichiers>      # prépare le commit
git commit -m "message" # enregistre
git push                # envoie sur GitHub
```

**Règles absolues** :
- Une branche par module : `module/blk`, `module/api`…
- Auteur = `AZONOUTSOU Kossi SAMVICdev <samuelazovic@gmail.com>` — **jamais de co-auteur**
- Ne jamais commiter : `.env`, `node_modules/`, `JOURNAL_SAMVICdev.md`, `mon_dossier/`

---

## 4. Voir les bases de données (concrètement)

### Méthode 1 — en ligne de commande (le plus simple)

Ouvrez un terminal dans `projet_gid` et tapez :

```bash
# Se connecter à la base du Togo
docker compose exec postgres psql -U gid -d gid_togo

# Une fois dans psql (>), essayez :
\dt                          # liste toutes les tables
\d anchor                    # décrire la table anchor (colonnes, types)
SELECT * FROM anchor LIMIT 5;# les 5 dernières ancres
\q                           # quitter
```

Les autres bases : `gid_niger`, `gid_mali`, `gid_central` (remplacez `gid_togo`).

### Méthode 2 — une requête directe sans entrer dans psql

```bash
docker compose exec postgres psql -U gid -d gid_togo -c "SELECT id, statut, tx_id FROM anchor"
```

### Méthode 3 — interface graphique (optionnel)

Installez **DBeaver** ou **pgAdmin**, connexion :
- Hôte : `localhost` · Port : **5433** · Base : `gid_togo` · User : `gid` · Mot de passe : `gid`

> Le port est **5433** (pas 5432) — c'est dans `docker-compose.yml` pour ne pas
> entrer en conflit avec un PostgreSQL déjà installé sur la machine.

### Tables utiles à connaître

| Table | Contenu |
|---|---|
| `anchor` | Les demandes d'ancrage blockchain (module BLK) |
| `anchor_registry` (dans `gid_central`) | La preuve centrale des ancres |
| `app_user` | Les comptes utilisateurs |
| `role`, `permission`, `user_role` | Les droits |
| `audit_log` | Le journal infalsifiable de toutes les actions |
| `api_client`, `webhook_subscription`, `webhook_delivery` | Les intégrations |
| `notification_outbox` | La file des SMS/WhatsApp/e-mails |

---

## 5. Comment l'API se teste « à la main »

L'API est documentée en direct sur **http://localhost:8000/docs** (Swagger UI) :
cliquez sur une route, « Try it out », exécutez — c'est le moyen le plus simple.

En ligne de commande (ce que j'utilise) :

```bash
# 1. Se connecter → récupérer le jeton
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"admin@gmail.com","password":"password123"}'

# → la réponse contient "accessToken":"eyJ..."

# 2. Utiliser le jeton sur une route protégée
curl http://localhost:8000/api/v1/blockchain/anchors \
  -H "Authorization: Bearer eyJ..." \
  -H "X-Device-Id: mon-test"
```

> Le jeton expire en **15 minutes**. Si `401`, reconnectez-vous.
> `X-Country: NE` permet (admin/direction seulement) de travailler sur un autre pays.

### Vérifier la blockchain (module BLK)

```bash
# Demander un ancrage
curl -X POST http://localhost:8000/api/v1/blockchain/anchors \
  -H "Authorization: Bearer JWT" -H "Content-Type: application/json" \
  -d '{"objetType":"contrat","objetId":"123e4567-e89b-42d3-a456-426614174000","payload":{"reference":"TEST-1","montant":1000}}'

# Vérifier publiquement (comme un scan QR — sans jeton !)
curl http://localhost:8000/api/v1/blockchain/verify/TG/<id-de-l-ancre>
```

L'ancrage est **asynchrone** : statut `en_file` d'abord, puis le worker le passe à `ancre`
avec `txId` et `bloc` (~60 s max via le beat, ou immédiatement si vous appelez la tâche).

---

## 6. Le cycle de développement d'un module (la méthode de l'équipe)

```
1. Lire le schéma SQL du module dans mon_dossier/
2. git checkout main && git checkout -b module/<nom>
3. Créer app/modules/<nom>/ (models, service, router, permissions)
4. L'enregistrer dans app/modules/__init__.py → MODULES
5. docker compose run --rm api python -m app.cli makemigration country "module <nom> : ..."
6. docker compose up migrate        # applique sur TG + NE + ML
7. Écrire les tests tests/test_<nom>.py
8. pytest jusqu'à ce que ce soit vert
9. Commit (auteur SAMVICdev, sans co-auteur) + push
10. Demander la revue croisée (vous relisez la sécurité de tous)
```

**Pièges à éviter** :
- ❌ Modifier les tables d'un autre module → passez par son service
- ❌ SQL à la main en base → uniquement Alembic
- ❌ Données personnelles dans un payload webhook ou une empreinte blockchain
- ❌ Commiter sans tests → la revue est refusée
- ❌ Oublier de redémarrer worker/beat après modification de `worker.py`

---

## 7. Dépannage rapide (les pannes qu'on a déjà vues)

| Symptôme | Cause probable | Solution |
|---|---|---|
| Page blanche / « erreur interne » au login | postgres ou redis arrêté | `docker compose up -d` |
| `docker` dit « pipe introuvable » | Docker Desktop arrêté | Relancer Docker Desktop, attendre la baleine stable |
| Frontend ne démarre pas : « another Vite dev process » | Verrou stale | `rm -rf gid-frontend/node_modules/.vite/lock` puis relancer |
| Modifications de `worker.py` sans effet | Worker pas redémarré | `docker compose restart worker beat` |
| `Can't locate revision` au migrate | Vous êtes sur une branche sans les fichiers de migration | Rebasez sur la branche qui les contient |
| ngrok : « host not allowed » | Vite bloque les domaines externes | `allowedHosts` déjà ajouté dans `vite.config.ts` |
| Login 401 | Jeton expiré (15 min) | Reconnectez-vous |

---

## 8. Les comptes et accès rapides

| Quoi | Où | Accès |
|---|---|---|
| Frontend | http://localhost:5174 | Comptes du tableau §2 |
| API + doc | http://localhost:8000/docs | Swagger interactif |
| Lien public (démo) | https://preamble-irritably-fritter.ngrok-free.dev | Via ngrok — « Visit Site » à la 1ʳᵉ visite |
| Bases | `docker compose exec postgres psql …` | voir §4 |
| Journal de travail | `JOURNAL_SAMVICdev.md` (local, jamais commité) | vos notes |
| Contrats d'API | `docs/contrats-api.md` | en validation par l'équipe |

**Rappel des règles du formateur** : respect du socle (modules 1-3 livrés) et de la charte
graphique, commits signés SAMVICdev sans co-auteur, journal local uniquement.

*Fin du guide — pour toute question, notez-la dans le journal et demandez.*
