# Audit des maquettes Google Stitch — Application GID

Référence : *Cahier de corrections — Togo, Niger et Mali* (sections A à J).

## 1. Jeux analysés

Les 5 archives reçues contiennent **5 jeux distincts** (133 écrans). L'archive `GID_MAQUETTES_diff` contient des copies **identiques octet pour octet** de ALY, Camara et Onboarding ; seul le jeu AZONOUTSOU y est nouveau.

| Jeu | Écrans | Design system | Verdict |
|---|---|---|---|
| **Camara** (`erp_multi_pays`) | 21 | Bleu nuit `#1B365D` + bleu action `#2563EB`, Inter, style ERP | ✅ **Base retenue** pour le back-office : le plus dense, cohérent et professionnel. Sélecteur pays/consolidé, état de synchro, fil d'Ariane. |
| **Onboarding** (`stitch_gid_onboarding_choix_pays`) | 20 | Même design system que Camara | ✅ **Retenu** pour l'accès (écran partagé), l'espace client web, l'agent et les tableaux de bord. |
| **Fintech** (`stitch_gid_fintech_platform_ui_ux`) | 5 | Même design system | ✅ **Retenu** pour la comptabilité : meilleur parcours de validation (centre de traitement, décision, déclaré vs validé). |
| **AZONOUTSOU** (`stitch_studio_design_pro`) | 49 | Vert forêt `#0B3D2E` + jaune | ⚠️ **Fonctionnel retenu, visuel écarté.** Meilleure couverture du cahier (OTP, mot de passe, doublon, motif de visite, sécurité, tablette), mais pages desktop vides (tableaux de 2–3 lignes sur 1440 px), hiérarchie faible. Ses parcours ont été redessinés dans le design system retenu. |
| **ALY / Brice** (`stitch_gid_versements_ui_prototypes`) | 38 | En-têtes en dégradé tricolore par pays, police mono | ❌ **Écarté.** Dégradés vert/jaune/orange peu professionnels, police monospace pour les montants, chaque écran dupliqué ×3 (Togo / Niger / Mali), page d'accueil cassée. Idées reprises : clôture avec motif obligatoire, mise en page « Ma journée ». |

**Point clé :** trois jeux (Camara, Onboarding, Fintech) partagent déjà le même design system. C'est la base la plus sûre pour une application cohérente.

## 2. Règles de dédoublonnage appliquées

1. **Un écran par fonction, pas par pays.** Le pays est une donnée (contexte + sélecteur), jamais un écran. → suppression des variantes `_niger_227` / `_mali_223`.
2. **Vue pays et vue consolidée = même écran** filtré par le sélecteur Togo / Niger / Mali / Consolidé (réservé direction et admin).
3. **Responsive plutôt que doublons mobile/web/tablette.** Un seul composant par écran : barre d'onglets en bas sur mobile, barre latérale à partir de la tablette paysage.
4. **Un état n'est pas un écran.** Le « mode hors ligne » est un bandeau + un statut de synchro sur chaque opération.
5. **Une seule connexion** pour tous les profils ; le rôle vient du compte.
6. **Hors périmètre du cahier = écarté** (à proposer en phase 2) : stock, inventaire, bons de livraison, litiges, recouvrement, kanban produits, carte de tournée (jeu Camara ; stock aussi dans AZO `admin_02`).

## 3. Correspondance des 49 écrans retenus

