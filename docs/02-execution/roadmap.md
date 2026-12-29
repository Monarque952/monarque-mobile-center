# Feuille de route du développement — Mobile Center Services

**Mise à jour : 29 décembre 2026.** Le lancement initial est réorienté vers les services techniques à Lubumbashi. La vente d'appareils reste une phase future.

**État du projet : phases B0 à B9 livrées, frontend MMC intégré sur le contrat API, qualification live à réaliser avant le premier lancement en production contrôlée.** Le frontend n'est pas la source de vérité métier : il consomme l'API publique MMC et reste soumis aux contrôles live, sécurité et responsive. Une préproduction séparée sera ajoutée après l'ouverture publique pour les mises à jour ultérieures.

La transformation orientée acquisition client et service à domicile est détaillée dans le [plan d'évolution V2 — services techniques à domicile](plan-evolution-services-domicile-v2.md), qui devient la référence des prochaines mises à jour fonctionnelles.

## Ordre de livraison validé

1. Socle MMC Core et sécurité.
2. Services techniques et gestion des interventions.
3. Interfaces et administration nécessaires au lancement.
4. Premier lancement direct en production contrôlée à Lubumbashi.
5. Commerce de produits, paiements de vente et logistique, dans une phase ultérieure.

Cette réorganisation ne supprime pas les fonctions de vente du périmètre global ; elle empêche simplement la vente de bloquer le premier lancement.

## Phase 0 — Fondation fonctionnelle (cadrage P0 terminé)

Livrables :

- orientation stratégique services documentée ;
- périmètre de lancement distingué du périmètre futur ;
- exigences et scénarios d'acceptation ;
- architecture Medusa + MMC Core ;
- registre des décisions ouvertes ;
- parcours, acteurs et permissions ;
- statuts et transitions pour réparation, devis, SAV, réclamation et reprise.
- décisions P0 pour domicile, zones, créneaux, frais, restitution, confidentialité et coordination terrain ([fiche P0](../00-cadrage/P0-decisions-services-domicile.md)).

**Porte de sortie P0 :** cadrage technique terminé ; les validations externes
(barème, quartiers, politique SAV, rétention et consentements) restent des
conditions bloquantes avant ouverture publique.

**Réalisé dans la phase 0 :** périmètre, exigences, états métier, messagerie, interfaces inventoriées, matrice RBAC, modèle de données, ADR-001–004, PoC planifiés et stratégie de test. **Non réalisé :** build, migration, tests automatisés, maquettes, qualification des paiements.

## Phase 1 — Socle MMC Core et sécurité

La phase 1 a été développée selon le [plan d'implémentation backend Full API](plan-implementation-backend-v1.md) et l'[ADR-005](../01-architecture/ADR-005-socle-backend-full-api.md). Le frontend est construit séparément sur le contrat stabilisé, sans déplacer de logique métier dans l'interface.

- initialiser le monorepo et les contrôles qualité ;
- définir les contrats API MMC ;
- mettre en place l'identité et les comptes clients ;
- définir les rôles et permissions serveur ;
- préparer la base des dossiers d'intervention ;
- préparer le stockage privé des documents et médias ;
- mettre en place les logs, l'audit et les environnements ;
- prouver les contrôles d'accès par des tests positifs et négatifs.

**Porte de sortie P1 :** séparation des données entre clients démontrée ; permissions des techniciens et agents vérifiées ; fichiers privés protégés ; aucun secret ni accès interne exposé.

## Phase 2 — Services techniques

- demande d'intervention ;
- fiche de l'appareil et symptômes déclarés ;
- dépôt et restitution avec preuve ;
- diagnostic ;
- devis et acceptation ;
- attribution à un technicien ;
- états de réparation ;
- réparation matérielle et logicielle ;
- notifications ;
- historique client ;
- réclamations, garanties et SAV ;
- messagerie privée client–MMC.

**Porte de sortie P2 :** parcours complet d'une intervention démontré, depuis la demande jusqu'à la restitution, avec contrôle des autorisations et historique vérifiable.

## Phase 3 — Interfaces et administration de lancement — intégrée, à qualifier

La porte de sortie backend locale a été atteinte avec B9. Le handoff API V1 RC1 est intégré ; il reste à qualifier les parcours navigateur en mode API réelle, la responsive, l'accessibilité et les erreurs réseau avant le premier lancement en production contrôlée.

- interface web responsive ;
- PWA si elle apporte une valeur immédiate ;
- console d'administration ;
- espace technicien ;
- espace support ;
- notifications et états d'erreur ;
- design system MMC ;
- accessibilité et tests sur les appareils ciblés.

Les applications iOS et Android natives pourront suivre lorsque le parcours web/PWA sera stabilisé et que leur priorité sera confirmée par l'usage réel.

**Porte de sortie P3 :** équipe capable de gérer les dossiers réels ; expérience client compréhensible ; parité fonctionnelle sur les interfaces retenues.

## Phase 4 — Premier lancement direct en production contrôlée à Lubumbashi

- tests de bout en bout sur données synthétiques avant ouverture publique ;
- tests de sécurité, permissions et fichiers ;
- sauvegarde et restauration ;
- monitoring et alertes ;
- procédures de support et d'incident ;
- validation des politiques de déverrouillage, garanties et données personnelles ;
- préparation de l'offre commerciale de services ;
- ouverture publique contrôlée à Lubumbashi, puis observation et corrections rapides.

**Porte de sortie P4 :** aucun défaut bloquant connu sur les services lancés ; procédures opérationnelles documentées ; équipe prête à traiter les demandes ; règle de passage par préproduction activée pour les versions suivantes.

## Phase 5 — Réactivation progressive de la vente

Cette phase sera ouverte après stabilisation des services techniques.

Elle couvrira notamment :

- catalogue et variantes ;
- visibilité commerciale ;
- paniers et commandes ;
- paiements liés aux produits ;
- prix USD/CDF ;
- avis et promotions ;
- retrait, livraison et expédition ;
- validation des fournisseurs, garanties, retours et conformité commerciale.

**Porte de sortie P5 :** validation technique, opérationnelle, juridique et financière avant toute vente réelle.

## Règles de travail avec Codex

1. Un objectif à la fois : expliquer périmètre, fichiers autorisés, livrables et critères d'arrêt.
2. Tests avant fermeture de phase ; présenter commandes exécutées, résultats et limites.
3. Ne pas déclarer « terminé » tant qu'une exigence bloquante n'est pas démontrée.
4. Aucun fork/patch du code source Medusa ; tout ajout est identifié comme code MMC.
5. Ne pas implémenter silencieusement une règle encore ouverte : demander arbitrage ou utiliser une simulation strictement marquée comme telle.
6. Commits et PR lisibles, vérifiables ; CI requise avant intégration sur la branche principale après configuration.
7. Ne jamais mettre des secrets, données personnelles réelles ou identifiants de paiement de production dans les tests.

## État de suivi

- Phase 0 : **clôturée pour l'implémentation**.
- Phase 1 : **B0 à B9 livrés et CI backend verte**.
- Phase 2 : **fonctionnalités backend livrées ; validation métier et parcours de production contrôlée encore requis**.
- Phase 3 : **frontend intégré ; qualification live, responsive et accessibilité restantes**.
- Phase 4 : **premier lancement direct non réalisé : infrastructure, secrets, sauvegardes/alertes, smoke live et validations humaines restantes**.
- Phase 5 vente : **reportée**.
- Évolution V2 domicile : **plan documenté, implémentation non démarrée**.
- Backend exécutable et tests automatisés présents ; les tests d'intégration nécessitent PostgreSQL et sont exécutés par la CI.
