# MonarQue Mobile Center (MMC)

Plateforme de services techniques et, à terme, de vente d'appareils électroniques, conçue pour Lubumbashi et Kolwezi (RDC).

> **Orientation actuelle : Mobile Center Services.** Le lancement commercial initial se concentre sur les services techniques à Lubumbashi. La vente d'appareils est conservée comme phase future et n'est pas activée dans le premier lancement.

> **État du projet : B0 à B9 livrés, frontend intégré, CI verte sur `main`.** Le premier lancement suivra un cycle de production contrôlée ; une préproduction séparée sera introduite après l'ouverture publique pour sécuriser les mises à jour.

## Orientation stratégique actuelle

Mobile Center commencera par les services suivants :

- diagnostic et réparation de smartphones ;
- restauration logicielle et déverrouillage légalement autorisé ;
- maintenance et réparation d'ordinateurs ;
- prise en charge de Windows, macOS et Linux ;
- installation et maintenance de systèmes de surveillance ;
- demandes d'intervention et de devis ;
- suivi des réparations ;
- messagerie client–équipe ;
- garanties, réclamations et service après-vente ;
- gestion interne des techniciens et des dossiers.

La vente, le catalogue, les commandes, les paiements liés aux produits, le retrait et la livraison restent dans la vision globale, mais sont reportés à une phase ultérieure. Voir [l'orientation stratégique](docs/00-cadrage/orientation-strategique-services.md).

## Principes non négociables

1. **Aucun stock géré par MMC** : pas de quantités disponibles, d'entrepôts, de mouvements ou de réservations de stock.
2. **Messagerie privée client ↔ équipe MMC uniquement** : une conversation générale par client, aucun dialogue ni accès transversal entre clients.
3. **MMC Core propriétaire séparé** : dossiers de réparation, diagnostics, devis, déverrouillage, maintenance, reprises, garanties, SAV et messagerie.
4. **Medusa v2 pour les fonctions e-commerce futures** : son code source ne doit jamais être modifié.
5. **Un même backend métier pour les plateformes V1** : site web responsive, PWA, application iOS native et application Android native.
6. **Aucun portail ni fichier fournisseur en V1** ; les disponibilités auprès des partenaires sont traitées opérationnellement par MMC.

## Périmètre V1 réordonné

- **Priorité de lancement** : services techniques, réparations, diagnostics, devis, suivi des interventions, messagerie, garanties et SAV.
- **Vente reportée** : smartphones, tablettes, ordinateurs, accessoires, pièces détachées, catalogue, commandes et paiements de produits.
- **Relation client** : comptes avec email et téléphone, messages texte/images/documents/vocaux, notifications push.
- **Exploitation** : administration, support, techniciens et, plus tard, livreurs.
- **Zone prioritaire de lancement** : Lubumbashi ; Kolwezi reste prévue dans la trajectoire du projet.

## Documentation du projet

### Cadrage fonctionnel

- [Périmètre V1](docs/00-cadrage/perimetre-v1.md)
- [Orientation stratégique — services](docs/00-cadrage/orientation-strategique-services.md)
- [Décisions P0 — services à domicile](docs/00-cadrage/P0-decisions-services-domicile.md)
- [P1 — Catalogue et demandes](docs/02-execution/P1-catalogue-et-demandes.md)
- [P2 — Lieux, créneaux, dispatch et visites](docs/02-execution/P2-lieux-creneaux-dispatch-visites.md)
- [P3 — Dossiers, devis et notifications](docs/02-execution/P3-dossiers-devis-notifications.md)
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
- [ADR-005 — Socle backend Full API](docs/01-architecture/ADR-005-socle-backend-full-api.md)
- [ADR-006 — Canaux de notification MMC](docs/01-architecture/ADR-006-canaux-notification.md)
- [Modèle conceptuel des données](docs/01-architecture/modele-de-donnees-mmc-core-v1.md)
- [Structure cible du monorepo](docs/01-architecture/structure-cible.md)

### Exécution

- [Roadmap / gates de livraison](docs/02-execution/roadmap.md)
- [PoC du socle technique](docs/02-execution/poc-socle-technique-v1.md)
- [Stratégie de tests et de sécurité](docs/02-execution/strategie-tests-et-securite-v1.md)
- [Gouvernance GitHub et CI](docs/02-execution/gouvernance-github-et-ci.md)
- [B1 — Identité et autorisation](docs/02-execution/B1-identite-autorisation.md)
- [B2 — Appareils et dossiers techniques](docs/02-execution/B2-appareils-dossiers.md)
- [B3 — Diagnostics et devis](docs/02-execution/B3-diagnostics-devis.md)
- [B4 — Messagerie et médias privés](docs/02-execution/B4-messagerie-medias-prives.md)
- [B5 — Notifications, outbox et résilience](docs/02-execution/B5-outbox-notifications-resilience.md)
- [B6 — Garanties, réclamations et SAV](docs/02-execution/B6-garanties-sav.md)
- [B7 — Canaux externes et durcissement de l'outbox](docs/02-execution/B7-canaux-externes-durcissement.md)
- [B8 — Porte de sortie backend](docs/02-execution/B8-porte-sortie-backend.md)
- [Matrice des capacités API V1](docs/02-execution/API-capability-matrix-v1.md)
- [Handoff API vers les clients V1](docs/02-execution/frontend-api-handoff-v1.md)
- [Plan de complétion frontend V1 services](docs/02-execution/plan-completion-frontend-v1.md)
- [F0 — registre et matrice de couverture frontend](docs/02-execution/frontend-f0-matrix-v1.md)
- [F1 — système visuel et états UI communs](docs/02-execution/frontend-f1-design-system-v1.md)
- [Plan d'implémentation backend V1](docs/02-execution/plan-implementation-backend-v1.md)
- [Plan d'évolution V2 — services techniques à domicile](docs/02-execution/plan-evolution-services-domicile-v2.md)
- [P6 — Acquisition, SAV et fidélisation](docs/02-execution/P6-acquisition-sav-fidelisation.md)
- [P7 — Qualification production](docs/03-operations/P7-qualification-production.md)
- [Runbook opérationnel de production](deploy/mmc/OPERATIONS.md)
- [Instructions pour Codex](AGENTS.md)

## Statut d'implémentation

Le backend MMC Core est initialisé sous `services/mmc-core`, avec migrations PostgreSQL, health checks, CI et tests. B1 établit la frontière d'identité et d'autorisation ; B2 ajoute les appareils et dossiers techniques ; B3 ajoute les diagnostics et devis versionnés ; B4 ajoute la messagerie et les médias privés ; B5 ajoute l'outbox, les notifications et les retries ; B6 ajoute le cycle SAV sans inventer de politique juridique ; B7 ajoute les canaux externes et le durcissement opérationnel ; B8 formalise les contrats, l'observabilité et la preuve de restauration. Le frontend MMC est intégré sur le contrat API ; la priorité courante est la qualification live et la préparation du premier lancement direct en production.

Les décisions techniques non validées sont explicitement signalées comme propositions dans les documents ; elles ne sont pas des engagements de livraison.

## Références techniques

- [Medusa — Commerce Modules](https://docs.medusajs.com/learn/fundamentals/modules/commerce-modules)
- [Medusa — Plugins](https://docs.medusajs.com/learn/fundamentals/plugins)
- [Medusa — Workflows](https://docs.medusajs.com/learn/fundamentals/workflows)

## Vérification locale full-stack

Le parcours navigateur réel utilise PostgreSQL local, MMC Core sur le port `3001` et MMC Web sur le port `3000`. Les mocks frontend doivent être désactivés pour cette vérification.

```powershell
docker compose -f infra/local/docker-compose.yml up -d postgres
$env:DATABASE_URL = 'postgresql://mmc:mmc@localhost:5432/mmc'
$env:CORS_ORIGIN = 'http://localhost:3000'
$env:PORT = '3001'
pnpm backend:migrate
pnpm --filter @mmc/mmc-core start:dev
```

Dans un second terminal :

```powershell
$env:NEXT_PUBLIC_API_BASE_URL = 'http://localhost:3001'
$env:NEXT_PUBLIC_USE_MOCKS = 'false'
pnpm --filter @mmc/mmc-web dev
```

Cette configuration permet de distinguer correctement une session absente (`401`) d'une indisponibilité API (`5xx`) dans le navigateur. Les tests automatisés restent exécutables sans données réelles ni prestataire externe.

Après avoir démarré PostgreSQL, l'API et le frontend, le smoke test full-stack authentifié rejoue les opérations principales avec un compte synthétique `example.invalid`, puis le clôture :

```powershell
pnpm local:full-stack-smoke
```

Il vérifie également les routes frontend publiques et protégées, sans envoyer d'email réel, de SMS ou de message WhatsApp.

---

Documentation initiale — 12 octobre 2026.
Orientation services validée — 18 décembre 2026.
