# Contrats d'interface Phase 1 — Périmètre AMIIR (`CAT` & `STK`)

> Conformément à la règle du dispatch, ce document fige les contrats d'API et de services
> Python entre **AMIIR (`CAT`, `STK`)**, **AGBOFIN (`VTE`, `CLI`)**, **BRICE (`CPT`, `ENC`)** et
> **AZONOUTCHOU (`SEC`, `API`, `BLK`)** avant l'implémentation.
>
> Référence socle : `docs/contrats-api.md` (branche `module/api`).

---

## 0. Validation des règles communes et événements (`API` / `BLK`)

- **JSON `camelCase`** en entrée/sortie API ; Python `snake_case` interne.
- **Montants en entiers FCFA** (`int`, jamais de `float`), devise ISO 4217 (`XOF`).
- **Identifiants UUID v7**, listes paginées `{items, total, page, size, pages}`.
- **Erreurs FR** `{detail, code, fields}`.
- **Idempotence** : `Idempotency-Key` / `clientOpId` pour toutes les opérations rejouables hors ligne.
- **Événement webhook `stock.moved`** (validé par AMIIR) :
  - Émis via `integrations.emit(session, "stock.moved", {...}, country=...)` **dans la transaction métier** uniquement après validation effective du mouvement (jamais sur un brouillon/rejet) :
    ```json
    {
      "articleId": "uuid",
      "quantite": "1.0000",
      "typeMouvement": "reception | sortie | remise_commercial | retour_commercial | transfert_sortie | transfert_entree | ajustement | rebut | perte | retour_fournisseur | retour_client | inventaire | consignation",
      "reference": "uuid ou numéro de pièce"
    }
    ```
- **Zéro donnée personnelle (PII)** dans les payloads webhook et les transferts inter-pays.

---

## 1. Module `CAT` — Catalogue multi-types

Préfixe API : `/api/v1/catalog` · Protégé par `module_enabled("catalog")` et `require("catalog.*", action)`.

### Endpoints principaux
- **Familles & Unités** :
  - `GET/POST /api/v1/catalog/families`, `PATCH /api/v1/catalog/families/{id}`
  - `GET/POST /api/v1/catalog/uoms`, `GET/POST /api/v1/catalog/uom-conversions`
- **Sites, Parcelles (terrains) & Parcs (véhicules)** :
  - `GET/POST /api/v1/catalog/sites`, `PATCH /api/v1/catalog/sites/{id}`
  - `GET/POST /api/v1/catalog/sites/{siteId}/parcels`
  - `GET/POST /api/v1/catalog/parcs`, `PATCH /api/v1/catalog/parcs/{id}`
- **Articles multi-types** :
  - `GET /api/v1/catalog/articles` (filtres : `q`, `familyId`, `articleTypeCode`, `statut`, `actif`, pagination)
  - `POST /api/v1/catalog/articles` (valide `champs` contre `central.article_type` / `article_field` ; audité)
  - `GET/PATCH /api/v1/catalog/articles/{id}` (transition de statut soumise au garde `disponible → reserve → en_cours_paiement → solde → remis`, motif obligatoire pour retrait/changement sensible)
  - `POST /api/v1/catalog/articles/{id}/variants` (variantes taille/couleur/modèle + `prixDelta`)
  - `GET/POST /api/v1/catalog/articles/{id}/bom` (nomenclature / kit)
  - `GET/POST /api/v1/catalog/articles/{id}/documents` (pièces jointes, indicateur `retenueJusquAuSolde`)
  - `POST /api/v1/catalog/articles/import` (`CAT-06`, import JSON/CSV par lot avec validation ligne à ligne)
- **Grilles tarifaires** :
  - `GET/POST /api/v1/catalog/price-lists`, `PUT /api/v1/catalog/price-lists/{id}/items`

