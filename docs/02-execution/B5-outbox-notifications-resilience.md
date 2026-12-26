# B5 — Notifications, outbox et résilience

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- Les effets de notification partent d'une outbox PostgreSQL transactionnelle ; un événement métier et sa ligne outbox sont écrits dans la même transaction.
- Les événements sont versionnés par `(aggregateType, aggregateId, aggregateVersion)` avec contrainte unique.
- Le worker réclame les événements par lots avec `FOR UPDATE SKIP LOCKED`, ce qui permet plusieurs workers sans double prise concurrente.
- Un événement passe par `PENDING`, `PROCESSING`, `DELIVERED` ou `DEAD`.
- Les échecs sont rejoués avec backoff exponentiel, puis placés en dead-letter après `OUTBOX_MAX_ATTEMPTS`.
- Le dispatch in-app est idempotent par `(sourceEventId, accountId, channel)` ; un retry ne crée pas deux notifications.
- Les canaux externes décidés pour la suite sont le serveur SMTP propriétaire MMC et les API WhatsApp Business déjà détenues par MMC. Aucun SMS ne sera utilisé.
- Les notifications exposées au client sont strictement liées à son compte et peuvent être marquées lues.
- Le worker peut tourner dans le processus API avec `OUTBOX_WORKER_ENABLED=true` ou être exécuté ponctuellement par `pnpm outbox:process`.
- Les événements B2, B3 et B4 sont déjà branchés : création/transitions de dossiers, émission/décision de devis et réponses du personnel dans les conversations.

## API livrée

- `GET /v1/notifications`
- `POST /v1/notifications/:notificationId/read`
- `GET /v1/staff/outbox/status` pour les rôles `ADMIN` et `SUPER_ADMIN`

## Preuves attendues

- Une notification in-app est créée une seule fois après consommation de l'événement.
- Un retry de worker ne duplique pas la notification.
- Un échec reste rejouable puis devient `DEAD` après la limite.
- Un client ne peut pas lire ou marquer la notification d'un autre client.
- Une création de dossier crée son outbox event dans la transaction métier.
- Migration PostgreSQL, tests d'intégration, typecheck, lint, build et image Docker en CI.

## Limites explicites

B5 fournit le canal `IN_APP` et les ports de résilience. Les adaptateurs SMTP propriétaire et WhatsApp Business, leur validation réelle, les webhooks entrants et les modèles de contenu seront intégrés en B7 ; aucun SMS n'est prévu. Le dead-letter replay administrable, les métriques OpenTelemetry et les procédures de restauration complète seront également durcis en B7. Aucun événement ne contient de secret, de texte de message ou de contenu média privé.
