# Module CLI · Périmètre et hypothèses

## Module 6 · Recensement et carnet client

**Développeur** : AGBOFIN  
**Lot** : 3  
**Dépend de** : Modules 1 (CFG), 2 (SEC), 4 (CAT)

---

## Fonctionnalités livrées (CLI-01 à CLI-13)

| Code | Libellé | Acteur | Tables concernées |
|------|---------|--------|-------------------|
| CLI-01 | Fiche de recensement en deux étapes, hors ligne, avec GPS et photo | Commercial | client, client_need, territory |
| CLI-02 | Enregistrement de l'empreinte avec consentement, ou de la signature | Commercial | client_biometric, client_consent |
| CLI-03 | Alerte de doublon sur téléphone, pièce et empreinte | Système | duplicate_alert, client |
| CLI-04 | Doublons repérés par proximité GPS | Superviseur | duplicate_alert, client |
| CLI-05 | Validation ou rejet de la fiche, à l'unité ou en lot, avec motif | Superviseur | census_validation, client |
| CLI-06 | Contre-visites tirées au hasard et taux de conformité | Superviseur | counter_visit, client |
| CLI-07 | Objectifs journaliers de recensement et jauge du commercial | Superviseur | census_target |
| CLI-08 | Carte client avec code et QR | Système | client_card |
| CLI-09 | Carnet numérique unique par client | Système | client_ledger_entry |
| CLI-10 | Détail par produit : échéancier, paiements, preuves, pièces | Utilisateurs autorisés | client_ledger_entry |
| CLI-11 | Rattachement du compte du client à son dossier | Client | client_account (module ESP) |
| CLI-12 | Import Excel des clients existants et des territoires | Administrateur | client_import_batch, client, territory |
| CLI-13 | Score de régularité vert, bleu, rouge | Système | regularity_score |

---

## Hypothèses

### H1 · Normalisation des numéros de téléphone
- Format attendu : indicatif pays (sans le +) + numéro, sans espaces ni caractères spéciaux
- Exemple : +228 90 12 34 56 → 22890123456
- La colonne `telephone_norm` de la table `client` contient cette forme normalisée
- La normalisation est effectuée par le service Python avant insertion

### H2 · Normalisation des numéros de pièce d'identité
- Espace pour alphanumérique, normalisation en majuscules et suppression des espaces
- La colonne `piece_numero_norm` contient la forme normalisée
- La normalisation est effectuée par le service Python avant insertion

### H3 · Idempotence par client_op_id
- Chaque opération hors ligne porte un UUID v7 côté client dans `client_op_id`
- Si un UUID déjà vu est reçu, l'opération est ignorée sans erreur
- Les tables concernées : `client` (client_op_id UNIQUE), `sale` (client_op_id UNIQUE), `payment` (client_op_id UNIQUE)

### H4 · Signature comme alternative à l'empreinte
- Si le client refuse l'empreinte, la signature manuscrite suffit
- La signature est stockée dans `client_consent.signature` (texte contenant le chemin ou le base64)
- L'empreinte n'est stockée que si `client_consent.consenti = true` et `client_consent.type = 'biometrie'`

### H5 · GPS capture avec tolérance d'imprécision
- La capture GPS est tentée, mais peut échouer ou être imprécise
- Si `client.gps` est NULL, le recensement reste possible (alerte aux superviseurs)
- La détection de doublons par GPS ne fonctionne que si les deux clients ont des coordonnées

### H6 · Photo obligatoire en production
- En dev, la photo peut être omise pour faciliter les tests
- En prod, `client.photo` doit être non NULL à la validation
- Le contrôle est effectué par le service Python, pas par la base

### H7 · Statut "archive" d'un client
- Un client peut passer en statut `archive` après une période d'inactivité (ex: 2 ans sans activité)
- Ce changement est fait par une tâche de fond, pas par l'utilisateur
- Le client archivé reste visible en lecture mais ne peut plus être modifié
- Ce mécanisme sera défini ultérieurement (module REC ou tâche dédiée)

### H8 · Statut "doublon" d'un client
- Un client repéré comme doublon passe en statut `doublon` avec `doublon_de_id` pointant vers le client original
- Le client doublon n'est pas supprimé mais marqué pour traçabilité
- Le superviseur peut confirmer ou écarter l'alerte via `duplicate_alert.statut`
- La fusion des dossiers n'est pas dans le périmètre (sera traitée si demandé)

### H9 · Création de la carte et du carnet
- La carte (`client_card`) et le carnet (`client_ledger_entry`) sont créés automatiquement à la validation du client
- Le code de la carte est généré : CLI + code client (ex: CLI000123)
- Le QR contient l'URL de l'espace client avec le code client en paramètre
- Le carnet est vide initialement ; les lignes sont ajoutées par VTE et ENC

