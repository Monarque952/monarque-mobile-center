# B6 — Garanties, réclamations et SAV

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- Une réclamation possède exactement une origine : un dossier de service MMC ou une référence de commande externe.
- Une origine externe est conservée comme référence déclarée, mais n'est pas présentée comme vérifiée tant que l'intégration commerce n'existe pas.
- Toute réclamation démarre à `OPENED` avec `eligibilityStatus=UNASSESSED`.
- Les durées, exclusions, garanties légales et conditions commerciales ne sont pas codées implicitement.
- Les états sont append-only et contrôlés côté serveur : `OPENED`, `TRIAGE`, `EVIDENCE_REQUIRED`, `IN_REVIEW`, `RESOLUTION_OFFERED`, `APPROVED`, `EXECUTING`, `RESOLVED`, `CLOSED`, `CONTESTED`.
- Les résolutions sont versionnées et sans montant financier dans B6 : `REPAIR`, `REPLACEMENT`, `RETURN`, `COMMERCIAL_ADJUSTMENT_REVIEW`, `REFUND_REVIEW`.
- Une résolution ne devient `APPROVED` qu'après décision explicite du client propriétaire ; aucune promesse de remboursement ou de remplacement n'est exécutée automatiquement.
- `RESOLVED` exige une preuve d'exécution et `CLOSED` exige un motif de clôture.
- Chaque transition, attribution, offre et décision produit un audit et un événement outbox transactionnel.

## API livrée

- `POST /v1/warranty-cases`
- `GET /v1/warranty-cases`
- `GET /v1/warranty-cases/:caseId`
- `GET /v1/warranty-cases/:caseId/resolutions`
- `POST /v1/warranty-cases/:caseId/resolutions/:resolutionId/accept`
- `POST /v1/warranty-cases/:caseId/resolutions/:resolutionId/decline`
- routes staff d'attribution, transitions et création de résolutions sous `/v1/staff/warranty-cases`

## Preuves attendues

- Impossible de créer une réclamation sans origine ou avec deux origines.
- Client B ne lit pas la réclamation de Client A.
- Les preuves manquantes bloquent la revue et la résolution.
- Une transition directe vers un succès non préparé est refusée.
- Une résolution ancienne ou déjà décidée ne peut pas être acceptée à nouveau.
- Les événements outbox et notifications suivent les mutations métier.

## Limites explicites

B6 ne détermine pas l'éligibilité juridique, ne calcule pas de délai de garantie, ne déclenche pas de remboursement, ne remplace pas un appareil et ne valide pas une commande Medusa externe. Les politiques métier et preuves légales doivent être décidées avant activation réelle ; les documents privés et pièces justificatives seront reliés au stockage B4 avec une ACL dédiée.
