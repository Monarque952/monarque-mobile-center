# ADR-006 — Canaux de notification MMC

**Statut : décision arrêtée pour l'implémentation backend.**

## Décision

MMC utilise les canaux suivants :

- **Email** : serveur SMTP propriétaire de MMC, via un adaptateur backend dédié ;
- **WhatsApp Business** : API Business déjà détenues par MMC, via un adaptateur HTTPS dédié ;
- **IN_APP** : centre de notifications MMC déjà livré en B5 ;
- **SMS** : aucun canal SMS dans le produit.

Les applications clientes ne parlent jamais directement au SMTP ou à l'API Business. Les demandes passent par l'outbox transactionnelle MMC, avec retries, idempotence et dead-letter. Les webhooks entrants WhatsApp devront vérifier leur preuve d'authenticité, leur identifiant d'événement et leur état de traitement avant toute mutation métier.

## Configuration et sécurité

- Les secrets SMTP et Business API restent dans la gestion de secrets de l'environnement ; aucun secret, token ou numéro réel dans Git.
- Les noms d'expéditeur, hôtes, ports, identifiants de téléphone, URLs webhook et paramètres de retry sont injectés par variables d'environnement validées.
- Les contenus sensibles sont minimisés dans l'outbox et les logs ; les pièces jointes restent derrière les ACL médias privées.
- Un échec de notification ne modifie jamais la transaction métier source.

## Critères de validation avant activation externe

- Test SMTP réel sur environnement contrôlé, avec TLS et expéditeur validé ;
- test WhatsApp Business réel sur environnement contrôlé, avec webhook authentifié et événement dupliqué ;
- vérification des retries, du dead-letter et de la reprise ;
- validation des modèles/contenus WhatsApp et des règles de consentement applicables ;
- preuve qu'aucun SMS n'est généré ni requis par le backend.

## Conséquence

B5 reste le socle de livraison et de reprise. B7 ajoutera les adaptateurs SMTP/WhatsApp Business réels, la supervision, la rotation des secrets et les procédures d'incident ; aucune fausse livraison externe ne sera simulée comme réussie.
