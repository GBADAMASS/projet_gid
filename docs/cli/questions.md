# Module CLI · Questions et points non tranchés

## Décisions prises (remplaçant les hypothèses précédentes)

### D1 · Comparaison des empreintes (Q1, Q6)
- **Décision** : Option 2 (hash) rejetée, option 3 rejetée, option 4 rejetée.
- **Implémentation** : Ne pas coder la comparaison d'empreintes. Créer une interface `FingerprintMatcher` avec une implémentation factice marquée MOCK. Le chef IT choisira le lecteur et l'algorithme.
- **Présélection** : Prévoir la présélection des candidats (même agence ou territoire, téléphone ou pièce proches) avant toute comparaison.

### D2 · Carnet client (Q4)
- **Décision** : Le carnet n'est pas une table à créer. Ce sont les lignes de `client_ledger_entry`, rien à créer à la validation.
- **Validation** : La validation active le client et crée `client_card` (code, QR) dans la même transaction.
- **QR** : Le QR contient uniquement le code de la carte.

### D3 · FK vers VTE/ENC (Q5)
- **Décision** : Aucune FK vers `sale`, `installment`, `payment` dans la migration CLI. Les colonnes sont créées sans contrainte FK.

### D4 · Normalisation téléphone (Q7)
- **Décision** : Utiliser la bibliothèque `phonenumbers` (régions TG, NE, ML), normaliser en E.164 chiffres seuls dans `telephone_norm`.
- **Tests** : Ne coder aucune longueur en dur ; les tests de validation doivent couvrir les trois pays.

### D5 · Normalisation pièce (Q8)
- **Décision** : Majuscules, suppression des espaces et de la ponctuation. La liste des types de pièce vient de la configuration.

### D6 · Photo obligatoire (Q9)
- **Décision** : La photo est requise ou non selon un paramètre de configuration par pays, valeur par défaut = requise, même comportement partout.
- **Stockage** : Le stockage passe par une interface (MOCK) en attendant le choix du stockage.

### D7 · Texte de consentement (Q10)
- **Décision** : Ne pas créer de table `consent_template`. Le texte de consentement arrive via une interface (MOCK).

### D8 · Statut doublon (Q3)
- **Décision** : Le superviseur confirme ou écarte via `duplicate_alert.statut`. Pas de fusion de données (en attente de précision sur « regroupement »).

### D9 · Valeurs configurables (Q11, Q13, Q14, Q15, Q19)
- **Décision** : Toute valeur (rayon GPS, pourcentage de contre-visites, seuils du score, préfixe du code) est lue dans `central.threshold` ou un équivalent de configuration, avec des valeurs de test marquées « À CONFIRMER ». N'inventer aucun seuil.

### D10 · Contraintes côté service
- **Décision** : Règles à imposer côté service, même si la base ne les impose pas :
  - Aucune empreinte sans consentement de type `biometrie` avec `consenti = true`
  - Motif obligatoire au rejet (`decision = 'rejete'` ⇒ `motif` non NULL)
- **Tests** : Écrire des tests pytest pour ces règles.

---

## Questions encore ouvertes

### Q1 · Boucle globale de déclencheurs RO (journaux en ajout seul)

**Problème** : Le SQL officiel (ligne 3041-3046) contient une boucle qui crée des déclencheurs `forbid_update_delete()` pour 13 tables de tous les modules (`audit_log`, `stock_move`, `payment_allocation`, `valuation_layer`, `client_ledger_entry`, `census_validation`, `receipt_book_event`, `wallet_entry`, `reconciliation_log`, `contract_event`, `verification_log`, `referral_event`, `referral_reward_application`).

**Questions** :
1. Qui possède cette boucle globale ? (module SEC, module spécifique de consolidation, ou migration finale de tous les modules)
2. La migration CLI doit-elle créer ses deux déclencheurs individuels (`census_validation`, `client_ledger_entry`) ou attendre la boucle globale ?
3. Si la boucle est exécutée par un autre module, comment garantir que les tables CLI sont bien protégées ?

**HypOTHÈSE actuelle** : La boucle sera exécutée par le module qui crée la fonction `gid.forbid_update_delete()` (probablement SEC). La migration CLI crée quand même ses deux déclencheurs individuels pour éviter toute ambiguïté.

---

### Q2 · Stockage photo

**Problème** : La photo est stockée via une interface (MOCK) en attendant le choix du stockage.

