# REVUE SÉCURITÉ v2 — module/cat (AMIIR : CAT, STK, SUP, ESP)
*AZONOUTCHOU (SAMVICdev) — revue initiale 23 décembre 2026, **revérification le même jour** — branche `origin/module/cat` @ `62dfcc5` (~7 000 lignes, 4 modules)*

**Statut : aucune correction poussée. La faille portal est toujours présente** (vérifié :
`portal/router.py` `link_dossier` accepte toujours `body.client_id` libre, et
`register/complete` aussi). Le reste du module reste le meilleur de l'équipe.

## ✅ Points forts (net au-dessus des autres)

- `module_enabled(...)` sur **tous** les routeurs (catalog, stock, portal, supervision)
- `can()` = `require()` par route avec bonnes actions (view/create/update/validate)
- `audit.record` utilisé partout (catalog 8, stock 9, portal 2, supervision 3)
- IDs métier forcés depuis le principal (`commercial_id=ctx.principal.user_id` pour workdays/pings)
- `agency_filter` appliqué sur les listes de supervision
- Espace client : données scopées par `ClientAccount` du principal
- Migrations chaînées cat→stk→sup/esp, tests présents

## 🔴 Critique — Espace client (portal)

**N'importe quel client peut se rattacher au dossier d'un AUTRE client (IDOR)** :

1. `POST /portal/auth/register/complete` accepte `client_id` dans le body → le compte
   créé est lié à **n'importe quel dossier client** sans preuve de propriété.
   → le pirate voit relevés, intérêts, échéancier de la victime.
2. `POST /portal/link-dossier` : même faille — `body.client_id` arbitraire.

**Correctif attendu** : le lien doit être prouvé — le OTP est déjà vérifié par
`verify_otp`, donc le téléphone est prouvé **mais pas le dossier**. Il faut exiger que
le `phone` du compte OTP **corresponde au `phone` enregistré sur le dossier client**
(`Client.phone`), ou validation par un agent. Un UUID libre ne suffit jamais.

*Vérification v2 :* `link_dossier` (router.py ~l.81-93) fait `acc.client_id = body.client_id`
sans aucun contrôle — n'importe quel compte portail peut écraser son lien vers le dossier
d'une autre personne, puis lire ses relevés via `_client_key`.

## 🟡 À vérifier / corriger

- `jwt.decode(verification_token)` sans vérifier `typ`/`exp` côté `link_dossier` (le register le fait, ok)
- `simulate` accessible via `portal.interests:view` — acceptable
- Pas de filtre `agency` sur `catalog`/`stock` (données de référence : probablement OK, à confirmer avec le métier)
- `Interest.client_id` côté staff : `create_interest` utilise `_client_key` → un commercial
  sans compte client crée un intérêt rattaché à son propre user_id — comportement à clarifier

## Verdict : ✅ FUSION POSSIBLE après correction du point portal (IDOR)

C'est la branche la plus proche des règles. Une seule faille critique à corriger.
