# B2 — Appareils et dossiers techniques

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- Un appareil est une ressource confiée liée à un client ; il ne contient aucune quantité, disponibilité, réservation, entrepôt ou mouvement de stock.
- Un dossier est de type `REPAIR`, `MAINTENANCE` ou `UNLOCK` et démarre à `REQUESTED`.
- Les transitions sont définies côté serveur, vérifient l'état source, le rôle, l'ownership ou l'affectation, puis sont enregistrées dans `service_state_events`.
- Le changement d'état et son événement append-only sont écrits dans la même transaction PostgreSQL, avec contrôle optimiste de concurrence.
- `RECEIVED` exige une preuve de dépôt ; `RETURNED` exige une preuve de restitution.
- Un dossier de déverrouillage reste bloqué tant qu'une preuve de propriété n'a pas été vérifiée par un rôle habilité.
- Un technicien ne lit et ne traite que les dossiers qui lui sont affectés. Support et ventes peuvent lire les dossiers selon la politique B2 ; les clients ne voient que leurs propres ressources.
- Les données saisies sont synthétiques dans les tests. La protection de production des identifiants sensibles devra être complétée par le durcissement opérationnel et la politique de rétention avant données réelles.

## Machine à états livrée

```text
REQUESTED → AWAITING_RECEPTION → RECEIVED → DIAGNOSIS → QUOTED
QUOTED → APPROVED / DECLINED
APPROVED → IN_PROGRESS → QUALITY_CHECK → READY_FOR_RETURN → RETURNED → CLOSED
IN_PROGRESS → PAUSED / BLOCKED → IN_PROGRESS
QUALITY_CHECK → REWORK → QUALITY_CHECK
DECLINED → CLOSED
```

Toute transition non prévue est refusée. Les opérations de dépôt et restitution sans preuve sont refusées. Une transition concurrente est refusée si l'état source a changé entre la lecture et l'écriture.

## API livrée

- `POST /v1/devices`
- `GET /v1/devices`
- `GET /v1/devices/:deviceId`
- `POST /v1/service-cases`
- `GET /v1/service-cases`
- `GET /v1/service-cases/:caseId`
- `POST /v1/service-cases/:caseId/transitions`
- `POST /v1/staff/service-cases/:caseId/assign`
- `POST /v1/staff/service-cases/:caseId/ownership-proof/verify`

La réponse d'un dossier expose également `allowedNextStates` (machine à états détenue par l'API) et `timeline` (événements append-only ordonnés). Les contrôles de rôle, de preuve et de concurrence restent appliqués au moment de l'opération de transition ; ces champs ne constituent pas une autorisation côté client.

## Preuves attendues

- Migration PostgreSQL B2 exécutée par la CI.
- Tests d'intégration : client A/client B, technicien affecté/non affecté, transitions interdites, preuves obligatoires et déverrouillage sans preuve de propriété.
- Typecheck, lint, tests unitaires, tests d'intégration, build et image Docker.

## Limites explicites

B2 ne fournit pas encore le diagnostic détaillé, les devis, l'approbation financière, les médias privés, la messagerie, les notifications, les garanties ou la restitution opérationnelle réelle. Ces fonctions appartiennent aux phases suivantes et ne sont pas simulées ici.
