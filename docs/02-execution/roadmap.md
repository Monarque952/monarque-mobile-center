# Feuille de route du développement — de zéro à V1

**Statut actuel : phase 0, documentation initiale.** Aucune fonctionnalité n'est développée ou testée.

Ce projet **n'est pas livré en « V1 réduite »** : toutes les familles de fonctionnalités validées restent des objectifs V1. Les sous-phases permettent de livrer et vérifier progressivement sans supprimer ce périmètre.

## Phase 0 — Fondation fonctionnelle (en cours)

Livrables :
- périmètre V1 et exclusions ;
- exigences identifiées et scénarios d'acceptation ;
- ADR architecture Medusa + MMC Core ;
- registres des décisions ouvertes ;
- découpage des parcours, acteurs et permissions ;
- spécification des statuts et transitions pour commande, réparation, devis, SAV, reprise et livraison.

**Porte de sortie P0 :** aucune contradiction majeure ; rôles, flux métier et règles de paiements/identité assez clairs pour programmer les PoC ; décisions bloquantes affectées à un responsable et une échéance. Validation explicite du périmètre.

## Phase 1 — Prototypes techniques et socle

- outillage monorepo et contrôles qualité ;
- Medusa v2 déployé localement depuis dépendance officielle, sans modification source ;
- extension MMC disponibilité et contrôle du checkout démontrés en tests ;
- PoC d'identité commune Medusa/MMC Core ;
- démonstration du parcours confirmation → paiement (en mode simulation si prestataire non validé) ;
- schémas API, versionnement, migrations et politique d'autorisation ;
- socle de logs, tests et environnements.

**Porte de sortie P1 :** essais exécutables + tests verts ; interdiction de contournement de la disponibilité sur les chemins publics ; séparation Medusa/source propriétaire prouvée ; identité cohérente. Les paiements réels restent bloqués jusqu'à sélection du prestataire.

## Phase 2 — Commerce, comptes et administration

- catalogue, catégories, variantes, visibilité, recherche, prix USD/CDF ;
- modes d'achat direct / confirmation / devis ;
- paniers, commandes, promotions, avis, paiements (intégration selon vérifications), historiques ;
- comptes, rôles, permissions, journal d'audit, console admin ;
- retrait, livraison, expédition selon zones validées.

**Porte de sortie P2 :** scénarios de commerce et cas d'abus couverts, double encaissement interdit, tests de prix/devise, commandes visibles seulement par les ayants droit.

## Phase 3 — MMC Core métier

- dossiers de réparation, diagnostic, devis, intervention, notifications ;
- garanties, service après-vente, réclamations, reprise/échange ;
- boîte de réception privée, messages texte, médias, vocaux et attribution des agents ;
- droits d'accès à granularité client/agent et protection des fichiers.

**Porte de sortie P3 :** client A isolé de client B sur tous les chemins (API, WebSocket, fichiers), états de dossiers vérifiés, procédures déverrouillage et reprises validées.

## Phase 4 — Interfaces complètes

- Web responsive et PWA ;
- iOS natif ;
- Android natif ;
- administration web et design system MMC (blanc/violet/magenta) ;
- notifications, navigation de tous les parcours, accessibilité, états d'erreurs.

**Porte de sortie P4 :** parité fonctionnelle requise entre plateformes, tests manuels et automatisés sur appareils pris en charge, expérience native conforme.

## Phase 5 — Préproduction et lancement

- tests de bout en bout, charge et fiabilité ;
- contrôles de sécurité (auth, permissions, fichiers, données personnelles, secrets) ;
- sauvegarde et restauration, monitoring, alertes et support ;
- vérification légale/commerciale des garanties, facturation, paiement, confidentialité ;
- publication PWA et soumissions aux stores ; conduite des opérations réelles de Kolwezi/Lubumbashi.

**Porte de sortie P5 :** zéro défaut bloquant connu ; scénarios critiques prouvés ; procédures de rollback et incident testées ; validations de publication et prestataires obtenues.

## Règles de travail avec Codex

1. Un objectif à la fois : expliquer périmètre, fichiers autorisés, livrables et critères d'arrêt.
2. Tests avant fermeture de phase ; présenter commandes exécutées, résultats et limites.
3. Ne pas déclarer « terminé » tant qu'une exigence bloquante n'est pas démontrée.
4. Pas de code dupliquant inutilement les fonctions commerciales natives Medusa.
5. Aucun fork/patch du code source Medusa ; tout ajout est identifié comme code MMC.
6. Ne pas implémenter silencieusement une règle encore ouverte : demander arbitrage ou utiliser une simulation strictement marquée comme telle.
7. Commits et PR lisibles, vérifiables ; CI requise avant intégration sur la branche principale après configuration.
8. Ne jamais mettre des secrets, données personnelles réelles ou identifiants de paiement de production dans les tests.

## État de suivi

- Phase 0 : **en cours**.
- Phases 1–5 : **non démarrées**.
- Aucun environnement exécutable et aucun test produit à ce stade.
