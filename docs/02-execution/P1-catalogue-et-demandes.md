# P1 — Catalogue de services et demandes client

**Statut : livré côté backend**
**Date : 29 décembre 2026**
**PR :** à fusionner après CI verte sur le head exact

## Objectif

Permettre à un client authentifié de choisir un service simple et de déposer une
demande rattachée à son compte, avant de créer un dossier technique détaillé.
L'équipe peut administrer le catalogue, qualifier la demande, la refuser ou la
transformer en dossier existant de MMC Core.

## Contrat API livré

### Catalogue public

- `GET /v1/public/services` — services actifs uniquement ;
- `GET /v1/public/services/:serviceId` — détail d'un service actif.

### Catalogue équipe

- `GET /v1/staff/service-catalog` — catalogue complet, y compris inactif ;
- `POST /v1/staff/service-catalog` — création réservée à l'administration ;
- `PATCH /v1/staff/service-catalog/:serviceId` — modification auditée ;
- `DELETE /v1/staff/service-catalog/:serviceId` — désactivation logique, jamais suppression historique.

### Demandes client

- `POST /v1/service-requests` — création par un client authentifié ;
- `GET /v1/service-requests` — propres demandes pour un client, toutes les demandes pour le personnel autorisé ;
- `GET /v1/service-requests/:requestId` — ownership côté client, rôle opérationnel côté équipe ;
- `PATCH /v1/service-requests/:requestId` — modification limitée avant qualification ;
- `POST /v1/staff/service-requests/:requestId/qualify` — qualification ou décision hors zone/créneau ;
- `POST /v1/staff/service-requests/:requestId/reject` — refus motivé ;
- `POST /v1/staff/service-requests/:requestId/convert-to-case` — conversion transactionnelle en dossier technique.

## Invariants implémentés

- compte client obligatoire pour créer une demande ;
- service inactif impossible à sélectionner ou à convertir ;
- appareil obligatoire pour les services qui l'exigent ;
- appareil lié au même client et non archivé ;
- lecture d'une demande d'un autre client interdite ;
- qualification et refus réservés au personnel autorisé ;
- conversion vers un seul dossier par demande, protégée par index unique et révision ;
- création de la demande, de la conversion et de l'événement outbox dans une transaction ;
- désactivation du catalogue non destructive ;
- audit des créations, décisions et conversions ;
- catalogue initial synthétique et explicite pour smartphone, informatique, déblocage autorisé et surveillance.

## États de la demande

```text
SUBMITTED → QUALIFYING → NEEDS_INFORMATION
     ↘ OUT_OF_ZONE / NO_SLOT / BLOCKED / DECLINED
QUALIFYING → ACCEPTED (conversion vers dossier)
```

Les états de visite, de zone, de créneau et d'adresse seront ajoutés en P2. Une
demande P1 ne prétend donc pas encore confirmer une intervention à domicile.

## Preuves exécutées

- `pnpm backend:lint` ;
- `pnpm backend:typecheck` ;
- `pnpm backend:build` ;
- `pnpm backend:migrate` sur PostgreSQL local ;
- `pnpm backend:openapi:export` ;
- `pnpm api:types` ;
- `pnpm backend:test:integration` : 39 tests passés, 0 échec ;
- `node scripts/ci/validate-openapi.mjs`.

## Limites reportées à P2

P1 ne gère pas encore les adresses exactes, zones couvertes, créneaux, dispatch,
frais de déplacement ou visites terrain. Ces éléments restent dans le contrat de
P0 et devront être implémentés par leurs modules dédiés, sans déplacer la logique
métier dans le frontend.
