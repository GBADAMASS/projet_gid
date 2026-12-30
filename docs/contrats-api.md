# Contrats d'API — à valider avant tout code

> Règle du dispatch : chaque interface s'écrit d'abord en contrat, validé par les assistants
> concernés, **avant** le code. Ce document fige les contrats du périmètre API/BLK et propose
> ceux des interfaces entre modules. La référence exécutable reste `/docs` (OpenAPI FastAPI).
>
> Auteur : AZONOUTCHOU (SAMVICdev) — 2026-12-18

## Règles communes à tous les contrats

- **JSON en camelCase** (`objetId`, `montantTotal`) — convention du front React.
- **Montants en entiers FCFA** (jamais de flottant, jamais de décimales).
- **Identifiants UUID** partout ; les listes sont paginées `{items, total, page, size, pages}`.
- **Erreurs en français** : `{detail, code, fields}` — codes stables (`droit_manquant`, `motif_obligatoire`…).
- **Idempotence** : toute action rejouable accepte `Idempotency-Key` ou garantit l'unicité en base.
- **Propriété des tables** : un module n'écrit jamais dans la table d'un autre ; il passe par le service exposé.
- **Données personnelles** : jamais dans les payloads webhook ni dans les empreintes blockchain (hash seul).

---

## 1. BLK — Demande d'ancrage (tous les modules → BLK)

> Statut : **implémenté** sur `module/blk` — ce contrat est la référence pour les appelants.

### `POST /api/v1/blockchain/anchors` — permission `blockchain.anchors:create`

```jsonc
// Requête
{
  "objetType": "contrat | versement | document",
  "objetId":   "UUID de l'objet métier",
  "payload":   { /* données métier canoniques — AUCUNE donnée personnelle */ }
}
```

```jsonc
// Réponse 201
{
  "anchor": { "id": "uuid", "hash": "sha256…", "statut": "en_file", "…": "…" },
  "cree":   true   // false = même empreinte déjà demandée → ne rien faire, c'est normal
}
```

**Règles pour l'appelant :**
- Le `payload` doit être **canonique** : mêmes champs, mêmes noms, triés — l'empreinte en dépend.
- Appeler **dans la transaction métier** (comme `emit()`) : si la vente est annulée, l'ancre aussi.
- `cree: false` → l'objet est déjà en file ou ancré, ne pas soumettre à nouveau.
- Ancrage **asynchrone** : la réponse `en_file` est normale ; le QR se vérifie via :

### `GET /api/v1/blockchain/verify/{country}/{anchorId}` — PUBLIC

```jsonc
// Réponse 200
{
  "statut": "en_file | ancre | echec",
  "txId": "0x…", "bloc": 8199788, "ancreLe": "ISO-8601",
  "conforme": true,               // recoupé avec le registre central
  "registry": { "hash": "…", "txId": "0x…", "country": "TG" }
}
```

Cette URL est **celle imprimée dans le QR code** des documents contractuels.

---

## 2. API — Événements webhook (tous les modules → applications externes)

> Statut : **proposition à figer**. `emit()` existe ; la liste et les champs `data` doivent être
> validés avec les assistants producteurs (VTE, ENC, STK, CPT).

### Enveloppe envoyée à chaque abonnement

```jsonc
{
  "id":         "UUID de l'événement",       // idempotence côté receveur
  "event":      "client.created",            // voir la liste ci-dessous
  "country":    "TG | NE | ML",
  "occurredAt": "ISO-8601 UTC",
  "data":       { /* spécifique à l'événement — documenté un par un */ }
}
```

En-têtes : `X-GID-Signature` (HMAC-SHA256 du corps + timestamp), `X-GID-Delivery`,
`X-GID-Event`, `Idempotency-Key` (= `id`). Signature à vérifier avec le secret fourni à la création.

### Liste des événements et payloads `data`

| Événement | Producteur | `data` |
|---|---|---|
| `client.created` | CLI | `{clientId, agenceId, dateCreation}` |
| `sale.created` | VTE | `{saleId, clientId, montantTotal, modePaiement, dateVente}` |
| `payment.validated` | ENC | `{paymentId, saleId, montant, devise: "XOF", dateValidation}` |
| `stock.moved` | STK | `{articleId, quantite, typeMouvement, reference}` |
| `accounting.entry` | CPT | `{ecritureId, journal, date, montant}` |
| `anchor.confirmed` | BLK | `{anchorId, objetType, objetId, txId, bloc, ancreLe}` |

> ⚠️ `sale.created` et `payment.validated` ne sont émis **qu'après validation** du circuit
> (3 personnes sur les espèces) — jamais sur une donnée provisoire.
> Réservé : ajouter les événements parrainage (PAR) et recouvrement (REC) quand les modules existeront.

---

## 3. VTE → ENC — Vente et encaissement (AGBOFIN ↔ BRICE)

> Statut : **proposition à valider entre AGBOFIN et BRICE**. Montants en FCFA entiers.

### `POST /api/v1/sales` — exposé par VTE, consommé par le front et les modules

```jsonc
// Requête
{
  "clientId":     "UUID",
  "articles":     [{ "articleId": "UUID", "quantite": 1, "prixUnitaire": 150000 }],
  "modePaiement": "comptant | echelonnement",
  "jourVente":    "2026-12-18",        // date réelle (vente saisie hors ligne)
  "idempotencyKey": "uuid"            // rejeu hors-ligne sans doublon
}
```

```jsonc
// Réponse 201
{
  "saleId":       "UUID",
  "statut":       "confirmee | en_attente_validation",   // espèces = circuit 3 personnes
  "montantTotal": 1500000,
  "devise":       "XOF",
  "echeancier":   [{ "numero": 1, "montant": 125000, "dateEcheance": "2026-01-18" }],
  "depotId":      "UUID"              // article réservé via STK
}
```

### `POST /api/v1/payments` — exposé par ENC, consommé par le front agent

```jsonc
// Réponse 201
{
  "paymentId":   "UUID",
  "saleId":      "UUID",
  "statut":      "en_attente | valide | rejete",
  "imputations": [{ "echeanceNumero": 1, "montant": 125000 }],
  "preuve":      { "type": "recu|mobile_money|especes", "reference": "…" }
}
```

**Règles à figer :**
- Une vente `en_attente_validation` n'émet **aucun** événement `sale.created` ni `payment.validated`.
- Le versement validé notifie VTE (imputation sur échéance) **et** CPT (écriture automatique).
- `echeancier` n'est présent que si `modePaiement = "echelonnement"`.

---

## 4. Interfaces internes (service Python, pas HTTP)

| Appelant | Appelé | Fonction |
|---|---|---|
| Tous les modules | `integrations.emit(session, event, data)` | Événement webhook dans la transaction métier |
| Tous les modules | `blockchain.request_anchor(session, …)` | Demande d'ancrage idempotente |
| VTE | `stock` (STK) | Réservation / sortie d'article |
| ENC | `vte` échéancier | Imputation d'un versement validé |

Ces appels se font **dans la même transaction** que l'action métier — jamais après commit.

---

## Validation demandée

- [ ] AZONOUTCHOU : contrats BLK + événements (ci-dessus)
- [ ] AGBOFIN : contrat VTE→ENC (§3) + événements `sale.created`
- [ ] BRICE : contrat ENC (versement, imputations, circuit de validation)
- [ ] AMIIR : événements `stock.moved`, `client.created` (recensement)
- [ ] Tous : confirmer les règles communes (§0)
