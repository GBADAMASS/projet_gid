# Module CLI · Plan des migrations Alembic

## Contexte

- Base : PostgreSQL 16
- Schéma : `gid` (déjà créé dans les migrations du socle)
- Extensions : `pgcrypto`, `postgis`, `pg_trgm`, `btree_gist` (déjà créées dans le socle)
- Pays : togo, niger, mali (chaque pays a sa propre base)

---

## Ordre des migrations

### Migration 1 : Extension et schéma (déjà livré par le socle)
- **Nom** : `socle_pays_extensions`
- **Contenu** : création des extensions et du schéma `gid`
- **Statut** : HYPOTHÈSE - à vérifier (le nom exact de la migration n'est pas confirmé dans le dépôt)

### Migration 2 : Tables CLI
- **Nom** : `module_cli_tables`
- **Contenu** : création des 13 tables CLI
- **Dépend de** : `socle_pays_extensions`
- **Tables créées** (dans l'ordre) :
  1. `territory` (indépendante)
  2. `client` (dépend de territory)
  3. `client_consent` (dépend de client)
  4. `client_biometric` (dépend de client_consent)
  5. `client_card` (dépend de client)
  6. `client_need` (dépend de client)
  7. `census_validation` (dépend de client)
  8. `census_target` (dépend de app_user)
  9. `counter_visit` (dépend de client)
  10. `duplicate_alert` (dépend de client)
  11. `regularity_score` (dépend de client)
  12. `client_import_batch` (indépendante)
  13. `client_ledger_entry` (dépend de client)

### Migration 3 : Clés étrangères CLI
- **Nom** : `module_cli_foreign_keys`
- **Contenu** : ajout des FK vers les tables du socle et entre tables CLI
- **Dépend de** : `module_cli_tables`, `socle_pays_modules_2_et_3` (HYPOTHÈSE - nom à vérifier, pour app_user, agency)
- **FK vers le socle** :
  - `territory.agency_id` → `agency.id`
  - `client.territory_id` → `territory.id`
  - `client.commercial_id` → `app_user.id`
  - `client.agency_id` → `agency.id`
  - `client.doublon_de_id` → `client.id` (auto-référence)
  - `census_validation.valideur_id` → `app_user.id`
  - `census_target.commercial_id` → `app_user.id`
  - `counter_visit.superviseur_id` → `app_user.id`
  - `client_import_batch.importe_par` → `app_user.id`
- **Colonnes sans FK (dépendances VTE/ENC)** :
  - `client_ledger_entry.sale_id` : colonne créée sans contrainte FK
  - `client_ledger_entry.installment_id` : colonne créée sans contrainte FK
  - `client_ledger_entry.payment_id` : colonne créée sans contrainte FK
- **Note** : Les FK vers `sale`, `installment` et `payment` (lignes 2291-2293 du SQL officiel) seront ajoutées par les migrations des modules VTE (sale, installment) et ENC (payment).

### Migration 4 : Index CLI
- **Nom** : `module_cli_indexes`
- **Contenu** : création des index pour performances et détection de doublons
- **Dépend de** : `module_cli_foreign_keys`
- **Index créés** :
  ```sql
  -- Index FK
  CREATE INDEX ix_territory_parent_id ON gid.territory (parent_id);
  CREATE INDEX ix_territory_agency_id ON gid.territory (agency_id);
  CREATE INDEX ix_client_telephone_norm ON gid.client (telephone_norm);
  CREATE INDEX ix_client_piece_numero_norm ON gid.client (piece_numero_norm);
  CREATE INDEX ix_client_territory_id ON gid.client (territory_id);
  CREATE INDEX gx_client_gps ON gid.client USING gist (gps);
  CREATE INDEX ix_client_commercial_id ON gid.client (commercial_id);
  CREATE INDEX ix_client_agency_id ON gid.client (agency_id);
  CREATE INDEX ix_client_doublon_de_id ON gid.client (doublon_de_id);
  CREATE INDEX ix_client_consent_client_id ON gid.client_consent (client_id);
  CREATE INDEX ix_client_biometric_consent_id ON gid.client_biometric (consent_id);
  CREATE INDEX ix_client_need_client_id ON gid.client_need (client_id);
  CREATE INDEX ix_census_validation_client_id ON gid.census_validation (client_id);
  CREATE INDEX ix_census_validation_valideur_id ON gid.census_validation (valideur_id);
  CREATE INDEX ix_census_target_commercial_id ON gid.census_target (commercial_id);
  CREATE INDEX ix_counter_visit_client_id ON gid.counter_visit (client_id);
  CREATE INDEX ix_counter_visit_superviseur_id ON gid.counter_visit (superviseur_id);
  CREATE INDEX ix_duplicate_alert_client_id ON gid.duplicate_alert (client_id);
  CREATE INDEX ix_duplicate_alert_client_existant_id ON gid.duplicate_alert (client_existant_id);
  CREATE INDEX ix_client_import_batch_importe_par ON gid.client_import_batch (importe_par);
  CREATE INDEX ix_client_ledger_entry_client_id ON gid.client_ledger_entry (client_id);
  
  -- Index recherche approchée (pg_trgm)
  CREATE INDEX tx_client_nom ON gid.client USING gin (nom gin_trgm_ops);
  CREATE INDEX tx_client_tel ON gid.client USING gin (telephone_norm gin_trgm_ops);
  ```

### Migration 5 : Déclencheurs de mise à jour
- **Nom** : `module_cli_triggers_update`
- **Contenu** : déclencheurs `updated_at` pour les tables CLI
- **Dépend de** : `module_cli_indexes`
- **Déclencheurs créés** :
  ```sql
  CREATE TRIGGER trg_territory_upd BEFORE UPDATE ON gid.territory FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_upd BEFORE UPDATE ON gid.client FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_consent_upd BEFORE UPDATE ON gid.client_consent FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_biometric_upd BEFORE UPDATE ON gid.client_biometric FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_card_upd BEFORE UPDATE ON gid.client_card FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_need_upd BEFORE UPDATE ON gid.client_need FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_census_target_upd BEFORE UPDATE ON gid.census_target FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_counter_visit_upd BEFORE UPDATE ON gid.counter_visit FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_duplicate_alert_upd BEFORE UPDATE ON gid.duplicate_alert FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_regularity_score_upd BEFORE UPDATE ON gid.regularity_score FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER trg_client_import_batch_upd BEFORE UPDATE ON gid.client_import_batch FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  ```

### Migration 6 : Règles d'intégrité (journaux en ajout seul)
- **Nom** : `module_cli_integrity`
- **Contenu** : déclencheurs pour interdire UPDATE/DELETE sur les journaux CLI
- **Dépend de** : `module_cli_triggers_update`
- **Fonction** : réutilisation de `gid.forbid_update_delete()` (déjà créée dans le socle, ligne 3036-3046 du SQL)
- **Déclencheurs créés** (seulement les deux tables CLI) :
  ```sql
  CREATE TRIGGER trg_census_validation_ro BEFORE UPDATE OR DELETE ON gid.census_validation FOR EACH ROW EXECUTE FUNCTION gid.forbid_update_delete();
  CREATE TRIGGER trg_client_ledger_entry_ro BEFORE UPDATE OR DELETE ON gid.client_ledger_entry FOR EACH ROW EXECUTE FUNCTION gid.forbid_update_delete();
  ```
- **Important** : Le SQL officiel (ligne 3041-3046) contient une boucle qui crée des déclencheurs RO pour 13 tables de tous les modules. La migration CLI ne doit PAS exécuter cette boucle globale, seulement créer ses deux déclencheurs. La boucle globale sera exécutée par le module qui la possède (à déterminer).

---

## Extensions PostgreSQL

Les extensions suivantes sont déjà créées dans le socle (migration HYPOTHÈSE `socle_pays_extensions` - nom exact à vérifier) :

| Extension | Utilisation CLI |
|-----------|-----------------|
| `pgcrypto` | Chiffrage de l'empreinte (`client_biometric.modele_chiffre`) |
| `postgis` | GPS (`client.gps`) et proximité pour détection de doublons |
| `pg_trgm` | Recherche approchée sur nom et téléphone (index GIN) |
| `btree_gist` | Utilisé par d'autres règles d'intégrité (exclusion) |

**Note** : Les extensions ne sont pas recréées dans les migrations CLI. Elles sont supposées exister.

---

## Index de recherche approchée sur client

L'index pg_trgm permet la recherche de doublons par similarité :

```sql
CREATE INDEX tx_client_nom ON gid.client USING gin (nom gin_trgm_ops);
CREATE INDEX tx_client_tel ON gid.client USING gin (telephone_norm gin_trgm_ops);
```

**Utilisation** :
- Recherche de clients par nom partiel : `WHERE nom % 'KOUASSI'`
- Recherche de clients par téléphone partiel : `WHERE telephone_norm % '2289012'`

**Seuil de similarité** : par défaut 0.3, configurable via `set_limit()`

---

## Règles d'intégrité qui touchent CLI

### Règles définies dans le SQL (section 6 du prompt)

#### R1 · Journaux en ajout seul
- Tables concernées : `census_validation`, `client_ledger_entry`
- Mécanisme : déclencheur `forbid_update_delete()` sur UPDATE/DELETE
- **Conforme** : Le SQL inclut ces tables dans la liste (ligne 3041)

#### R2 · Un client peut être marqué comme doublon d'un autre
- Table : `client.doublon_de_id` → `client.id`
- Contrainte : FK auto-référente
- **Conforme** : Le SQL définit cette FK (ligne 2275)

#### R3 · Recherche approchée pour détection de doublons
- Index : `tx_client_nom`, `tx_client_tel` (GIN avec pg_trgm)
- **Conforme** : Le SQL définit ces index (lignes 3075-3076)

#### R4 · Proximité GPS pour détection de doublons
- Index : `gx_client_gps` (GIST avec PostGIS)
- **Conforme** : Le SQL définit cet index (ligne 2647)

---

## Écarts entre le SQL et les règles de la section 6 du prompt

### Écart 1 · Table `client_ledger_entry` et dépendances VTE/ENC
- **Prompt section 6** : "Le carnet est unique par client et se met à jour à chaque opération."
- **SQL** : La table `client_ledger_entry` existe avec des FK vers `sale`, `installment`, `payment` (lignes 2291-2293)
- **Problème** : Ces FK pointent vers des tables qui n'existent pas encore (modules VTE et ENC non livrés)
- **Solution** : La migration CLI crée les colonnes `sale_id`, `installment_id`, `payment_id` sans contrainte FK. Les FK seront ajoutées par les migrations des modules VTE (sale, installment) et ENC (payment).
- **Note** : Les colonnes sont déjà nullable dans le SQL (pas de NOT NULL).

### Écart 2 · Table `census_validation` et motif obligatoire
- **Prompt section 6** : "La validation exige un motif en cas de rejet."
- **SQL** : La colonne `motif` existe mais n'est pas obligatoire (pas de `NOT NULL`)
- **Solution** : La contrainte sera appliquée au niveau service Python, et un test sera écrit. Ajouter à `questions.md` la proposition d'un déclencheur ou d'une contrainte CHECK côté base.
- **Note** : Le service vérifiera `motif` si `decision = 'rejete'`.

### Écart 3 · Statut "archive" et "doublon"
- **Prompt section 6** : Ces statuts sont mentionnés mais leur mécanisme n'est pas détaillé
- **SQL** : Les statuts existent dans le CHECK : `('local', 'synchronise', 'a_valider', 'actif', 'rejete', 'doublon', 'archive')`
- **Problème** : Le passage en "archive" n'est pas automatisé dans le SQL
- **Solution** : Ce sera une tâche de fond à définir ultérieurement
- **Note** : L'écart est noté dans `questions.md`

### Écart 4 · Consentement biométrique
- **Prompt section 6** : "Le consentement biométrique est obligatoire, horodaté et versionné ; si le client refuse, la signature suffit."
- **SQL** : La table `client_biometric` a une FK vers `client_consent` mais rien n'empêche une empreinte avec `consenti = false` ou un type différent de 'biometrie'.
- **Solution** : La vérification sera faite au niveau service Python, et un test sera écrit. Ajouter à `questions.md` la proposition d'un déclencheur ou d'une contrainte CHECK côté base.

### Écart 5 · Création de la carte et du carnet
- **Prompt section 6** : "La validation crée le client actif, sa carte et son carnet."
- **SQL** : Les tables existent mais aucun déclencheur ne crée automatiquement la carte ou le carnet
- **Solution** : La création sera faite par le service Python lors de la validation
- **Note** : Pas de déclencheur en base pour éviter la logique métier dans la base

---

## Commandes de génération des migrations

**HYPOTHÈSE** : La commande `python -m app.cli makemigration` est vérifiée dans le dépôt (voir `app/cli.py` ligne 45). Le nom de la migration pour les extensions (`socle_pays_extensions`) et le nom de la migration du socle modules 2 et 3 (`socle_pays_modules_2_et_3`) sont confirmés.

```bash
# Génération de la migration des tables
python -m app.cli makemigration country "module cli : tables"

# Génération de la migration des FK
python -m app.cli makemigration country "module cli : foreign keys"

# Génération de la migration des index
python -m app.cli makemigration country "module cli : indexes"

# Génération de la migration des déclencheurs
python -m app.cli makemigration country "module cli : triggers"

# Génération de la migration des règles d'intégrité
python -m app.cli makemigration country "module cli : integrity"

# Application des migrations
python -m app.cli migrate
```

---

## Test d'isolation par pays

Un test d'isolation sera écrit à l'étape suivante (tests) pour vérifier que :
- Un client créé dans la base togo n'est pas visible dans la base niger
- Les tables CLI n'ont pas de clé étrangère vers une table d'un autre pays
- La connexion est toujours résolue vers la base du pays de l'utilisateur
