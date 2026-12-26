# B1 — Identité et autorisation

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- MMC vérifie les Bearer tokens OIDC avec issuer, audience, expiration et signature via JWKS distant.
- Le token ne contient jamais l'autorité métier : le mapping unique `(issuer, subject)` est résolu dans PostgreSQL.
- Un compte MMC possède un statut `ACTIVE`, `SUSPENDED` ou `CLOSED`. Toute identité non liée ou non active est refusée.
- Les rôles sont `CLIENT`, `SUPER_ADMIN`, `ADMIN`, `SUPPORT`, `SALES`, `TECHNICIAN` et `DRIVER`.
- L'autorisation combine rôle, ownership et délégation active ; elle est exécutée côté serveur pour chaque route.
- Les opérations d'identité, de rôle et de suspension sont auditables.
- La création du premier administrateur est une commande locale `identity:bootstrap`, protégée par variables d'environnement et refusée si un `SUPER_ADMIN` existe déjà. Aucun bootstrap HTTP n'existe.

## API livrée

- `GET /v1/me`
- `GET /v1/me/permissions`
- `GET /v1/customers/:accountId/profile`
- `POST /v1/staff/identity-links`
- `POST /v1/staff/accounts/:accountId/suspend`
- `POST /v1/staff/accounts/:accountId/roles`

Les routes staff exigent `ADMIN` ou `SUPER_ADMIN`. Un client ne peut lire que son propre profil ; `SUPPORT`, `SALES`, `ADMIN` et `SUPER_ADMIN` disposent de la permission de lecture staff prévue par B1.

## Données et migration

Les tables `identity_accounts`, `identity_subjects`, `account_roles`, `account_delegations` et `audit_events` sont dans le schéma PostgreSQL `mmc`. La contrainte primaire `(issuer, subject)` empêche les doublons d'identité ; les rôles révoqués restent historisés.

## Preuves attendues

- Tests OIDC positifs et négatifs : signature, expiration, issuer et audience.
- Test d'intégration PostgreSQL : client A/client B, support, refus de mutation client et suspension administrateur.
- Typecheck, lint, tests unitaires, tests d'intégration, build et image Docker exécutés par le job CI `gate`.

## Limites explicites

B1 ne prétend pas encore fournir les dossiers d'intervention, les documents/médias privés, la messagerie, le rate limiting ni une session applicative persistante. Ces contrôles seront ajoutés dans les phases B2 à B7 sans contourner cette frontière d'autorisation.
