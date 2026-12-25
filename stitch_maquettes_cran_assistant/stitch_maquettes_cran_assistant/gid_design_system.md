---
name: "GID — Design System"
description: "Système de design unifié de GID pour la vente, la prospection terrain et le suivi de collecte au Togo, au Niger et au Mali."
---

## Overview

GID est une plateforme professionnelle de gestion commerciale et financière multi-pays (Togo, Niger, Mali). L'interface privilégie la lisibilité immédiate, la rigueur des données chiffrées et la rapidité d'exécution sur le terrain comme au back-office. Le style est **Corporate / Modern** : surfaces blanches nettes sur fond gris bleuté très clair, hiérarchie typographique stricte en Inter avec chiffres tabulaires, et aucune fioriture décorative (pas de dégradés, pas d'illustrations 3D, pas d'ombres portées lourdes).

## Colors

La palette repose exclusivement sur les couleurs officielles de GID :

- **Bleu marque (`primary`)** `#1B365D` : barre latérale web, en-têtes structurants, éléments d'ancrage.
- **Bleu action (`action`)** `#2563EB` (survol `#1D4ED8`) : boutons d'action principaux, liens actifs, états sélectionnés.
- **Surfaces et texte** : fond de page `#F7F9FC`, cartes blanches `#FFFFFF`, bordures `#E2E8F0`, texte principal `#0F172A`, texte secondaire `#475569`.
- **Statuts sémantiques** : succès `#0F8442`, avertissement `#9F6707`, danger `#DC2626`, utilisés uniquement pour porter une information d'état.
- **Accents pays** : Togo `#006A4E`, Niger `#E05206`, Mali `#14B53A`, réservés strictement aux petites pastilles d'identification pays.

```yaml
colors:
  primary: "#1B365D"
  on-primary: "#FFFFFF"
  primary-container: "#EBF1F8"
  on-primary-container: "#1B365D"
  action: "#2563EB"
  on-action: "#FFFFFF"
  action-hover: "#1D4ED8"
  action-container: "#EFF6FF"
  on-action-container: "#1D4ED8"
  background: "#F7F9FC"
  on-background: "#0F172A"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-subtle: "#F1F5F9"
  on-surface-variant: "#475569"
  muted: "#64748B"
  outline: "#E2E8F0"
  outline-strong: "#CBD5E1"
  success: "#0F8442"
  on-success: "#FFFFFF"
  success-container: "#ECFDF5"
  on-success-container: "#0F8442"
  warning: "#9F6707"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#9A6307"
  danger: "#DC2626"
  on-danger: "#FFFFFF"
  danger-container: "#FEF2F2"
  on-danger-container: "#D92626"
  country-togo: "#006A4E"
  country-niger: "#E05206"
  country-mali: "#14B53A"
```

## Typography

L'ensemble de l'application utilise la police **Inter** pour sa neutralité, sa clarté à petite taille et la précision de ses chiffres tabulaires (`tabular-nums`). Les montants en FCFA, pourcentages, compteurs et dates sont alignés à droite dans les tableaux et utilisent systématiquement des chiffres tabulaires.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
```

## Layout & Spacing

Le back-office web (1440 px) s'articule autour d'une barre latérale fixe à gauche en bleu marque `#1B365D` (248 px), d'un en-tête supérieur blanc (64 px) avec recherche globale, sélecteur de pays et profil utilisateur, et d'une zone de contenu fluide sur fond `#F7F9FC`. L'échelle d'espacement repose sur un pas strict de 4 px / 8 px.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  section: 24px
  sidebar: 248px
  topbar: 64px
```

## Elevation & Depth

Les cartes et panneaux reposent sur une bordure fine `#E2E8F0` (1 px) associée à une ombre portée très légère (`0 1px 2px rgba(15, 23, 42, 0.04)`). Aucun flou d'arrière-plan (`backdrop-blur`), aucune ombre lourde, aucun dégradé.

## Shapes

Les cartes principales et conteneurs utilisent un rayon de `12px` (`rounded-card`), les boutons, champs de saisie et éléments internes `8px` (`rounded-DEFAULT`), et les pastilles/avatars `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  card: 12px
  full: 9999px
```

## Motion & Micro-interaction

Les transitions sont brèves et fonctionnelles (150 ms pour les états de survol et changements d'onglets, 200 ms pour l'ouverture de panneaux latéraux). Aucune animation en boucle ni effet décoratif.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  panel-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Langue** : français clair, direct et opérationnel, sans anglicismes inutiles ni jargon technique.
- **Montants** : toujours en `FCFA`, sans décimales, avec espace insécable comme séparateur de milliers (ex. `125 000 FCFA`, `1 240 000 FCFA`).
- **Boutons** : verbes d'action précis (« Réaffecter le prospect », « Définir les objectifs », « Créer une zone »).
- **Données** : noms, quartiers et agences réalistes d'Afrique de l'Ouest (Lomé, Niamey, Bamako).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
