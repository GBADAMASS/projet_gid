# GID PGI · Dispatch des tâches aux assistants

Auteur : Abdou-Akim GBADAMASSI, CTO, FIT-Entreprises · Version 1.0

Je répartis les 16 modules du GID PGI entre quatre assistants : **AZONOUTCHOU, AMIIR, AGBOFIN et BRICE**. Chacun prend un **ensemble cohérent de modules, de la base de données jusqu'à l'écran React**, pour qu'il n'y ait pas deux personnes sur la même table ou le même écran.

## 1. Répartition

| Assistant | Modules | Rôle |
| --- | --- | --- |
| AZONOUTCHOU | CFG, SEC, API, BLK | Socle technique et intégrations : configuration centrale, sécurité et droits, API publique et webhooks, contrats intelligents et ancrage |
| AMIIR | CAT, STK, SUP, ESP | Catalogue et stock (avancé compris), supervision, espace client |
| AGBOFIN | CLI, REG, VTE, PAR | Terrain et vente : clients et recensement, régie, vente et contrat, parrainage |
| BRICE | ENC, REC, CPT, RH | Argent et gestion : encaissement et preuves, relances, comptabilité, RH et paie |

Chaque assistant reçoit : le **prompt commun**, le **prompt de chacun de ses modules** (fichier « Prompts des modules »), le **cahier des charges**, les **cas d'utilisation**, les **processus** et le **SQL de sa part du schéma** (fichier « Modélisation de la base de données »).

## 2. Ordre de travail

| Phase | Qui | Livrable |
| --- | --- | --- |
| 0 · Socle | AZONOUTCHOU (CFG, SEC, API) | Dépôt, intégration continue, migrations Alembic, connexion aux bases pays, authentification, droits, journal d'audit, gabarit d'écran React partagé. Les autres commencent leurs migrations et écrans en parallèle, sur le schéma déjà livré |
| 1 · Données de base | AMIIR (CAT, STK), AGBOFIN (CLI, REG) | Catalogue, stock, clients, recensement hors ligne |
| 2 · Cœur commercial | AGBOFIN (VTE), BRICE (ENC) | Vente avec échelonnement et contrat, encaissement avec preuve et circuit de validation des espèces |
| 3 · Gestion | BRICE (REC, CPT, RH), AGBOFIN (PAR), AMIIR (SUP, ESP) | Relances, comptabilité, paie, parrainage, supervision, espace client |
| 4 · Contrats intelligents et recette | AZONOUTCHOU (BLK), tous | Ancrage et vérification par QR, tests de bout en bout selon les critères du cahier |

Le parrainage (PAR) attend la vente (VTE) et l'encaissement (ENC) ; la comptabilité (CPT) et la paie (RH) attendent les écritures automatiques des modules qui les alimentent.

## 3. Interfaces entre assistants à fixer en début de phase 1

| De | Vers | Ce qui est échangé |
| --- | --- | --- |
| VTE (AGBOFIN) | ENC (BRICE) | Vente, échéancier, montant dû par échéance |
| ENC (BRICE) | VTE, CPT | Versement validé, imputation sur échéance, déclencheur de commission |
| STK (AMIIR) | VTE (AGBOFIN) | Réservation, sortie de stock, article remis |
| VTE, ENC, STK | CPT (BRICE) | Événements qui génèrent une écriture automatique |
| PAR (AGBOFIN) | CPT, RH (BRICE) | Remise de parrainage, prime de paie, commission |
| Tous | BLK (AZONOUTCHOU) | Demande d'ancrage asynchrone et idempotente |
| Tous | SEC, API (AZONOUTCHOU) | Droits, journal d'audit, notifications, webhooks |

Chaque interface s'écrit d'abord en **contrat d'API (OpenAPI)** validé par les deux assistants concernés, avant tout code.

## 4. Règles communes

- **Un dépôt, une branche par module** (`module/stk`, `module/vte`…), fusion par demande de revue.
- **Propriété des tables** : chaque table du schéma appartient à un seul module ; les autres y accèdent par l'API ou un service, jamais par écriture directe.
- **Revue croisée** : AZONOUTCHOU relit la sécurité de tout le monde ; AMIIR relit AGBOFIN ; BRICE relit AMIIR ; AGBOFIN relit BRICE.
- **Migrations** : toute évolution de schéma passe par Alembic, identique pour les trois pays ; aucune modification manuelle de base.
- **Règles d'intégrité** : celles imposées en base (journaux en ajout seul, preuve des espèces, trois personnes sur un versement, écritures équilibrées, parrainage) ne se contournent jamais dans le code.
- **Tests** : chaque module livre les tests listés dans son prompt ; une demande de revue sans tests n'est pas relue.
- **Questions** : tout point non tranché du cahier (montants, pourcentages, durées de conservation) est remonté à moi, jamais codé en dur.

## 5. Message à envoyer à chacun

**AZONOUTCHOU** : « Tu prends le socle du GID PGI : CFG, SEC, API, puis BLK. Commence par le dépôt, l'intégration continue, les migrations et l'authentification : les trois autres en ont besoin dès la phase 1. Utilise le prompt commun puis les prompts CFG, SEC, API et BLK. Tu relis aussi la sécurité de tous les modules. »

**AMIIR** : « Tu prends le catalogue et le stock (avancé compris), puis la supervision et l'espace client. Commence par CAT et STK. Utilise le prompt commun puis les prompts CAT, STK, SUP et ESP. Tu définis avec AGBOFIN le contrat de réservation et de sortie de stock. »

**AGBOFIN** : « Tu prends les clients et le recensement, la régie, la vente avec contrat, puis le parrainage. Commence par CLI et REG, puis VTE. Utilise le prompt commun puis les prompts CLI, REG, VTE et PAR. Tu définis avec BRICE le contrat d'échéancier et d'imputation des versements. »

**BRICE** : « Tu prends l'encaissement et les preuves, les relances, la comptabilité, puis la RH et la paie. Commence par ENC, qui porte les règles les plus sensibles (preuve des espèces, trois personnes). Utilise le prompt commun puis les prompts ENC, REC, CPT et RH. Tu définis avec AGBOFIN le contrat d'échéancier et d'imputation, et avec chacun les événements qui génèrent une écriture. »

## 6. À confirmer

- La répartition suppose des charges comparables : si l'un d'eux a des compétences ou une disponibilité différentes (par exemple plus à l'aise en front qu'en base de données), on échange des modules sans changer les phases.
- Les dates de chaque phase restent à fixer avec chacun.
