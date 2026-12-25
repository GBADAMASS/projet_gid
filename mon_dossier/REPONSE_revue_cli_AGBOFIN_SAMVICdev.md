# Réponse à la correction — module/cli (AGBOFIN)

**Date :** 23 décembre 2026
**Relecteur :** AZONOUTCHOU (SAMVICdev)
**Branche vérifiée :** `origin/module/cli` @ `25c8e38`
**Document de réponse lu :** `docs/cli/reponse_revue_securite.md`

---

## Verdict global : ✅ FUSIONNABLE

Les corrections sont **réelles et vérifiées dans le code** (pas seulement documentées).
Le point résiduel a été corrigé dans `432d9b4` — voir ci-dessous.

---

## ✅ Vérifié point par point

| # | Problème signalé | Vérification dans le code | Statut |
|---|---|---|---|
| 1 | Usurpation `agency_id` / `commercial_id` via body | `service.py` ~l.97-100 : valeurs forcées depuis `ctx.principal` | ✅ Corrigé |
| 2 | IDOR lecture (pas de filtre agence) | Filtres par rôle dans `get_client`, `get_client_card`, `get_regularity_score`, `record_biometric`, `validate_client`, `get_client_ledger` — **404 au lieu de 403** (anti-énumération, excellent choix) | ✅ Corrigé |
| 3 | Codes factices `CLI100000` / `CARD100000` | Générateur basé timestamp | ✅ Corrigé |
| 4 | Pagination non conforme | `{size, pages}` conforme au socle | ✅ Corrigé |
| 5 | Actor sans device/IP | Prévu dans la signature, TODO assumé | ✅ Accepté |
| 6 | Fonctions factices (`list_clients`, `update_client`, etc.) | Documentées « à implémenter », dépendances VTE/ESP absentes | ✅ Accepté (non bloquant) |

---

## ✅ Point résiduel — CORRIGÉ dans `432d9b4`

**`service.py` ~l.100** — création de client par un rôle **non-agent** (superviseur, admin) :

```python
commercial_id = user_id if "agent" in (principal_roles or []) else data.commercial_id
```

Pour les rôles non-agent, `commercial_id` vient **toujours du body**. Un superviseur peut donc
rattacher un client à **n'importe quel commercial**, y compris d'une **autre agence** — ce qui
reproduit partiellement la faille d'usurpation qu'on vient de corriger pour les agents.

**Correctif demandé** : valider que le `commercial_id` fourni appartient à la même
`agency_id` (ou au périmètre du principal) avant de l'accepter — ou restreindre la création
aux agents uniquement.

**✅ Fait dans `432d9b4`** : pour un superviseur, le `commercial_id` est vérifié —
`commercial.agency_id != principal_agency_id` → `BadRequestError`. Conforme à la demande.

---

## 📌 Rappel des points acceptés comme dette

- `check_duplicates` : alertes non persistées (`DuplicateAlert` jamais sauvegardée)
- `list_clients` retourne vide, `update_client` sans effet — à implémenter quand VTE/ESP arriveront
- `module_enabled("cli")` à vérifier sur les routeurs lors de l'intégration

---

## Prochaine étape

1. ~~AGBOFIN corrige le point résiduel `commercial_id`~~ ✅ Fait (`432d9b4`)
2. **La branche `module/cli` est VALIDÉE** — elle peut entrer dans la file de fusion
3. Le conflit de migration Alembic (tête `20261213_cli_tables`) sera résolu à l'intégration
   — ne pas rebaser maintenant, on fusionnera tout ensemble

**Merci pour la réactivité** — la réponse documentée point par point est exactement la
méthode attendue. 👍
