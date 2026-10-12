# MonarQue Mobile Center (MMC)

Plateforme unifiée de vente d'appareils électroniques et de services techniques, conçue pour Kolwezi et Lubumbashi (RDC).

> **État du projet : phase 0 — cadrage et architecture.** Aucun code applicatif n'est encore livré.

## Principes non négociables

1. **Aucun stock géré par MMC** : pas de quantités disponibles, d'entrepôts, de mouvements ou de réservations de stock. Les quantités commandées restent possibles sur les lignes d'une commande ; elles ne représentent pas du stock.
2. **Disponibilité commerciale pilotée par MMC** : chaque produit/variante doit pouvoir être désactivé et masqué du catalogue public. Toute nouvelle commande doit respecter cet état, y compris après l'ajout au panier.
3. **Messagerie privée client ↔ équipe MMC uniquement** : une conversation générale par client, aucun dialogue ni accès transversal entre clients. Contrôle des autorisations côté serveur.
4. **Medusa v2 pour les fonctions e-commerce** : catalogue, paniers, prix, commandes, promotions et intégrations de paiement. **Ne jamais modifier le code source de Medusa**.
5. **MMC Core propriétaire séparé** : disponibilité, demandes de devis, réparations, déverrouillage, maintenance, reprises, garanties, SAV et messagerie.
6. **Un même backend métier pour les plateformes V1** : site web responsive, PWA, application iOS native et application Android native.
7. **Aucun portail ni fichier fournisseur en V1** ; la disponibilité auprès des partenaires est traitée opérationnellement par MMC.

## Périmètre V1 validé

- Produits : smartphones neufs et d'occasion/reconditionnés, tablettes, ordinateurs, accessoires et pièces détachées.
- Services : réparations, maintenance, déverrouillage, autres services techniques, reprise/échange, garantie et SAV.
- Vente : parcours hybrides (direct / confirmation MMC / devis), paiements en ligne et à la remise, suivi des commandes, avis et promotions.
- Relation client : comptes avec email et téléphone, messages texte/images/documents/vocaux, notifications push.
- Exploitation : administration, support, ventes, techniciens et livreurs ; retrait, livraison et expédition.
- Déploiement commercial initial : Kolwezi et Lubumbashi ; affichage des prix en USD et CDF.

## Documentation du projet

- [Cadrage fonctionnel V1](docs/00-cadrage/perimetre-v1.md)
- [Exigences et critères d'acceptation](docs/00-cadrage/exigences-v1.md)
- [Décisions ouvertes](docs/00-cadrage/decisions-ouvertes.md)
- [ADR-001 — Medusa v2 + MMC Core](docs/01-architecture/ADR-001-medusa-mmc-core.md)
- [Structure cible du monorepo](docs/01-architecture/structure-cible.md)
- [Feuille de route et portes de validation](docs/02-execution/roadmap.md)

## Statut d'implémentation

Ce dépôt commence **sans application, sans backend, sans maquettes et sans tests**. Le seul objectif de l'initialisation documentaire est de sécuriser les décisions avant que Codex n'installe des dépendances ou écrive du code.

Les décisions techniques non validées sont explicitement signalées comme propositions dans les documents ; elles ne sont pas des engagements de livraison.

## Références techniques

- [Medusa — Commerce Modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules)
- [Medusa — Plugins](https://docs.medusajs.com/learn/fundamentals/plugins)
- [Medusa — Workflows](https://docs.medusajs.com/learn/fundamentals/workflows)

---
Documentation initiale — 12 octobre 2026.
