# B1 — Identité et autorisation

**Statut : socle interne implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- MMC ne dépend d'aucun fournisseur d'identité ou microservice externe.
- L'authentification interne utilise un hash scrypt fort, des sessions opaques stockées uniquement sous forme de hash et un cookie `HttpOnly`.
- L'autorité métier est toujours résolue dans PostgreSQL depuis le compte de la session ; aucun token navigateur ne contient les permissions.
- Un compte MMC possède un statut `ACTIVE`, `SUSPENDED` ou `CLOSED`. Toute identité non liée ou non active est refusée.
- Les rôles sont `CLIENT`, `SUPER_ADMIN`, `ADMIN`, `SUPPORT`, `SALES`, `TECHNICIAN` et `DRIVER`.
- L'autorisation combine rôle, ownership et délégation active ; elle est exécutée côté serveur pour chaque route.
- Les opérations d'identité, de rôle et de suspension sont auditables.
- Cinq échecs consécutifs déclenchent un verrouillage temporaire ; les sessions sont révocables et expirent.
- La création du premier administrateur est une commande locale `identity:bootstrap`, protégée par variables d'environnement et refusée si un `SUPER_ADMIN` existe déjà. Aucun bootstrap HTTP n'existe.
- Pour le premier lancement avec l'authentification interne MMC, `identity:bootstrap:internal` crée un compte `SUPER_ADMIN` avec email vérifié et mot de passe fourni uniquement par l'environnement d'exécution ; la commande est refusée si un `SUPER_ADMIN` existe déjà.

## API livrée

- `POST /v1/auth/register`
- `POST /v1/auth/login`
- `POST /v1/auth/logout`
- `GET /v1/auth/session`
- `GET /v1/me`
- `GET /v1/me/permissions`
- `GET /v1/customers/:accountId/profile`
- `POST /v1/staff/identity-links`
- `POST /v1/staff/accounts/:accountId/suspend`
- `POST /v1/staff/accounts/:accountId/roles`

Les routes staff exigent `ADMIN` ou `SUPER_ADMIN`. Un client ne peut lire que son propre profil ; `SUPPORT`, `SALES`, `ADMIN` et `SUPER_ADMIN` disposent de la permission de lecture staff prévue par B1.

## Données et migration

Les tables `identity_accounts`, `identity_credentials`, `auth_sessions`, `identity_subjects`, `account_roles`, `account_delegations` et `audit_events` sont dans le schéma PostgreSQL `mmc`. Les credentials et tokens de session ne sont jamais stockés en clair ; les rôles révoqués restent historisés.

## Preuves attendues

- Tests internes positifs et négatifs : inscription, mot de passe faible, doublon email, session HttpOnly, logout, révocation et identifiants invalides.
- Test d'intégration PostgreSQL : client A/client B, support, refus de mutation client et suspension administrateur.
- Typecheck, lint, tests unitaires, tests d'intégration, build et image Docker exécutés par le job CI `gate`.

## Limites explicites

B1 fournit désormais la vérification email et la réinitialisation de mot de passe par tokens à usage unique, expirants, hashés en base, délivrés par l'outbox SMTP et avec révocation des sessions lors d'une réinitialisation. Les routes d'authentification sont protégées par un rate limiting distribué PostgreSQL, partagé entre les instances du monolithe, avec clés IP et email hashé. Le MFA personnel reste à livrer dans une tranche séparée sans contourner cette frontière d'autorisation.
