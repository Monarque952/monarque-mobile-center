# F6 frontend — garantie, SAV, restitution et fidélisation

## Objectif

Fermer le parcours après intervention sans fabriquer de décision côté interface :
la disponibilité d'un SAV, les transitions, les preuves et les résolutions restent
autorisées par l'API MMC.

## Périmètre livré

- restitution visible dans le dossier avec action de feedback après `RETURNED` ou `CLOSED` ;
- consultation des SAV et de leurs résolutions versionnées ;
- acceptation/refus client de la dernière résolution, avec rechargement après conflit `409` ;
- console équipe branchée sur les transitions serveur et la création d'une résolution ;
- création et suivi des demandes de rappel avec statut de traitement ;
- avis post-service soumis une seule fois par le serveur ;
- aucune preuve fictive présentée comme un téléversement réel en mode API.

## Règles de sécurité et de produit

Le frontend ne déduit jamais l'éligibilité d'un SAV. Il affiche le résultat serveur
et renvoie l'identifiant du dossier choisi. Les résolutions historiques restent
visibles mais seule la résolution `OFFERED` la plus récente est actionnable.
Une décision en concurrence affiche le `409` et demande un rechargement explicite.
Les paiements, remboursements et garanties commerciales ne sont pas simulés.

## Vérification

Le gate `pnpm frontend:f6:check` vérifie les adaptateurs API, les contrôles client
et équipe, le suivi des rappels, le contexte de restitution et l'absence de champ
de preuve fictif en production. Les tests backend d'intégration couvrent les ACL,
les transitions SAV, les résolutions, le feedback unique et le cycle de rappel.

## Limites

La preuve métier `evidenceRef` est une référence validée par les transitions du
serveur. Le stockage de médias reste celui de la messagerie sécurisée et ne doit
pas être présenté comme une pièce SAV associée tant qu'une relation d'attachement
SAV dédiée n'est pas exposée par l'API.
