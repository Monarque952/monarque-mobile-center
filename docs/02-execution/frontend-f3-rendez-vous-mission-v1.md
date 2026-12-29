# Frontend F3 — rendez-vous et suivi de mission

## Objectif

Rendre la demande à domicile exploitable par le client et l’équipe : proposer
les fenêtres publiées par la disponibilité serveur, demander un rendez-vous,
confirmer ou proposer une alternative, replanifier ou annuler avec motif, puis
exposer au client l’avancement sécurisé de la mission.

## Livré

- `GET /v1/service-requests/{requestId}/appointment-windows` renvoie uniquement
  des fenêtres anonymisées issues des disponibilités actives ; aucun identifiant
  de technicien ni lieu exact n’est exposé.
- Le client choisit une fenêtre disponible ou saisit une plage souhaitée ; une
  plage n’est jamais présentée comme confirmée avant la décision serveur.
- La console `/admin/operations` propose confirmer, replanifier et annuler.
  Replanification et annulation exigent un motif dans l’interface et sont
  rechargées depuis le read model après mutation.
- Le client reçoit `GET /v1/service-requests/{requestId}/progress` avec le
  rendez-vous et un état de mission assaini : `ASSIGNED`, `EN_ROUTE`, `ARRIVED`,
  `IN_PROGRESS`, `COMPLETED` ou `CANCELLED`.
- Le compte rendu de clôture est visible au client lorsqu’il existe. Les
  coordonnées GPS ne font pas partie de cette réponse.

## Règles de sécurité et d’état

- L’API vérifie la propriété de la demande côté client et le rôle équipe côté
  personnel ; le navigateur ne recalcule aucun droit ni transition.
- Une demande à domicile ne reçoit des fenêtres que si son lieu est `COVERED`.
- Une confirmation serveur reste nécessaire pour passer à `SCHEDULED`.
- Les actions concurrentes ou refusées par le serveur sont affichées comme une
  erreur et déclenchent un rechargement, sans état optimiste persistant.

## Vérifications attendues

Tests positifs : fenêtre disponible, demande, confirmation, replanification,
annulation, affectation et progression de mission. Tests négatifs : accès à la
demande d’un autre client, absence de lieu couvert, fenêtre passée, créneau
chevauché, motif vide, rôle client sur action équipe et fuite de coordonnées.

Une preuve navigateur connectée sur une demande `HOME` doit encore être
produite après déploiement de cette branche. Le déploiement production reste
séparé de la livraison de code.
