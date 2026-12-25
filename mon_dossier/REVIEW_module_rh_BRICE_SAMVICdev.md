# Revue sécurité v2 — modules BRICE (ENC, REC, CPT, RH)

**Date :** 23 décembre 2026 (revue initiale) → **revérification :** 23 décembre 2026
**Relecteur :** AZONOUTCHOU (SAMVICdev)
**Statut des branches :** **aucune correction poussée** depuis la revue initiale

---

## 🔴 BLOQUANT N°1 — `module/rh` fait planter toute l'API à la fusion

`gid-api/app/modules/rh/router.py` ligne 7 :

```python
from app.core.deps import get_db   # ❌ N'EXISTE PAS dans app.core.deps (vérifié sur main)
```

→ `ImportError` au chargement de l'application → **toutes les routes tombent**, pas seulement RH.
Les 103 routes RH utilisent `db: AsyncSession = Depends(get_db)` au lieu du `Ctx`/`require()` du socle.

**Correctif :** réécrire les signatures sur `ctx: Annotated[Ctx, Depends(require("rh.xxx", "action"))]`
et `ctx.session` — c'est le pattern de tout le socle.

---

## 🔴 BLOQUANT N°2 — Couverture des droits insuffisante

Vérifié sur `origin/module/rh` @ `8934e73` :

| Module | Routes | Avec `require()` | `audit.record` dans service |
|---|---|---|---|
| enc | 12 | **3** | **0** |
| rec | 21 | 13 | **0** |
| cpt | 48 | 48 ✅ | **0** |
| rh | 103 | **0** ❌ | **0** |

- **RH : 103 routes, zéro contrôle de droits** — n'importe quel utilisateur connecté
  (y compris un client) peut lire/créer/modifier les données de paie.
- **ENC : les routes d'écriture** (`create_payment`, `create_payment_proof`,
  `initiate_mobile_money`, `create_receipt`, `generate_commercial_qr`, `deactivate_commercial_qr`)
  utilisent `CurrentCtx` = **simple authentification, aucun droit requis**.
- **Zéro `audit.record` dans les 4 services** — les opérations financières (encaissements,
  relances, écritures comptables, paie) ne laissent **aucune trace** dans le journal chaîné.
  C'est une exigence du cahier des charges pour un PGI financier.

---

## 🔴 BLOQUANT N°3 — Circuit de validation des espèces non conforme

`enc/service.py` (chaîne rh) : `declared → validated` en **un seul appel** `validate()`.
Le cahier des charges exige un **circuit à 3 personnes** pour les espèces
(déclarant ≠ validant ≠ superviseur). Aujourd'hui un seul utilisateur ayant le droit
`enc.payments:validate` valide seul — et un `CurrentCtx` peut même créer le versement.

**Idem dans la nouvelle version `module/enc`** (voir ci-dessous).

---

## 🔴 BLOQUANT N°4 — IDs métier fournis par le client HTTP

`create_payment` prend `client_id`, `commercial_id`, `amount` dans le body →
usurpation : n'importe qui peut déclarer un versement pour n'importe quel client
et n'importe quel commercial. Idem `CommercialQRCreate.commercial_id`, `ReceiptCreate`.

**Correctif :** `commercial_id = ctx.principal.user_id` pour les agents ;
`client_id` validé contre le périmètre de l'appelant.

---

## 🟡 Webhook Mobile Money = stub vide (dans les DEUX versions)

```python
@mobile_money.post("/webhook", summary="Webhook de callback Mobile Money (signé, idempotent)")
async def mobile_money_webhook():
    # TODO: Implémenter le webhook avec signature HMAC et idempotence
```

Le commit « HMAC implémenté » ne correspond pas au code : **rien n'est implémenté**.
Un webhook non signé est une faille classique (forge de confirmations de paiement).

---

## 🆕 DÉCOUVERTE — Deux implémentations divergentes de ENC

Il existe **deux versions différentes du module ENC** :

| | Ancienne (chaîne `module/rh`) | Nouvelle (`module/enc` seule) |
|---|---|---|
| Commit | `18da1df` (18 déc.) | `4d79652`→`7793535` (21-22 déc.) |
| Base | chaînée avec rec→cpt→rh | branche indépendante depuis main |
| Routes | 12 | 12 (similaires) |
| `require()` | 3 | 3 |
| `audit.record` | 0 | 0 |
| Notifications inter-modules | non | **oui** (appels HTTP vers VTE/CPT) |
| Webhook MM | stub | stub |
| Frontend écrans | dans rh | **oui** (commit `7793535`) |

**Problème :** `module/rec`, `module/cpt`, `module/rh` ne contiennent que l'**ancienne** ENC.
Si on fusionne `module/enc` (nouvelle) + `module/rh` (ancienne chaîne), il y aura
**conflit de merge certain** sur `app/modules/enc/*` — et deux versions du même module.

**Question à BRICE :** laquelle est la bonne ? La nouvelle (`module/enc`) semble être
le travail le plus récent (notifications + frontend). Il faut que BRICE **rebase sa
chaîne rec→cpt→rh sur la nouvelle ENC** ou explique pourquoi il y en a deux.

---

## ⚠️ Fragilité — appels HTTP synchrones inter-modules

La nouvelle ENC appelle VTE/CPT en **HTTP synchrone** (`_notify_vte_payment` etc.)
depuis le service. Si VTE est down ou pas encore fusionné → l'encaissement échoue
ou pire, est confirmé alors que la notification a échoué. Le pattern du projet est
**`emit()` → file d'événements** (contrat §2 de `docs/contrats-api.md`), pas du HTTP direct.

---

## ✅ Points positifs (à nuancer)

- CPT : 48/48 routes avec `require()` — le seul module propre côté droits
- REC : 13/21 routes protégées, lecture globalement correcte
- Permissions `enc.*`, `rec.*`, `cpt.*`, `rh.*` enregistrées dans `roles.py`
- Migrations chaînées proprement en interne (enc→rec→cpt→rh)
- Nouvelle ENC : notifications inter-modules tentées (même si le pattern est à corriger)

---

## Verdict : ❌ REFUS DE FUSION — corrections obligatoires

| Priorité | Action demandée à BRICE |
|---|---|
| **P0** | Réparer `rh/router.py` : supprimer `get_db`, tout passer sur `Ctx`/`require()` |
| **P0** | Ajouter `require()` sur les 103 routes RH + routes d'écriture ENC/REC |
| **P0** | Ajouter `audit.record` sur toutes les opérations financières sensibles |
| **P0** | Forcer `commercial_id`/`client_id` depuis `ctx.principal`, jamais du body |
| **P1** | Implémenter le circuit 3 personnes pour les espèces (ou justifier l'écart au CTO) |
| **P1** | Implémenter le webhook Mobile Money (HMAC + idempotence) ou le marquer hors périmètre |
| **P1** | **Trancher la double implémentation ENC** et rebaser la chaîne rec→cpt→rh dessus |
| **P2** | Remplacer les appels HTTP synchrones par `emit()` (file d'événements) |

**Une fois P0+P1 faits**, je relis et la fusion devient possible.
La branche `module/cli` d'AGBOFIN montre la méthode attendue : corriger, documenter
point par point, re-pousser.
