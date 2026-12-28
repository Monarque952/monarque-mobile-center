# Handoff API vers les clients — V1 RC1

**Statut : contrat intégré par MMC Web ; qualification live et couverture navigateur encore requises avant le premier lancement en production contrôlée.**

## Contrat de référence

- Contrat source : `services/mmc-core/api-contracts/openapi-v1.json`.
- Version de handoff : `1.0.0-rc.1`.
- Nombre de routes validées : 56.
- Types TypeScript : `packages/mmc-api-contract/src/generated.d.ts`.
- Génération : `pnpm api:types`.
- Toute modification d’API doit modifier le contrat, régénérer les types et passer la CI.

## Parcours prioritaires

| Ordre | Parcours | Routes principales | États à traiter |
|---|---|---|---|
| 1 | Identité | `/v1/me`, `/v1/me/profile`, `/v1/me/permissions`, `/v1/me/account` | non authentifié, actif, suspendu, compte clôturé |
| 2 | Appareils | `/v1/devices`, `/v1/devices/:id` | liste vide, création, modification, archivage |
| 3 | Intervention | `/v1/service-cases`, `/v1/service-cases/:id`, `/transitions` | demande, dépôt, diagnostic, réparation, restitution, erreur de transition |
| 4 | Devis | `/v1/service-cases/:id/quotes`, `/accept`, `/decline` | aucun devis, devis expiré, acceptation, refus, nouvelle révision |
| 5 | Messagerie | `/v1/me/conversation`, messages, pièces jointes | conversation vide, message envoyé, pièce en quarantaine, fichier refusé |
| 6 | Notifications | `/v1/notifications`, `/:id/read` | aucune, non lue, lue, notification inaccessible |
| 7 | Garantie/SAV | `/v1/warranty-cases`, transitions, résolutions | éligibilité, preuve, décision, clôture |

## Règles client obligatoires

- Le client ne décide jamais seul d’un prix, d’un droit, d’un paiement ou d’un état métier.
- Toute réponse `401`, `403`, `404`, `409` ou `422` doit avoir un état UI explicite.
- Les boutons d’action sont dérivés des permissions et de l’état renvoyés par l’API.
- Les transitions sont affichées après confirmation serveur, jamais après une simple action locale.
- Les pièces jointes sont considérées indisponibles tant que le serveur ne les a pas validées.
- Le client ne conserve aucune donnée sensible dans un stockage persistant non sécurisé.
- Le compte clôturé ne doit plus pouvoir s’authentifier ; son historique métier reste consultable selon les règles d’accès.

## Critères de qualification des écrans intégrés

- importer `@mmc/api-contract` ou le fichier généré équivalent ;
- brancher les écrans sur des réponses API réelles ou des fixtures explicitement marquées ;
- couvrir chargement, succès, vide, erreur, permission refusée et conflit ;
- tester chaque parcours contre l’API avant validation visuelle ;
- ne pas ajouter de logique métier divergente dans le client.
