# ADR-005 — Socle backend Full API et monolithe modulaire

**Statut : décision technique arrêtée pour l'implémentation.**
**Date : 26 décembre 2026.**
**Portée : MMC Core services-first ; aucun frontend n'est requis pour cette phase.**

## 1. Décision directrice

Le backend sera construit avant toute interface utilisateur. Il devra fonctionner, être testable et être exploitable uniquement par HTTP, contrats OpenAPI et outils de test. Le frontend web, la PWA, iOS et Android ne commenceront qu'après la stabilisation du socle API et la réussite de la porte de sortie backend.

Le premier produit technique est donc **MMC Core Full API**, et non une maquette ou une application frontend.

## 2. Choix technologiques

| Domaine | Choix arrêté | Règle |
|---|---|---|
| Runtime | Node.js 26 LTS, version exacte verrouillée | Aucune version flottante en CI ou production |
| Langage | TypeScript strict | Pas de `any` non justifié dans le métier |
| Framework | NestJS 12.x | Modules Nest uniquement comme composition ; logique métier indépendante |
| HTTP | Nest `NodeAdapter` | Tests utilisant le même adapter que la production |
| API | REST JSON `/v1` + OpenAPI | Aucun client public ne parle directement à Medusa |
| Base | PostgreSQL 18 | Source d'autorité transactionnelle du MMC Core |
| Accès SQL | Drizzle ORM + SQL explicite | Migrations générées, relues, versionnées et exécutées ; jamais `push` en environnement partagé |
| Identité | Module interne MMC avec sessions serveur HttpOnly | Aucun microservice externe ; MMC conserve credentials, sessions, rôles et autorisations |
| Tests | Node test runner via `tsx`, Nest Testing, tests HTTP, PostgreSQL réel | Chemins heureux et chemins négatifs obligatoires |
| Fichiers | S3 privé ; MinIO local | Quarantaine, scan et URL courte après ACL |
| Asynchrone | Outbox PostgreSQL + worker interne | Broker externe uniquement après preuve de besoin |
| Observabilité | Logs JSON, correlation ID, OpenTelemetry | Aucun secret, OTP, média ou texte privé dans les logs |
| Déploiement | Image Docker + PostgreSQL séparé | Migrations comme étape contrôlée ; API stateless |

## 3. Architecture du monolithe

Le déploiement initial contient une API et un worker issus du même code propriétaire. Le code est organisé par domaine et par ports/adaptateurs :

```text
services/mmc-core/
├── src/
│   ├── platform/                 # HTTP, configuration, DB, logs, storage, outbox
│   └── modules/
│       ├── identity/             # identité externe et comptes MMC
│       ├── authorization/        # RBAC, ownership, délégations
│       ├── customers/            # profil et consentements
│       ├── service-cases/        # réparations, maintenance, déverrouillage
│       ├── devices/              # appareils confiés et preuves
│       ├── diagnostics/          # diagnostics versionnés
│       ├── quotes/               # devis et approbations
│       ├── warranties/           # garanties, réclamations, SAV
│       ├── messaging/            # conversation unique client–MMC
│       ├── attachments/          # médias privés et analyse
│       ├── notifications/        # centre interne et canaux autorisés
│       └── audit/                # événements append-only
├── migrations/                  # SQL généré et contrôlé
├── test/                        # intégration et E2E API
└── openapi/                     # contrat publié et vérifié
```

Chaque module possède `domain`, `application`, `infrastructure` et `http`. Les modules ne lisent pas les repositories internes d'un autre module. Les échanges intermodules utilisent des ports, des commandes et des événements versionnés.

## 4. Frontières de données

- PostgreSQL est la source d'autorité des données MMC Core.
- Les schémas PostgreSQL sont séparés par domaine lorsque cela apporte une protection utile.
- Les tables d'un domaine ne sont pas utilisées directement par un autre domaine.
- Les relations interdomaines utilisent des identifiants stables et des contrats applicatifs ; les foreign keys interdomaines sont évitées pour préserver l'extraction future.
- Les commandes sensibles utilisent transactions, contraintes uniques, idempotency keys et contrôle de concurrence.
- L'outbox est écrite dans la même transaction que la mutation métier.
- Redis, un broker ou un cache ne deviennent jamais source d'autorité.

## 5. API publique

- Préfixe `/v1` et versionnement explicite.
- JSON cohérent et erreurs de type Problem Details.
- Pagination par curseur pour les historiques et conversations.
- `Idempotency-Key` sur créations et opérations monétaires ou rejouables.
- `X-Correlation-Id` accepté ou généré côté serveur.
- Authentification vérifiée avant l'autorisation ; autorisation revérifiée pour chaque ressource et chaque action.
- Aucun `customer_id` cible fourni par un client pour les ressources personnelles ; le propriétaire est résolu depuis le contexte authentifié.
- OpenAPI généré, exporté en artefact et contrôlé par CI.
- Documentation interactive désactivée en production par défaut.

## 6. Identité et autorisation

MMC gère directement l'inscription, le hash des mots de passe, les sessions opaques, leur expiration et leur révocation. Le navigateur reçoit uniquement un cookie `HttpOnly`, `Secure` en production et `SameSite=Lax`. Le garde serveur résout ensuite le compte, son statut et ses rôles depuis PostgreSQL.

L'autorisation ne repose jamais sur le token seul :

1. authentifier l'acteur ;
2. charger son statut et ses rôles MMC ;
3. vérifier la propriété de la ressource ou la délégation ;
4. vérifier l'action précise ;
5. journaliser les décisions sensibles ;
6. refuser par défaut en cas d'incertitude.

## 7. Asynchronisme et évolutivité

Les effets externes ne sont pas exécutés au milieu d'une transaction métier. La transaction écrit l'état métier et une ligne outbox. Un worker lit l'outbox avec verrouillage, exécute l'effet, enregistre le résultat et retente de façon idempotente.

Cette approche permet de rester monolithique tout en préparant une extraction future : les événements et ports deviennent les frontières d'un futur service. Aucun microservice ne sera extrait par anticipation.

## 8. Critères obligatoires de conception

- aucun stock MMC ni modèle fournisseur ;
- aucun accès public à Medusa ;
- aucune logique d'autorisation dans une UI ;
- aucune donnée réelle dans les tests ;
- aucune migration destructive sans procédure de sauvegarde et restauration ;
- aucune fonctionnalité marquée terminée sans test exécuté et preuve consultable ;
- aucun frontend avant la porte de sortie backend.

## 9. Sources techniques

- Node.js Releases : https://nodejs.org/en/about/previous-releases
- NestJS HTTP adapters : https://docs.nestjs.com/techniques/performance
- NestJS OpenAPI : https://docs.nestjs.com/recipes/swagger
- PostgreSQL versioning : https://www.postgresql.org/support/versioning/
- Drizzle migrations : https://orm.drizzle.team/docs/migrations
- Drizzle transactions : https://orm.drizzle.team/docs/transactions
- OpenTelemetry JavaScript : https://opentelemetry.io/docs/languages/js/
