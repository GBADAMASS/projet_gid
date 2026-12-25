# GID — Extension du cahier des charges et prompts des 6 assistants

Dec 11, 2026 · @GBADAMASSI ABDOU-AKIM

## 01 · Objet du document

J'étends le cahier de corrections de GID (sections A à J) avec trois modules majeurs : **K — Prospection et suivi avancé des commerciaux**, **L — Paiement échelonné**, **M — Gestion de stock avancée**, plus un lot de fonctionnalités complémentaires (section 06). Je fournis aussi les prompts Google Stitch des 6 assistants qui produiront les maquettes de ces nouveaux écrans.

Règles de production que j'impose à tous les assistants :

- **Un seul design system**, celui retenu à l'audit (jeux Camara, Onboarding et Fintech) : bleu nuit `#1B365D`, bleu action `#2563EB`, fond `#F7F9FC`, police Inter. Aucun autre jeu de couleurs.
- **Un écran par fonction, jamais par pays** : le pays est un sélecteur, pas un écran dupliqué.
- **Un écran responsive**, pas trois versions mobile / tablette / web, sauf quand l'usage diffère vraiment (scan d'inventaire mobile, carte superviseur web).
- Les maquettes rejoignent ensuite le projet React + TypeScript existant (49 écrans), avec les mêmes composants.

## 02 · Socle existant

Le socle couvre déjà 49 écrans répartis sur les sections A à J ; les nouveaux modules s'y branchent sans les remplacer.

| Section | Périmètre actuel | Écrans |
| --- | --- | --- |
| A | Application unique Togo / Niger / Mali, isolation des données par pays, vue consolidée réservée | Sélecteur pays, portail web |
| B | Application client : inscription, vérification, catalogue, portefeuille, historique, reçus, récapitulatif | 01 à 16 |
| C | Application agent : clients affectés, nouveau client, catégorie → article, paiement, visites | 17 à 25 |
| D | Dossier client unique, rattachement du compte client, détection de doublon | 05, 19, 20, 42, 43 |
| E | Reçu physique, synchronisation hors ligne, traçabilité | 22, 23, 38 |
| F | Validation comptable, rejet motivé, rapprochement de caisse, déclaré vs validé | 26 à 30 |
| G | Supervision des agents, clôture de journée, clients non visités | 25, 31 à 33 |
| H | Tableau de bord central, recettes, performances, produits demandés | 34 à 40 |
| I | Catalogue et prix par pays, utilisateurs, agences, paramètres | 41 à 46 |
| J | Audit, sauvegardes, sécurité des comptes | 47 à 49 |

