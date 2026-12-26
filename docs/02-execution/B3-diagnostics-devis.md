# B3 — Diagnostics et devis

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- Un diagnostic est append-only et versionné par dossier ; une nouvelle révision ne modifie jamais la précédente.
- Un devis est append-only, versionné par dossier et immuable après émission. Une nouvelle émission marque la version `ISSUED` précédente `SUPERSEDED`.
- La devise est toujours explicitement `USD` ou `CDF`.
- Les montants sont des chaînes d'unités mineures PostgreSQL `numeric(20,0)`, jamais des flottants JavaScript.
- Le total du devis doit être exactement égal à la somme des lignes snapshotées.
- Un devis possède une échéance ; un devis expiré ou non courant ne peut pas être accepté.
- L'acceptation ou le refus est réservé au client propriétaire et met à jour atomiquement le devis, le dossier et l'événement d'état.
- Un dossier ne peut pas passer de `QUOTED` à `APPROVED` sans devis accepté.
- Les devis ne sont pas des paiements : aucune capture, confirmation d'encaissement ou commande n'est simulée.

## API livrée

- `POST /v1/staff/service-cases/:caseId/diagnostics`
- `GET /v1/service-cases/:caseId/diagnostics`
- `POST /v1/staff/service-cases/:caseId/quotes`
- `GET /v1/service-cases/:caseId/quotes`
- `POST /v1/service-cases/:caseId/quotes/:quoteId/accept`
- `POST /v1/service-cases/:caseId/quotes/:quoteId/decline`

Les diagnostics sont préparés par l'administrateur ou le technicien affecté. Les devis peuvent être préparés par l'administrateur, les ventes ou le technicien affecté. Seul le client propriétaire décide de la version courante.

## Invariants testés

- Client B ne lit pas le dossier ou les devis de Client A.
- Les lignes dont la somme ne correspond pas au total sont refusées.
- Une échéance passée est refusée.
- Une ancienne version supersédée ne peut pas être acceptée.
- Une approbation directe sans devis accepté est refusée.
- L'acceptation de la version courante met le dossier à `APPROVED` dans la même transaction.

## Limites explicites

B3 ne fournit pas encore le calcul de taxes, les paiements, les factures, les notifications, les pièces jointes ni les règles juridiques de garantie. Aucun montant n'est présenté comme encaissé ; ces fonctions seront traitées dans les phases dédiées avec leurs preuves propres.
