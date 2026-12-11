# Prompt Google Stitch — Assistant 5 : Stock back-office

## Instructions

1. Ouvrez [Google Stitch](https://stitch.google.com)
2. Créez un nouveau projet mobile/web
3. Collez d'abord le **PROMPT COMMUN**, puis le **PROMPT DU LOT**
4. Exportez en zip et nommez `stitch_assistant_5.zip`

---

## PROMPT COMMUN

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

---

## PROMPT DU LOT — Assistant 5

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

---

## Règles de production

- Un seul design system (bleu nuit #1B365D, bleu action #2563EB, fond #F7F9FC, police Inter)
- Un écran par fonction, jamais par pays
- Écrans web 1440 px avec barre latérale bleu marque à gauche
- Nommez chaque fichier `NN_nom_ecran` (ex: `79_tableau_de_bord_stock`, `80_articles_en_stock`)
- Livrez un zip avec HTML et capture de chaque écran

---

## Écrans à produire (8)

| N° | Nom | Description |
|---|-----|-------------|
| 79 | Tableau de bord stock | KPI, sélecteur d'entrepôt |
| 80 | Articles en stock | Tableau avec quantités |
| 81 | Fiche article stock | Détail complet, numéros de série |
| 82 | Entrepôts et emplacements | Arborescence, taux d'occupation |
| 83 | Journal des mouvements | Historique chronologique |
| 84 | Transferts inter-entrepôts | Liste et assistant de création |
| 85 | Bons de commande fournisseur | Liste et détail |
| 86 | Inventaire | Campagnes et rapport d'écarts |