### Interface Python exposée par `CAT`
- `catalog.service.transition_article_status(session, article_id, new_status, *, actor, reason=None)` : appelée par `VTE` / `STK` dans la même transaction.
- `catalog.service.release_retained_documents(session, article_id, *, actor)` : libère la liste des pièces retenues une fois le statut `solde` atteint (processus P16 / UC-12).

---

## 2. Interface `STK ↔ VTE` (AMIIR ↔ AGBOFIN)

> Propriété des tables : seul `STK` écrit dans `stock_quant`, `stock_move`, `stock_lot`, `stock_serial`, `stock_in_hand`, `hand_over`. `VTE` appelle le service Python `app.modules.stock.service` (ou les endpoints `/api/v1/stock/...`) dans la transaction métier.

### Opérations exposées par `STK` pour `VTE`

1. **Vérification de disponibilité (`VTE-01`)** :
   - `check_availability(session, article_id, warehouse_id=None, commercial_id=None, quantity=1)` → retourne `{disponible, physique, reserve, lotsFifoFefo}`.
   - Si vente terrain : vérifie d'abord `stock_in_hand` du commercial ; pour article unique (terrain/véhicule), vérifie `article.statut == "disponible"` et absence de réservation active.

2. **Réservation d'article (`VTE-06`, `STK-33`)** :
   - `reserve_for_sale(session, *, article_id, warehouse_id, quantity, sale_id, commercial_id, lot_id=None, serial_id=None, actor)`
   - Impose **FIFO/FEFO** si `family.sortie in ("fifo", "fefo")` (refuse tout lot en `quarantaine` ou `bloque` ou déjà périmé).
   - Incrémente `stock_quant.qte_reservee` (contrainte `qte_reservee <= qte_physique`), passe `stock_serial.statut = "reserve"` si sérialisé, et passe `article.statut = "reserve"` si `unique_exemplaire`.

3. **Libération de réservation (expiration ou annulation `VTE-06` / `VTE-10`)** :
   - `release_for_sale(session, *, article_id, warehouse_id, quantity, sale_id, lot_id=None, serial_id=None, reason, actor)`
   - Décrémente `qte_reservee`, remet `stock_serial.statut = "en_stock"`, et `article.statut = "disponible"` si applicable.

4. **Sortie définitive / Remise au client (`VTE-09`, `STK-05`, `STK-12`)** :
   - `deliver_for_sale(session, *, article_id, warehouse_id=None, commercial_id=None, quantity, sale_id, lot_id=None, serial_id=None, actor)`
   - Si remis depuis le stock en main du commercial : décrémente `stock_in_hand`. Sinon décrémente `qte_physique` et `qte_reservee` de `stock_quant`.
   - Enregistre un `stock_move` (ajout seul, `type="sortie"`, `piece_type="sale"`, `piece_id=sale_id`), consomme les `valuation_layer` (CMP ou FIFO), met à jour `stock_serial.statut = "vendu"`, émet `stock.moved` et déclenche l'écriture comptable `CPT-04`.

---

## 3. Interface `STK → CPT` (AMIIR → BRICE)

Chaque mouvement valorisé produit une donnée structurée prête pour `CPT` (`CPT-04`) :

```json
{
  "evenement": "stock.reception | stock.sortie | stock.transfer_out | stock.transfer_in | stock.adjustment | stock.loss",
  "sourceType": "stock_move",
  "sourceId": "UUID du stock_move",
  "date": "2026-12-22",
  "articleId": "UUID",
  "familyId": "UUID | null",
  "warehouseId": "UUID",
  "quantite": "2.0000",
  "coutUnitaire": 125000,
  "montantTotal": 250000,
  "devise": "XOF",
  "pieceType": "goods_receipt | sale | transfer | stock_adjustment | inventory",
  "pieceId": "UUID"
}
```

- Tant que le module `CPT` (Brice) n'est pas fusionné, `STK` émet ces payloads via un adaptateur découplé (`app.modules.stock.accounting_hook`) + `integrations.emit("stock.moved", ...)`. Dès que `CPT` exposera `create_automatic_move(...)`, l'adaptateur l'appellera dans la même transaction.
