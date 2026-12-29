# Frontend F2 — service à domicile

## Objectif

Brancher le détail d’une demande `HOME` sur les capacités backend existantes : fournir un lieu confirmé, lire la couverture calculée par le serveur et demander une plage de rendez-vous. Le frontend ne calcule ni la couverture, ni les droits, ni les transitions.

## Décisions d’implémentation

- La géolocalisation est ponctuelle, déclenchée par le bouton de l’utilisateur, avec `enableHighAccuracy: true`, `timeout: 10 s` et `maximumAge: 0`. Aucun `watchPosition` et aucun suivi en arrière-plan.
- Les coordonnées ne partent pas au serveur au moment de la permission. Elles restent en mémoire jusqu’à l’action explicite « Confirmer la position GPS ».
- Une précision supérieure à 100 m est refusée côté interface pour éviter de présenter une position trompeuse. Le serveur reste l’autorité finale et peut répondre `NEEDS_CONFIRMATION` ou `OUT_OF_ZONE`.
- Si le GPS est refusé, indisponible, non supporté ou expire, l’utilisateur peut saisir une adresse, un repère et un point manuel WGS84. La source est alors `MANUAL`.
- La couverture affichée est exclusivement celle renvoyée par l’API : `COVERED`, `NEEDS_CONFIRMATION` ou `OUT_OF_ZONE`.
- La demande de créneau est désactivée tant qu’un lieu n’est pas enregistré et qu’il est `OUT_OF_ZONE`. Le créneau reste `REQUESTED` jusqu’à décision de l’équipe.
- Le consentement est versionné avec `location-v1`, et `locationConfirmed: true` est envoyé uniquement lors de la soumission.

## États couverts

Chargement, absence de lieu, succès GPS, permission refusée, GPS indisponible, timeout, navigateur non compatible, précision insuffisante, saisie manuelle, couverture couverte/à confirmer/hors zone, erreur API, demande de créneau en attente et rendez-vous confirmé.

## Contrat utilisé

- `GET/POST/DELETE /v1/service-requests/{requestId}/location`
- `GET /v1/appointments`
- `POST /v1/service-requests/{requestId}/appointments`

Le serveur conserve l’adresse exacte et la position ; l’interface ne les expose pas à d’autres clients. Les permissions d’accès restent côté API.

## Vérification et limites

Les vérifications statiques, TypeScript, lint et build doivent passer avant fusion. Une preuve navigateur connectée doit encore être produite sur une demande `HOME` réelle de compte client : permission GPS, refus/timeout, position manuelle, trois statuts de couverture et demande de créneau. La confirmation/report/annulation côté équipe relève de la phase dispatch suivante.