Limites du socle que les modules K, L et M corrigent : aucune notion de prospect avant la vente, un achat sans échéancier (le client paie « quand il peut »), aucun stock (le catalogue affiche des articles sans savoir s'ils sont disponibles).

## 03 · Module K — Prospection et suivi avancé des commerciaux

Chaque commercial recense ses prospects sur le terrain, et le superviseur suit en temps réel ses déplacements, ses enregistrements et sa conversion prospect → client.

### K1 · Fiche prospect

- Identité : nom, téléphone (unicité vérifiée par pays), quartier, ville, photo optionnelle de la façade ou du point de vente.
- Position GPS capturée automatiquement à la création, avec précision affichée (mètres).
- Source : porte-à-porte, recommandation d'un client, marché, événement, appel entrant.
- Besoin exprimé : catégorie et article d'intérêt, budget estimé, capacité de paiement (comptant ou échelonné).
- Score de chaleur : froid / tiède / chaud, calculé puis ajustable par le commercial.
- Consentement du prospect à être recontacté (case obligatoire, horodatée).

### K2 · Pipeline de conversion

| Étape | Déclencheur | Qui |
| --- | --- | --- |
| Nouveau | Fiche créée sur le terrain | Commercial |
| Contacté | Premier échange enregistré (visite, appel, WhatsApp) | Commercial |
| Intéressé | Article choisi et simulation d'échéancier faite | Commercial |
| Négociation | Devis ou plan de paiement proposé | Commercial, superviseur si remise |
| Converti | Premier versement enregistré : la fiche devient un dossier client (section D) sans ressaisie | Système |
| Perdu | Motif obligatoire : prix, concurrence, pas de besoin, injoignable | Commercial |

- Vue kanban et vue liste, filtrables par commercial, agence, zone, source et score.
- Relances planifiées : chaque prospect « Contacté » ou plus porte une prochaine action datée ; un prospect sans action depuis 7 jours passe en alerte.
- Réaffectation d'un prospect à un autre commercial par le superviseur, avec historique conservé.

### K3 · Suivi terrain des commerciaux

- **Pointage de journée** : début et fin de tournée avec position GPS et selfie optionnel ; la journée non pointée bloque la saisie.
- **Check-in par visite** : chaque visite (prospect ou client) est géolocalisée ; un écart de plus de 200 m avec la position connue du prospect est signalé.
- **Carte du superviseur** : position du dernier check-in de chaque commercial, trace de la journée, prospects et clients visités, zones non couvertes.
- **Fil d'activité** : chronologie de chaque commercial (prospects créés, visites, versements, relances), consultable par jour.
- **Objectifs** : objectifs mensuels par commercial (prospects créés, conversions, montant encaissé), progression en temps réel.
- **Classement** : classement des commerciaux par agence et par pays, taux de conversion, délai moyen prospect → client.
- **Zones** : découpage des quartiers en secteurs affectés aux commerciaux, pour éviter que deux commerciaux prospectent la même rue.

### K4 · Règles

- La position n'est collectée que pendant la tournée pointée, jamais en dehors ; le commercial le voit à l'écran.
- Hors ligne : prospects et check-ins sont stockés localement et synchronisés comme les versements (statut local / synchronisé / échec).
- Un doublon de téléphone entre un prospect et un client existant renvoie au dossier client au lieu de créer un prospect.

## 04 · Module L — Paiement échelonné

Tout achat peut être réglé selon un plan d'échéances défini par pays, et le client, l'agent et le comptable voient le même échéancier, avec les retards traités automatiquement.

### L1 · Plans de paiement (paramétrés par l'administrateur, par pays)

| Paramètre | Exemple | Règle |
| --- | --- | --- |
| Nom du plan | « 6 mois mensuel » | Unique par pays |
| Apport initial | 20 % du prix | Minimum en % ou en montant |
| Nombre d'échéances | 6 | De 2 à 24 |
| Fréquence | Hebdomadaire, mensuelle, libre | Libre = le client verse quand il veut, avec une date butoir |
| Frais de dossier ou majoration | 0 % à 10 % | Affichés au client avant validation |
| Pénalité de retard | Montant fixe ou % après un délai de grâce | Désactivable par pays |
| Articles éligibles | Catégories ou articles choisis | Un article peut être exclu du crédit |
| Montant plafond | Selon le profil client | Lié au score client (L4) |

### L2 · Parcours

1. metsLe client ou l'agent choisit un article, puis un plan : un simulateur affiche apport, montant de chaque échéance, dates et coût total.
2. Le contrat d'échéancier est accepté (signature sur écran ou code OTP par SMS) et rattaché au dossier client.
3. L'apport validé par le comptable déclenche la réservation de l'article en stock (module M).
4. Chaque versement s'impute sur l'échéance la plus ancienne ; un versement supérieur couvre les suivantes.
5. Le solde à zéro passe l'achat en « Soldé » et déclenche la livraison ou la remise de l'article.

### L3 · Échéancier et relances

- Statut par échéance : à venir, due, payée, partielle, en retard.
- Rappels automatiques par SMS ou WhatsApp à J-3, le jour J et J+3 ; modèles de message par pays et par langue.
- Paiement Mobile Money (T-Money, Flooz, Orange Money, Moov Money, selon le pays) avec rapprochement automatique ; espèces toujours possibles via l'agent.
- Liste des retards pour l'agent : clients à relancer en priorité sur sa tournée du jour.
- Rééchelonnement par le superviseur : nouveau plan, motif obligatoire, ancien plan archivé.
- Défaut : au-delà d'un seuil de retard paramétrable, le dossier passe en recouvrement (section 06).

### L4 · Score client

Un score simple (A, B, C) calculé sur la régularité des échéances passées fixe le plafond de crédit et le nombre d'échéances autorisées. Le comptable peut le surcharger avec un motif.

### L5 · Comptabilité

- Encours total par pays, par agence, par agent ; échéances attendues sur 30, 60 et 90 jours.
- Le comptable valide chaque versement comme aujourd'hui (section F) ; l'échéancier ne bouge qu'après validation.
- Balance âgée des retards : 0–30, 31–60, 61–90, plus de 90 jours.

## 05 · Module M — Gestion de stock avancée

Le stock est tenu par entrepôt, dans chaque pays, et chaque vente, réservation, transfert ou livraison laisse un mouvement tracé ; le catalogue n'affiche plus un article indisponible comme vendable.

### M1 · Structure

- **Entrepôts** : un entrepôt central par pays et un dépôt par agence ; un véhicule de livraison peut être un emplacement mobile.
- **Emplacements** : allée, rayon, case, pour retrouver un article dans l'entrepôt.
- **Articles** : référence, code-barres, unité, prix d'achat et prix de vente par pays (section I), seuil d'alerte et stock de sécurité par entrepôt.
- **Numéros de série / IMEI** pour les articles de valeur (téléphones, motos, électroménager) : chaque unité vendue est liée au dossier client, ce qui sert au SAV et à la garantie.
- **Lots et dates** pour les articles périssables, avec sortie FEFO (premier expiré, premier sorti).

### M2 · Mouvements

| Mouvement | Effet sur le stock | Validation |
| --- | --- | --- |
| Réception fournisseur | + entrepôt, contrôle quantité et qualité | Magasinier |
| Réservation | Stock disponible − , stock physique inchangé | Automatique au premier versement validé |
| Livraison client | − stock physique, réservation soldée | Magasinier + preuve de livraison |
| Transfert inter-entrepôts | − départ, « en transit », + arrivée à réception | Demandeur, puis réceptionnaire |
| Retour client | + stock, état contrôlé (revendable, SAV, rebut) | Superviseur |
| Ajustement d'inventaire | ± écart constaté | Comptable, motif obligatoire |
| Perte, casse, vol | − stock | Superviseur, pièce jointe obligatoire |

- Trois quantités affichées partout : **physique**, **réservé**, **disponible** (= physique − réservé).
- Une réservation non suivie de versement pendant un délai paramétrable est libérée automatiquement.
- Un transfert entre pays est interdit sans validation de la direction (isolation des données, section A).

### M3 · Inventaires

- Inventaire tournant par emplacement ou complet par entrepôt, avec scan du code-barres sur mobile.
- Comptage à l'aveugle : le compteur ne voit pas la quantité attendue.
- Rapport d'écarts valorisés avant validation ; le stock reste gelé sur l'emplacement pendant le comptage.

### M4 · Réapprovisionnement et alertes

- Alerte quand le disponible passe sous le seuil ; proposition de commande fournisseur ou de transfert depuis l'entrepôt central.
- Bons de commande fournisseur : brouillon, envoyé, reçu partiellement, reçu, clôturé.
- Rotation des articles : articles dormants (aucune sortie depuis 90 jours) et ruptures fréquentes.

### M5 · Valorisation et pilotage

- Valorisation au coût moyen pondéré, par entrepôt et par pays, en devise locale (FCFA pour les trois pays).
- Tableau de bord stock : valeur, ruptures, réservations en attente, transferts en transit, top articles demandés (lié à la section H).

## 06 · Fonctionnalités complémentaires proposées

Je propose huit compléments, classés par priorité ; les trois premiers découlent directement des modules K, L et M.

| Priorité | Fonctionnalité | Ce que ça apporte |
| --- | --- | --- |
| P1 | Recouvrement | File des dossiers en défaut, affectation à un agent de recouvrement, promesses de paiement datées, historique des actions, sortie en contentieux |
| P1 | Livraison et preuve de remise | Tournées de livraison, statut en temps réel, photo + signature + géolocalisation à la remise, lien au numéro de série |
| P1 | Commissions des commerciaux | Barème par pays (sur conversion et sur encaissement), calcul mensuel, validation comptable, relevé consultable par le commercial |
| P2 | SAV et garantie | Ticket lié au numéro de série, diagnostic, réparation, échange, suivi par le client dans son application |
| P2 | Centre de notifications | Notifications in-app, SMS, WhatsApp et e-mail centralisées, modèles par pays et par langue (français, et langues locales en option) |
| P2 | Parrainage client | Code de parrainage, le filleul devient prospect de source « recommandation », remise ou bonus au parrain après conversion |
| P3 | Rapports exportables et planifiés | Exports Excel et PDF de tous les tableaux, envoi automatique hebdomadaire à la direction |
| P3 | API et intégrations | API pour un opérateur Mobile Money, un logiciel comptable ou un ERP (Odoo), webhooks sur versement validé et vente soldée |

## 07 · Règles transverses, rôles et impacts

Les nouveaux modules respectent les règles du socle : isolation par pays, synchronisation hors ligne, validation comptable et journal d'audit.

### Nouveaux rôles

| Rôle | Ajouté pour | Droits principaux |
| --- | --- | --- |
| Commercial | Module K | Prospects de sa zone, pointage, visites, simulation d'échéancier ; il peut être le même utilisateur que l'agent de collecte |
| Magasinier | Module M | Réceptions, livraisons, transferts, inventaires de son entrepôt |
| Agent de recouvrement | Section 06 | Dossiers en défaut qui lui sont affectés |
| Livreur | Section 06 | Ses tournées et les preuves de remise |

Les rôles existants gagnent : le **superviseur** la carte terrain, le pipeline et le rééchelonnement ; le **comptable** les encours, la balance âgée et la validation des ajustements de stock ; la **direction** les vues consolidées des trois pays.

### Règles transverses

- Toute donnée nouvelle (prospect, échéance, mouvement de stock) porte son pays et reste invisible hors de ce pays, sauf pour la direction et l'administrateur.
- Toute opération terrain fonctionne hors ligne et affiche son statut de synchronisation.
- Toute modification sensible (remise, rééchelonnement, ajustement de stock, réaffectation) exige un motif et entre dans le journal d'audit (section J).
- Les montants sont en FCFA, sans décimales, avec séparateur de milliers.

### Impacts sur les 49 écrans existants

| Écran existant | Modification |
| --- | --- |
| Catalogue et fiche article (client, agent) | Badge de disponibilité, choix comptant ou échelonné, simulateur |
| Achat et paiement (agent) | Imputation sur l'échéance, reste dû par échéance |
| Dossier client | Onglets Échéancier, Articles (numéros de série), Historique prospect |
| Validation comptable | Échéance concernée affichée, effet sur la réservation de stock |
| Supervision des agents | Lien vers la carte terrain et le fil d'activité |
| Tableau de bord central | KPI encours, retards, conversion, valeur du stock |
| Administration | Plans de paiement, entrepôts, zones, barèmes de commission |

### Modèle de données (nouvelles entités)

`Prospect`, `ProspectActivity`, `FieldCheckIn`, `WorkDay`, `Zone`, `SalesTarget`, `PaymentPlan`, `Installment`, `InstallmentContract`, `ClientScore`, `Warehouse`, `Location`, `StockItem`, `SerialNumber`, `StockMovement`, `Transfer`, `Reservation`, `InventoryCount`, `PurchaseOrder`, `Delivery`, `CollectionCase`, `Commission`. Chaque entité porte `countryCode`, `createdBy`, `createdAt` et, côté terrain, `syncStatus`.

## 08 · Répartition entre les 6 assistants

Je confie à chaque assistant un lot cohérent de 6 à 8 écrans, sans recouvrement : 44 écrans au total, qui s'ajoutent aux 49 du socle.

| Assistant | Lot | Support | Écrans | Numéros |
| --- | --- | --- | --- | --- |
| 1 | Prospection terrain (commercial) | Mobile 390 | 7 | 50 à 56 |
| 2 | Supervision terrain et pipeline | Web 1440 | 7 | 57 à 63 |
| 3 | Paiement échelonné, côté client et agent | Mobile 390 | 8 | 64 à 71 |
| 4 | Échelonné back-office, recouvrement, commissions | Web 1440 | 7 | 72 à 78 |
| 5 | Stock back-office | Web 1440 | 8 | 79 à 86 |
| 6 | Stock terrain, livraison, SAV, notifications | Mobile 390 + 1 web | 7 | 87 à 93 |

Règles communes à rappeler à chaque assistant :

- Il reçoit le prompt commun (section 09) suivi de son prompt de lot.
- Il livre un zip Stitch par lot, avec le HTML et une capture de chaque écran, nommés `NN_nom_ecran`.
- Il ne crée ni écran de connexion ni écran de choix du pays : ils existent déjà.
- Toute variante de couleur ou de police hors design system est rejetée à la revue.

## 09 · Prompts Google Stitch — prompt commun et assistants 1 à 3

Chaque assistant colle d'abord le prompt commun, puis le prompt de son lot, dans une seule demande Stitch.

### Prompt commun (à coller en tête pour les 6 assistants)

```text
Tu conçois des écrans pour GID, une application unique de vente et de collecte de versements utilisée au Togo, au Niger et au Mali. Les écrans s'ajoutent à une application existante : respecte strictement ce design system.

DESIGN SYSTEM (obligatoire, aucune autre couleur) :
- Bleu marque #1B365D (barre latérale web, en-têtes, éléments forts)
- Bleu action #2563EB (boutons principaux, liens), survol #1D4ED8
- Fond de page #F7F9FC, cartes blanches, bordures #E2E8F0, texte #0F172A
- Succès #0F8442, avertissement #9F6707, danger #DC2626
- Accent pays uniquement en petite pastille : Togo #006A4E, Niger #E05206, Mali #14B53A
- Police Inter ; chiffres alignés à droite en chiffres tabulaires ; cartes arrondies 12 px, ombre très légère
- Icônes linéaires type Lucide, pas d'illustrations 3D, pas de dégradés

CONTEXTE COMMUN À CHAQUE ÉCRAN :
- Textes de l'interface en français ; montants en FCFA sans décimales, séparateur de milliers (ex. 125 000 FCFA)
- Pays courant visible (drapeau + nom) dans l'en-tête ; sur le web, sélecteur de pays avec option « Consolidé » réservée à la direction
- Sur mobile, bandeau d'état de synchronisation (En ligne / Hors ligne · 3 opérations en attente) et badge par opération : Local, Synchronisé, Échec
- Données réalistes d'Afrique de l'Ouest : noms (Kossi Amegbor, Aïssata Traoré, Moussa Issoufou), quartiers (Bè, Tokoin, Agoè à Lomé ; Plateau à Niamey ; Hamdallaye à Bamako), opérateurs T-Money, Flooz, Orange Money, Moov Money
- Mobile : largeur 390 px, barre d'onglets en bas, cibles tactiles de 44 px minimum
- Web : largeur 1440 px, barre latérale bleu marque à gauche, en-tête avec recherche, pays et utilisateur
- États à montrer quand c'est utile : vide, chargement, erreur
- Ne crée pas d'écran de connexion ni de choix du pays : ils existent déjà.
```

### Assistant 1 — Prospection terrain (mobile, écrans 50 à 56)

```text
LOT : application mobile du COMMERCIAL qui recense des prospects sur le terrain. Conçois 7 écrans mobiles 390 px :

50 Démarrer ma tournée — carte de pointage : heure, position GPS avec précision en mètres, selfie optionnel, bouton « Démarrer la tournée » ; mention « Votre position n'est suivie que pendant la tournée ».
51 Accueil commercial — objectifs du mois en anneaux (prospects créés 34/50, conversions 9/15, encaissé 1 240 000 / 2 000 000 FCFA), relances du jour, bouton flottant « Nouveau prospect », bouton « Terminer la tournée ».
52 Nouveau prospect (formulaire en 3 étapes avec barre d'étapes) — 1 Identité : nom, téléphone avec indicatif pays, quartier, photo du point de vente ; 2 Besoin : catégorie, article d'intérêt, budget, comptant ou échelonné, source (porte-à-porte, recommandation, marché, événement, appel) ; 3 Confirmation : position GPS capturée, case de consentement à être recontacté, score froid/tiède/chaud.
53 Alerte doublon — le téléphone saisi existe déjà comme client : carte du client existant et bouton « Ouvrir le dossier client » à la place de la création.
54 Mes prospects — liste avec recherche, filtres en puces (étape, score, source), chaque ligne avec nom, quartier, étape, prochaine action datée, badge de synchronisation ; prospects sans action depuis 7 jours marqués en avertissement.
55 Fiche prospect — en-tête avec score et étape, actions rapides Appeler, WhatsApp, Itinéraire, Enregistrer une visite ; chronologie des échanges ; bouton « Simuler un échéancier » ; bouton « Marquer perdu » ouvrant le choix du motif.
56 Enregistrer une visite — check-in GPS (avec avertissement si l'écart avec la position du prospect dépasse 200 m), type d'échange, compte rendu, nouvelle étape, prochaine action avec date.
```

### Assistant 2 — Supervision terrain et pipeline (web, écrans 57 à 63)

```text
LOT : back-office web du SUPERVISEUR qui suit ses commerciaux sur le terrain. Conçois 7 écrans web 1440 px :

57 Carte terrain en direct — carte plein écran avec le dernier check-in de chaque commercial (avatar + heure), trace de la journée du commercial sélectionné, prospects et clients visités en points, zones non couvertes hachurées ; panneau latéral listant les commerciaux (en tournée, pas démarré, terminé).
58 Fil d'activité d'un commercial — sélecteur de commercial et de date, chronologie horodatée (pointage, prospect créé, visite, versement, relance) avec mini-carte à droite et KPI du jour.
59 Pipeline des prospects — kanban en 6 colonnes (Nouveau, Contacté, Intéressé, Négociation, Converti, Perdu) avec totaux par colonne, cartes avec nom, article, montant estimé, commercial, jours sans action ; bascule vers une vue tableau ; filtres agence, commercial, zone, source, score.
60 Fiche prospect côté superviseur — détail complet, historique, réaffectation à un autre commercial avec motif, journal des modifications.
61 Objectifs et performance — tableau des commerciaux avec objectifs et réalisé (prospects, conversions, encaissé) en barres de progression, taux de conversion, délai moyen prospect → client ; bouton « Définir les objectifs du mois ».
62 Classement — podium et tableau classé par agence et par pays, évolution par rapport au mois précédent.
63 Zones de prospection — carte des secteurs dessinés par quartier, couleur par commercial affecté, liste des zones avec nombre de prospects et taux de couverture ; création et modification d'une zone.
```

### Assistant 3 — Paiement échelonné, client et agent (mobile, écrans 64 à 71)

```text
LOT : paiement échelonné dans l'application CLIENT et l'application AGENT. Conçois 8 écrans mobiles 390 px :

64 Choix du mode de paiement sur la fiche article — badge de disponibilité en stock, deux cartes « Payer comptant » et « Payer en plusieurs fois », la seconde affichant « dès 15 000 FCFA / mois ».
65 Simulateur d'échéancier — choix du plan (ex. 3 mois, 6 mois mensuel, 12 semaines), curseur d'apport, tableau des échéances avec dates et montants, frais affichés, coût total en évidence, plafond selon le score client.
66 Contrat d'échéancier — résumé lisible (article, apport, échéances, pénalité de retard), case d'acceptation, validation par code OTP reçu par SMS ou signature au doigt.
67 Mon échéancier (client) — progression du remboursement, prochaine échéance en carte forte, liste des échéances avec statut (à venir, due, payée, partielle, en retard), bouton « Payer maintenant ».
68 Payer une échéance par Mobile Money — choix de l'opérateur du pays, montant prérempli modifiable, numéro, confirmation, écran d'attente puis succès avec reçu.
69 Rappels et notifications du client — liste des rappels J-3, J, J+3, paramètres de canal (SMS, WhatsApp).
70 Encaissement d'échéance par l'agent — recherche du client, échéance due affichée, saisie du montant reçu en espèces, imputation automatique montrée avant validation, reçu.
71 Retards de ma tournée (agent) — clients en retard triés par ancienneté et montant, distance, bouton Appeler et Itinéraire, statut de synchronisation.
```

## 10 · Prompts Google Stitch — assistants 4 à 6

Même règle : le prompt commun de la section 09 d'abord, puis le prompt du lot.

### Assistant 4 — Échelonné back-office, recouvrement, commissions (web, écrans 72 à 78)

```text
LOT : back-office web du COMPTABLE, du SUPERVISEUR et de l'ADMINISTRATEUR pour le crédit, le recouvrement et les commissions. Conçois 7 écrans web 1440 px :

72 Plans de paiement (administrateur) — tableau des plans par pays (nom, apport minimum, nombre d'échéances, fréquence, frais, pénalité, articles éligibles, actif/inactif) et panneau latéral de création/modification avec aperçu d'un échéancier type.
73 Encours et échéances — KPI (encours total, attendu sur 30/60/90 jours, taux de retard), courbe des encaissements attendus vs reçus, tableau des échéanciers actifs filtrable par pays, agence, agent, plan, statut.
74 Balance âgée des retards — barres empilées 0–30, 31–60, 61–90, plus de 90 jours par agence, tableau détaillé des clients en retard avec score A/B/C et dernière action.
75 Détail d'un échéancier — dossier client, article et numéro de série, échéances et versements imputés, journal ; actions Rééchelonner (assistant en 2 étapes avec nouveau plan et motif obligatoire, ancien plan archivé) et Surcharger le score (motif obligatoire).
76 File de recouvrement — dossiers en défaut en tableau avec montant dû, jours de retard, agent de recouvrement affecté ; affectation en masse ; statuts : à traiter, promesse de paiement, en cours, contentieux, soldé.
77 Dossier de recouvrement — historique des actions (appel, visite, promesse datée), formulaire d'ajout d'action, prochaine échéance de promesse, bouton « Passer en contentieux ».
78 Commissions des commerciaux — barème par pays, calcul du mois par commercial (conversions, encaissements, montant de commission), statut brouillon / validé / payé, validation comptable et export.
```

### Assistant 5 — Stock back-office (web, écrans 79 à 86)

```text
LOT : gestion de stock avancée multi-pays, back-office web du MAGASINIER, du COMPTABLE et de la DIRECTION. Afficher partout trois quantités : Physique, Réservé, Disponible. Conçois 8 écrans web 1440 px :

79 Tableau de bord stock — KPI (valeur du stock en FCFA, articles en rupture, sous le seuil, réservations en attente, transferts en transit), top articles demandés, articles dormants depuis 90 jours, sélecteur d'entrepôt.
80 Articles en stock — tableau avec référence, code-barres, catégorie, entrepôt, physique, réservé, disponible, seuil, valeur ; badge rouge rupture, ambre sous le seuil ; filtres et export.
81 Fiche article stock — quantités par entrepôt du pays, emplacements, numéros de série/IMEI avec statut (en stock, réservé, vendu au client X, SAV), lots et dates d'expiration, historique des mouvements.
82 Entrepôts et emplacements — liste des entrepôts (central pays, dépôts d'agence, véhicules), arborescence allée/rayon/case, taux d'occupation.
83 Journal des mouvements — tableau chronologique (réception, réservation, livraison, transfert, retour, ajustement, perte) avec quantité signée, utilisateur, motif, pièce jointe ; filtres par type, article, entrepôt, période.
84 Transferts inter-entrepôts — liste avec statut (demandé, en transit, reçu, écart) et assistant de création : départ, arrivée, articles et quantités, numéros de série ; transfert entre pays signalé « validation de la direction requise ».
85 Bons de commande fournisseur — liste avec statut (brouillon, envoyé, reçu partiellement, reçu, clôturé), proposition automatique de réapprovisionnement sous le seuil, détail d'un bon.
86 Inventaire — campagnes d'inventaire (tournant ou complet), progression du comptage, rapport d'écarts valorisés avec validation comptable et motif.
```

### Assistant 6 — Stock terrain, livraison, SAV, notifications (mobile, écrans 87 à 93)

```text
LOT : opérations terrain du MAGASINIER, du LIVREUR et du CLIENT, plus un écran web. Conçois 6 écrans mobiles 390 px et 1 écran web 1440 px :

87 Comptage d'inventaire (mobile) — scan du code-barres en plein écran, emplacement en cours, saisie de quantité au pavé numérique, comptage à l'aveugle (quantité attendue jamais affichée), liste des lignes comptées, fonctionnement hors ligne.
88 Réception de marchandise (mobile) — bon de commande attendu, scan des articles et des numéros de série, quantités reçues vs commandées, photo d'une avarie, validation.
89 Ma tournée de livraison (livreur, mobile) — liste ordonnée des livraisons du jour avec adresse, client, articles, statut (à livrer, en route, livré, échec), carte compacte, bouton Itinéraire.
90 Preuve de remise (livreur, mobile) — scan du numéro de série remis, photo, signature du client au doigt, géolocalisation capturée, motif obligatoire en cas d'échec.
91 Suivi de ma commande et SAV (client, mobile) — étapes de livraison, article avec numéro de série et fin de garantie, bouton « Signaler un problème » ouvrant un ticket (catégorie, description, photos).
92 Centre de notifications (mobile) — notifications groupées par type (échéances, livraisons, SAV, parrainage), non lues en évidence, préférences par canal.
93 Tickets SAV (web 1440) — tableau des tickets avec statut (ouvert, diagnostic, en réparation, échangé, clos), délai, numéro de série ; détail du ticket avec historique et actions.
```

## 11 · Critères d'acceptation

Je valide un lot de maquettes, puis le module développé, seulement si chaque point ci-dessous est vérifié.

### Maquettes (revue de chaque lot Stitch)

- [ ] Tous les écrans du lot sont livrés, numérotés et nommés `NN_nom_ecran`, avec HTML et capture.
- [ ] Aucune couleur, police ou rayon hors design system ; l'accent pays n'apparaît qu'en pastille.
- [ ] Pays courant visible ; sélecteur « Consolidé » présent seulement sur les écrans de la direction.
- [ ] Statut de synchronisation visible sur chaque écran mobile de saisie.
- [ ] Montants en FCFA sans décimales, textes en français, données réalistes.
- [ ] Aucun écran en double avec le socle (pas de connexion, pas de choix du pays).

### Module K — Prospection

- [ ] Un prospect créé hors ligne apparaît chez le superviseur dans les 2 minutes après le retour du réseau.
- [ ] Un téléphone déjà client bloque la création et ouvre le dossier client.
- [ ] La conversion transforme le prospect en dossier client sans ressaisie, historique conservé.
- [ ] Aucune position n'est enregistrée en dehors d'une tournée pointée.
- [ ] Un check-in à plus de 200 m du prospect est signalé au superviseur.

### Module L — Paiement échelonné

- [ ] Le simulateur, le contrat et l'échéancier affichent les mêmes montants et les mêmes dates.
- [ ] Un versement s'impute sur l'échéance la plus ancienne ; le surplus couvre les suivantes.
- [ ] L'échéancier ne change qu'après validation comptable du versement.
- [ ] Les rappels J-3, J et J+3 partent selon le canal choisi par le client.
- [ ] Un rééchelonnement sans motif est refusé ; l'ancien plan reste consultable.

### Module M — Stock

- [ ] Disponible = physique − réservé, sur tous les écrans, à tout instant.
- [ ] Le premier versement validé réserve l'article ; la réservation expirée est libérée automatiquement.
- [ ] Aucun article à disponible nul n'est vendable au catalogue.
- [ ] Chaque numéro de série vendu est lié à un dossier client et retrouvable depuis le SAV.
- [ ] Un transfert entre pays est bloqué sans validation de la direction.
- [ ] Tout ajustement, perte ou écart d'inventaire porte un motif et figure au journal d'audit.

### Non fonctionnel

- [ ] Les écrans mobiles restent utilisables sur un Android d'entrée de gamme en 3G.
- [ ] Les données d'un pays restent invisibles d'un autre pays (tests d'isolation pour chaque nouvelle entité).
- [ ] Le build React + TypeScript passe sans erreur, avec les nouveaux écrans ajoutés au registre `/ecrans`.