**Questions** :
1. L'interface doit-elle retourner un chemin S3, une URL, ou un base64 ?
2. Doit-elle gérer la validation de la taille maximale ?
3. Comment gérer l'absence de photo en développement vs production ?

---

### Q3 · Statut "archive" d'un client

**Problème** : Le SQL définit le statut `archive` dans le CHECK, mais le mécanisme de passage en archive n'est pas défini.

**Questions** :
1. Quelle est la période d'inactivité avant qu'un client passe en archive ?
2. Qui effectue ce changement ? (tâche de fond Celery, manuel par l'administrateur)
3. Un client archivé peut-il être réactivé ? Si oui, comment ?
4. Le statut archive est-il utilisé dans d'autres modules (ex: espace client) ?

**Note** : Ce sera traité ultérieurement (module REC ou tâche dédiée).

---

### Q4 · Territoires : structure et hiérarchie

**Problème** : La table `territory` a une hiérarchie (parent_id) mais les niveaux exacts ne sont pas définis.

**Questions** :
1. Quels sont les niveaux de territoire ? (pays, région, ville, quartier, zone)
2. Combien de niveaux au maximum ?
3. Les territoires sont-ils partagés entre pays ou spécifiques à chaque pays ?

**HYPOTHÈSE actuelle** : Niveaux = pays, région, ville, quartier, zone ; max 5 niveaux ; territoires spécifiques à chaque pays.

---

### Q5 · GPS : tolérance d'imprécision

**Problème** : La capture GPS peut échouer ou être imprécise.

**Questions** :
1. Si le GPS n'est pas capturé, le recensement est-il refusé ou accepté avec avertissement ?
2. Quelle est la précision minimale acceptable ?
3. Comment gérer les clients sans GPS pour la détection de doublons par proximité ?

**HYPOTHÈSE actuelle** : GPS optionnel ; aucune précision minimale ; détection par proximité impossible si GPS absent.

---

### Q6 · Import Excel : format du fichier

**Problème** : CLI-12 mentionne un import Excel mais le format exact n'est pas défini.

**Questions** :
1. Quelles colonnes sont obligatoires dans le fichier Excel ?
2. Comment gérer les erreurs ligne par ligne ? (rapport d'erreurs en JSON)
3. L'import crée-t-il aussi les territoires si ils n'existent pas ?
4. Comment gérer les doublons lors de l'import ? (écraser, ignorer, créer comme doublon)

**HYPOTHÈSE actuelle** : Colonnes obligatoires = nom, prenom, telephone ; rapport d'erreurs ligne par ligne ; territoires créés si absents ; doublons ignorés.

---

### Q7 · Espace client : rattachement du compte

**Problème** : CLI-11 mentionne le rattachement du compte client à son dossier, mais cela dépend du module ESP.

**Questions** :
1. Le rattachement se fait-il par lien magique envoyé par SMS/e-mail ?
2. Le client peut-il se rattacher sans compte préexistant ?
3. Le rattachement est-il validé par un OTP ?

**Note** : Cette question sera traitée lors de la livraison du module ESP.

---

### Q8 · Carnet client : alimentation par VTE et ENC

**Problème** : Le carnet est alimenté par les modules VTE et ENC qui ne sont pas encore livrés.

**Questions** :
1. Quelle est l'interface exacte pour ajouter une ligne au carnet ? (API interne, signal d'événement)
2. L'ajout au carnet est-il transactionnel avec la création de la vente/versement ?
3. Comment gérer les erreurs d'écriture dans le carnet ? (log, retry)

**Note** : Cette question sera traitée lors de la livraison des modules VTE et ENC.

---

## Fichiers créés ou modifiés

### Fichiers créés
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\__init__.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\models.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\schemas.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\permissions.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\interfaces.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\service.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\cli\router.py`
- `C:\Users\Moses\Desktop\projet_gid\gid-api\tests\test_cli.py`

### Fichiers modifiés
- `C:\Users\Moses\Desktop\projet_gid\plan_migrations.md` (corrections : FK VTE/ENC retirées, déclencheurs RO limités, noms marqués comme hypothèses)
- `C:\Users\Moses\Desktop\projet_gid\questions.md` (mis à jour avec décisions prises et questions restantes)
- `C:\Users\Moses\Desktop\projet_gid\gid-api\app\modules\__init__.py` (ajout du module CLI au registre)