| N° | Écran | Route | § | Source retenue | Doublons écartés |
|---|---|---|---|---|---|
| 01 | Lancement | `/` | A | AZO client_01 (restylé) | ALY 0 |
| 02 | Choix du pays | `/pays` | A,B | Onboarding acc_s_01 | ALY 1, 1b · AZO client_02 · Camara sélecteur |
| 03 | Inscription téléphone + canal | `/inscription` | B | Onboarding acc_s_02 | AZO client_03 |
| 04 | Vérification code | `/verification` | B | ALY 2b + AZO client_04 | — |
| 05 | Rattachement dossier existant | `/rattachement` | D | **Nouveau** | — |
| 06 | Mot de passe | `/mot-de-passe` | B,J | AZO client_05 | — |
| 07 | Connexion unique | `/connexion` | B,J | Onboarding acc_s_03 | ALY 2 ×3, 2c · AZO client_06 · Camara connexion |
| 08 | Mot de passe oublié | `/mot-de-passe-oublie` | J | **Nouveau** | — |
| 09 | Catalogue | `/client/catalogue` | B | Onboarding client_01 + AZO client_07 | ALY 9b ×3 |
| 10 | Détail article + intérêt | `/client/produit/:id` | B | Onboarding client_02 + AZO client_08 | — |
| 11 | Portefeuille | `/client/portefeuille` | B | AZO client_09 + Onboarding client_03 | ALY 9 ×3 · Camara espace client |
| 12 | Historique paiements | `/client/historique` | B | Onboarding client_04 + AZO client_10 | — |
| 13 | Détail reçu | `/client/recus/:id` | B,E | Onboarding client_05 | — |
| 14 | Notifications | `/client/notifications` | B,F | AZO client_11 | — |
| 15 | Récapitulatif mensuel | `/client/recapitulatif` | B | AZO client_12 | ALY 9c ×3 |
| 16 | Profil | `/client/profil` | B | **Nouveau** | — |
| 17 | Ma journée | `/agent` | C | ALY 3 + AZO tablette_01 | ALY 3 ×3, mobile_1 |
| 18 | Mes clients | `/agent/clients` | C | Onboarding agent_01 + AZO agent_01 | AZO tablette_02 |
| 19 | Dossier client (terrain) | `/agent/clients/:id` | C,D | Camara fiche client | — |
| 20 | Nouveau client + doublon | `/agent/clients/nouveau` | C,D | AZO agent_02 + Onboarding agent_02 | ALY 4, mobile_2 |
| 21 | Catégorie → article | `/agent/vente/article` | C | Onboarding agent_03 | AZO agent_03 + 04 · ALY 5, mobile_3 |
| 22 | Paiement + reçu physique | `/agent/paiement` | C,E | AZO agent_05 + Onboarding agent_04 | ALY 6 ×3, mobile_4 |
| 23 | Opérations & synchro | `/agent/operations` | C,E | Onboarding agent_05 + AZO agent_06 | Onboarding agent_06 · AZO agent_08 (hors ligne = état) |
| 24 | Visites + motif | `/agent/visites` | C,G | AZO agent_07 | — |
| 25 | Clôture de journée | `/agent/cloture` | G | Camara clôture + ALY 7 | ALY mobile_5 |
| 26 | Centre de traitement | `/compta` | F | Fintech compta_01 | Onboarding compta_01 · AZO compta_01 · ALY 8 |
| 27 | Vérification & décision | `/compta/operations/:id` | F | Fintech compta_02 + 03 | AZO compta_02 · Onboarding compta_02 · Camara validation |
| 28 | Journal des validations | `/compta/journal` | F | Fintech compta_04 | AZO compta_03 |
| 29 | Rapprochement de caisse | `/compta/rapprochement` | F | Camara rapprochement | — |
| 30 | Déclaré vs validé | `/compta/analyse` | F,H | Fintech compta_05 | AZO compta_04 |
| 31 | Agents & agences | `/supervision` | G | Camara équipe terrain | AZO supervision_01, 04, tablette_03 · ALY 10b |
| 32 | Clients non visités | `/supervision/non-visites` | G | AZO supervision_02 | AZO tablette_04 |
| 33 | Connexions & activité | `/supervision/activite` | G | AZO supervision_03 | ALY 10e |
| 34 | Tableau de bord central | `/direction` | H | Camara tableau de bord + Onboarding dashboard_01 | Onboarding dashboard_02 · ALY 10 · AZO tableaudebord_01 |
| 35 | Recettes | `/direction/recettes` | H | Onboarding dashboard_03 | AZO tableaudebord_02 |
| 36 | Performances | `/direction/performances` | H | Onboarding dashboard_04 | AZO tableaudebord_03 |
| 37 | Produits demandés | `/direction/produits` | H | AZO tableaudebord_04 | ALY 10d (intérêts) |
| 38 | Journal des opérations | `/operations` | E,H | Camara opérations | — |
| 39 | Alertes & incidents | `/alertes` | G,H | AZO supervision_05 + tableaudebord_06 | — |
| 40 | Rapports & exports | `/rapports` | H,I | AZO tableaudebord_05 + compta_05 | — |
| 41 | Catalogue & prix par pays | `/admin/catalogue` | I | AZO admin_01 + Camara grille tarifaire | Camara kanban |
| 42 | Dossiers clients | `/admin/clients` | D | Camara recensement | ALY 10d |
| 43 | Fiche dossier client | `/admin/clients/:id` | D,E | Camara fiche client | — |
| 44 | Utilisateurs & accès | `/admin/utilisateurs` | I,J | Camara configuration + AZO admin_03 | ALY 10c |
| 45 | Agences & affectations | `/admin/affectations` | I | AZO admin_04 | — |
| 46 | Paramètres | `/admin/parametres` | I | AZO admin_05 | — |
| 47 | Journal d'audit | `/securite/audit` | J | AZO securite_01 | — |
| 48 | Sauvegardes | `/securite/sauvegardes` | J | AZO securite_02 | — |
| 49 | Sécurité du compte | `/securite/compte` | J | Camara sécurité du compte | AZO securite_03 |

**Bilan : 133 maquettes → 49 écrans** (dont 4 nouveaux qui manquaient pour couvrir le cahier : rattachement de dossier, mot de passe oublié, profil client, journal des opérations transverse).

## 4. Points du cahier absents de toutes les maquettes, ajoutés

- **§ D** Rattachement d'un compte client à un dossier créé par un agent (écran 05).
- **§ J** Récupération du mot de passe (écran 08).
- **§ C** Suppression explicite du champ « Référence du produit » (écran 21 : catégorie → article seulement).
- **§ E** Contrôle des numéros de reçus déjà utilisés au moment de la saisie (écran 22).
- **§ F** Motif de rejet obligatoire + identité du valideur enregistrée (écran 27).
- **§ A** Isolation stricte : le sélecteur « Consolidé » n'existe que pour direction et admin ; les autres profils voient leur pays verrouillé.

Planches de comparaison : `docs/audit-maquettes/*.jpg` (rendus des maquettes d'origine). Aperçus des écrans réalisés : `docs/apercu/NN.jpg`.
