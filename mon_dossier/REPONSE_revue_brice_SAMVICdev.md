# Réponse à la correction — module/brice-corrige (BRICE)

**Date :** 24 décembre 2026
**Relecteur :** AZONOUTCHOU (SAMVICdev)
**Branche vérifiée :** `origin/module/brice-corrige` @ `62487ad`
**Base :** `module/enc` (nouvelle ENC + frontend) — le choix de la double ENC est tranché ✅

---

## ✅ Corrigé et vérifié dans le code

| Problème | État |
|---|---|
| `get_db` inexistant → API plante | ✅ Supprimé, routes sur `Ctx`/`require()` |
| 103 routes RH sans droits | ✅ **103/103** avec `require()` |
| Routes d'écriture ENC sans droits | ✅ `enc.payments:create/view/validate/update` partout |
| `commercial_id` du body | ✅ Forcé depuis `ctx.principal.user_id` |
| Zéro test | ✅ `test_enc.py`, `test_rec.py`, `test_cpt.py`, `test_rh.py` ajoutés |
| Double ENC / frontend absent | ✅ Branche unifiée avec tous les écrans |

**Gros progrès** — la structure est maintenant correcte.

---

## 🔴 BLOQUANT — la chaîne Alembic est cassée, rien ne peut tourner

J'ai tenté d'exécuter tes tests : **échec au setup**, Alembic ne démarre pas.

```
KeyError: 'f3372a636866'
Revision b783a2f2a2ba (module rec) référencée depuis ... n'est pas présente
```

**Cause** : tu as choisi la nouvelle ENC (migration `63367e1f8adc`, partie de `e12c87423466`),
mais les migrations REC/CPT/RH pointent encore vers l'**ancienne** migration ENC
`f3372a636866` qui n'existe pas dans cette branche.

```
socle e12c87423466
 ├── 63367e1f8adc  nouvelle ENC  ← cul-de-sac
socle ??? → b783a2f2a2ba (REC) down_revision=f3372a636866 ❌ absent
             → a979915de26f (CPT) → 43dfe93c369a (RH)
```

**Correctif** : change `down_revision` de `b783a2f2a2ba` → `'63367e1f8adc'`
(dans `20261218_b783a2f2a2ba_module_rec_relances_et_recouvrement.py`),
puis vérifie que CPT et RH s'enchaînent bien derrière. Pousse et je relance les tests.

---

## 🟡 Reste à corriger (non bloquant pour la revue, mais exigé par le cahier)

### 1. Audit encore absent de REC, CPT, RH
`audit.record` n'existe que dans `enc/service.py` (3 appels). REC (relances), CPT (écritures
comptables) et RH (paie) restent à **0** — le journal chaîné est obligatoire sur les
opérations financières.

### 2. Webhook Mobile Money = placebo
```python
secret = "webhook_secret_placeholder"  # codé en dur
```
N'importe qui lisant le code connaît le secret → la signature ne protège de rien.
Et le webhook ne traite pas le paiement (idempotence TODO). Récupère le vrai secret depuis
`IntegrationSecret` (base centrale) comme le fait `integrations`, ou déclare-le hors périmètre.

### 3. Circuit 3 personnes sur les espèces — non traité
`declared → validated` reste en **un appel**. Le cahier exige déclarant ≠ validant ≠ superviseur.
Si l'écart est assumé, il faut une **décision écrite du CTO**.

### 4. `client_id` encore libre dans `PaymentCreate`
Un agent peut déclarer un versement pour n'importe quel client du pays. À restreindre au
périmètre de l'agent (comme tu l'as fait pour `commercial_id`).

---

## ✅ AGBOFIN a aussi avancé — VTE est arrivé

`module/cli` @ `ab91a98` contient maintenant `app/modules/vte/` (vente/contrat/échelonnement)
+ migration. **Mais aucun `test_vte.py`** — le dispatch exige des tests pour la revue.

---

## Prochaine étape pour toi

1. Corrige `down_revision` de la migration REC → `63367e1f8adc`
2. Pousse → je relance les 4 fichiers de tests
3. Ensuite on attaque audit REC/CPT/RH + webhook + circuit espèces

**Tu es sur la bonne voie** — il ne reste que la finition. 💪
