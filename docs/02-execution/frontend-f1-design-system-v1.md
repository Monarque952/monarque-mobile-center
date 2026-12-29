# F1 — Système visuel et états UI communs

**Statut : implémenté et contrôlé par CI.**

F1 consolide l'identité visuelle MMC sans modifier le contrat API ni les règles
métier. Les écrans utilisent une même base de tokens, de primitives et d'états
afin de garder une expérience cohérente pendant les phases F2 à F9.

## 1. Invariants visuels

- fond blanc dominant, surfaces lavande discrètes, violet MMC et accent magenta ;
- typographies système déterministes, sans dépendance Google Fonts distante ;
- logo officiel uniquement depuis `public/brand` et `LOGO_CONFIG` ;
- logo horizontal lisible sur desktop et emblème compact sur mobile ;
- rayons, focus, ombres et transitions définis par tokens ;
- zones tactiles principales d'au moins 44 px ;
- contraste, focus clavier et `prefers-reduced-motion` pris en charge ;
- aucune palette ou primitive critique ne doit être recréée localement dans un
  écran lorsqu'un composant partagé existe.

## 2. Primitives partagées

`components/ui/primitives.tsx` fournit :

- `BrandLogo` ;
- `Button` ;
- `SurfaceCard` ;
- `StatusLabel` ;
- `FieldLabel`, `TextInput`, `SelectInput`, `TextArea` ;
- `AvatarMonogram`, `SkeletonLine` ;
- `ConfirmModal` ;
- `ToastLiveRegion`.

Les champs utilisent `mq-control`, les éléments interactifs utilisent
`mq-focusable`, les cartes utilisent `mq-surface-card` et les statuts utilisent
`mq-status-pill`. Ces classes sont centralisées dans `app/globals.css`.

## 3. États communs

`components/ui/state-views.tsx` fournit des vues réutilisables pour :

- chargement ;
- vide ;
- erreurs API 401, 403, 404, 409, 422 et 5xx ;
- session expirée ;
- réseau indisponible avec `OfflineStateView` ;
- sauvegarde en cours avec `SavingState` ;
- feedback inline et notifications live.

Un écran métier doit réutiliser ces états ou documenter explicitement pourquoi
un état n'est pas applicable. Un simple bouton désactivé ne remplace pas une
explication accessible.

## 4. En-tête commun

`components/ui/page-header.tsx` fournit l'en-tête de page partagé par le shell :
titre, sous-titre, libellé optionnel et action. Les nouveaux écrans ne doivent
pas recréer leur propre hiérarchie de titre sans raison documentée.

## 5. Contrôle automatique

```text
pnpm frontend:f1:check
```

Le contrôle vérifie l'existence des tokens et primitives, l'usage des classes
visuelles partagées, l'intégration de `PageHeader` dans `AppShell`, l'absence de
polices externes et la présence des états communs. Il est exécuté dans la CI
après le contrôle F0.

## 6. Règles pour les phases suivantes

Avant chaque PR frontend :

1. réutiliser une primitive existante ;
2. ajouter un token si une nouvelle valeur est réellement nécessaire ;
3. ne pas introduire de couleur hexadécimale ou de rayon local pour contourner
   le système ;
4. vérifier desktop, tablette et mobile ;
5. vérifier focus clavier, erreur, vide, chargement et succès ;
6. joindre une preuve visuelle lorsqu'une composition est modifiée ;
7. laisser la CI F0/F1 passer sur le SHA exact de la PR.

F1 ne déclare pas les parcours métier complets. Il fournit la base stable pour
F2, qui construira le parcours client de service à domicile et de géolocalisation.
