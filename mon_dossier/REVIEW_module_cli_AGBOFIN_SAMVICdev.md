# REVUE SÉCURITÉ — module/cli (AGBOFIN : clients, recensement, carnet)
*AZONOUTCHOU (SAMVICdev) — 23 décembre 2026 — branche `origin/module/cli`*

## 🔴 Critique

1. **Usurpation** : `create_client` prend `agency_id` et `commercial_id` dans le body →
   un agent peut rattacher un client à n'importe quelle agence/commercial.
   Correctif : forcer depuis `ctx.principal`.

2. **IDOR** : `get_client`, `get_client_card`, `get_regularity_score`, `update_client`,
   `record_biometric`, `validate_client`… : aucun filtre d'agence/périmètre.
   Seul `get_client_ledger` filtre par rôle (et partiellement).

3. **Fonctions factices** :
   - `_generate_client_code` → toujours `CLI100000` → 2ᵉ client = `Conflict`
   - `_generate_card_code` → toujours `CARD100000` → 2ᵉ validation = crash
   - `list_clients` vide, `update_client` sans effet, `get_product_detail`/`link_client_account`/
     `draw_counter_visits`/`conformance_rate` → succès factices
   - `check_duplicates` : alertes jamais persistées (`DuplicateAlert` non sauvegardée)

4. **Pagination non conforme** : `{per_page, total_pages}` au lieu de `{size, pages}` (convention socle).

## 🟡 À corriger

- `Actor(user_id)` sans label/device/IP → audit incomplet
- `validate_batch` : commit par client (échec partiel) + `str(e)` exposé au client
- `encrypted_model` biométrique : vérifier le chiffrement (donnée sensible)
- `phonenumbers.parse(phone, None)` sans région → formats locaux refusés
- Pas de `module_enabled("cli")` sur les routeurs
- Doublon GPS non implémenté (à assumer ou planifier)

## ✅ Points positifs

- Isolation pays OK, `require()` sur les routes, permissions enregistrées
- Idempotence `client_op_id`, consentement biométrie obligatoire, motif requis au rejet, audit chaîné
- Docs sérieuses : `openapi_cli.yaml`, `perimetre.md`, `questions.md`

## Verdict : ⚠️ CORRECTIONS REQUISES avant fusion (points 1-3 bloquants)