### H10 · Isolation par pays
- Toutes les tables CLI vivent dans la base du pays (togo, niger, mali)
- Aucun accès croisé entre bases
- Le test d'isolation sera écrit à l'étape suivante

---

## Dépendances non livrées (mocks nécessaires)

### D1 · CFG · Centre de configuration central
- **Attendu** : modèles d'article (`article_type`), seuils de validation
- **Mock** : valeur par défaut `false` pour `article_type.unique_exemplaire`
- **Route mock** : `GET /central/article-types` retourne une liste vide

### D2 · SEC · Utilisateurs, rôles et sécurité
- **Attendu** : authentification, droits par écran, journal d'audit
- **Disponible** : déjà livré dans le socle
- **Utilisation** : dépendance de `require("cli", "action")` dans `app/core/deps.py`

### D3 · CAT · Catalogue multi-types
- **Attendu** : types d'article pour `client_need.article_type_code`
- **Mock** : valeur par défaut `terrain` pour les besoins de recensement
- **Route mock** : `GET /articles?types=` retourne une liste vide

### D4 · ENC · Encaissement et preuve de paiement
- **Attendu** : versements pour alimenter `client_ledger_entry`
- **Mock** : aucune écriture de carnet avant livraison d'ENC
- **Impact** : CLI-10 ne retourne que les ventes, pas les versements

### D5 · VTE · Vente et échelonnement
- **Attendu** : ventes pour alimenter `client_ledger_entry`
- **Mock** : aucune écriture de carnet avant livraison de VTE
- **Impact** : CLI-10 ne retourne que les versements, pas les ventes

### D6 · ESP · Espace client
- **Attendu** : `client_account` pour CLI-11
- **Mock** : route mockée `/clients/{id}/account-link` qui retourne un succès sans créer le compte
- **Impact** : CLI-11 livrée mais non fonctionnelle jusqu'à ESP

---

## Lien fonctionnalité ↔ Tables

| Fonctionnalité | Tables en lecture | Tables en écriture |
|---------------|------------------|-------------------|
| CLI-01 | territory | client, client_need |
| CLI-02 | — | client_consent, client_biometric |
| CLI-03 | client | duplicate_alert |
| CLI-04 | client, duplicate_alert | duplicate_alert |
| CLI-05 | client | census_validation, client (statut) |
| CLI-06 | client | counter_visit |
| CLI-07 | app_user | census_target |
| CLI-08 | client | client_card |
| CLI-09 | client_ledger_entry | — (lecture seule, alimenté par VTE/ENC) |
| CLI-10 | client_ledger_entry, sale, installment, payment, payment_proof | — |
| CLI-11 | client | client_account (module ESP) |
| CLI-12 | — | client_import_batch, client, territory |
| CLI-13 | installment, payment | regularity_score |

---

## Extensions PostgreSQL requises

- `pgcrypto` : pour chiffrage de l'empreinte (`client_biometric.modele_chiffre`)
- `postgis` : pour GPS (`client.gps`) et détection de doublons par proximité
- `pg_trgm` : pour recherche approchée sur nom et téléphone (index `tx_client_nom`, `tx_client_tel`)
- `btree_gist` : déjà chargé pour d'autres règles d'intégrité

Ces extensions sont déjà créées dans le SQL de la base pays (lignes 3-6).

---

## Index et règles d'intégrité CLI

### Index de recherche approchée (doublons)
```sql
CREATE INDEX tx_client_nom ON gid.client USING gin (nom gin_trgm_ops);
CREATE INDEX tx_client_tel ON gid.client USING gin (telephone_norm gin_trgm_ops);
```

### Index de doublons exacts
```sql
CREATE INDEX ix_client_telephone_norm ON gid.client (telephone_norm);
CREATE INDEX ix_client_piece_numero_norm ON gid.client (piece_numero_norm);
```

### Index GPS (PostGIS)
```sql
CREATE INDEX gx_client_gps ON gid.client USING gist (gps);
```

### Règles d'intégrité spécifiques CLI
- `client_ledger_entry` en ajout seul (déclencheur `trg_client_ledger_entry_ro`)
- `census_validation` en ajout seul (déclencheur `trg_census_validation_ro`)

### Tables en ajout seul (déjà définies dans le SQL)
- `client_ledger_entry` : journal du carnet client
- `census_validation` : journal des décisions de validation

Ces tables ne peuvent être ni modifiées ni supprimées après insertion.
