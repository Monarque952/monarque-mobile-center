# MonarQue Mobile Center (MMC)

Plateforme unifiée de vente d'appareils électroniques et de services techniques, conçue pour Kolwezi et Lubumbashi (RDC).

> **État du projet : phase 0 — conception documentaire approfondie.** Aucun code applicatif n'est encore livré. Les PoC techniques sont spécifiés mais non implémentés.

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

### Cadrage fonctionnel

- [Périmètre V1](docs/00-cadrage/perimetre-v1.md)
- [Exigences et critères d'acceptation](docs/00-cadrage/exigences-v1.md)
- [Décisions validées / blocages réels](docs/00-cadrage/decisions-ouvertes.md)
- [Parcours et états métier](docs/00-cadrage/parcours-et-etats-metier-v1.md)
- [Matrice d'autorisations](docs/00-cadrage/matrice-permissions-v1.md)
- [Messagerie client–MMC](docs/00-cadrage/messagerie-v1.md)
- [Inventaire des interfaces V1](docs/00-cadrage/inventaire-interfaces-v1.md)

### Architecture

- [ADR-001 — Medusa v2 + MMC Core](docs/01-architecture/ADR-001-medusa-mmc-core.md)
- [ADR-002 — API privée, identité et sécurité](docs/01-architecture/ADR-002-bff-securite-et-identite.md)
- [ADR-003 — Disponibilité et absence de stock](docs/01-architecture/ADR-003-disponibilite-commandes.md)
- [ADR-004 — USD/CDF et paiements](docs/01-architecture/ADR-004-prix-paiement-et-monnaies.md)
- [Modèle conceptuel des données](docs/01-architecture/modele-de-donnees-mmc-core-v1.md)
- [Structure cible du monorepo](docs/01-architecture/structure-cible.md)

### Exécution

- [Roadmap / gates de livraison](docs/02-execution/roadmap.md)
- [PoC du socle technique](docs/02-execution/poc-socle-technique-v1.md)
- [Stratégie de tests et de sécurité](docs/02-execution/strategie-tests-et-securite-v1.md)
- [Instructions pour Codex](AGENTS.md)

## Statut d'implémentation

Ce dépôt commence **sans application, sans backend, sans maquettes et sans tests**. La conception documentaire détaillée définit désormais les règles métiers et les PoC. Aucun test ni code applicatif n'a été exécuté ; les décisions externes relatives aux paiements, à la conformité et à l'exploitation demeurent ouvertes.

Les décisions techniques non validées sont explicitement signalées comme propositions dans les documents ; elles ne sont pas des engagements de livraison.

## Références techniques

- [Medusa — Commerce Modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules)
- [Medusa — Plugins](https://docs.medusajs.com/learn/fundamentals/plugins)
- [Medusa — Workflows](https://docs.medusajs.com/learn/fundamentals/workflows)

---
Documentation initiale — 12 octobre 2026.
