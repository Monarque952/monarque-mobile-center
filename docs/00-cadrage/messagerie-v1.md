# Messagerie privée MMC — spécification V1

**Statut : spécification de sécurité et de parcours retenue.**

## Règle absolue

**Un client parle exclusivement à MMC. Aucune conversation client-client n'existe dans les données, interfaces, API, permissions ou événements.**

## Expérience client

- Une entrée `Messages` dans la navigation, conduisant toujours à **sa conversation unique**.
- Avant premier message, la conversation est créée de façon idempotente (contrainte d'unicité `client_account_id`).
- À l'ouverture, historique paginé dans l'ordre chronologique, statut d'envoi/livraison et zone de saisie.
- Texte, photos (JPEG/PNG/WebP autorisés selon analyse du contenu), documents PDF, notes vocales (formats validés). Liste finale des formats et tailles à vérifier techniquement.
- Les pièces jointes sont initialement `QUARANTINED` puis `SAFE` après contrôles ; aucun document suspect n'est téléchargeable.
- Liens contextuels à un devis, une commande, une réparation ou un SAV : **références internes**, pas des salons supplémentaires.
- Afficher horaires/support et délai indicatif uniquement s'ils sont paramétrés par MMC ; ne pas promettre une réponse immédiate.
- Notifications lors des nouveaux messages, selon autorisations et préférences ; contenu push non sensible.
- La conversation reste accessible depuis web/PWA/iOS/Android après authentification.

## Expérience équipe

- **Boîte MMC** partagée à accès contrôlé, avec recherche par dossier/client, tags internes et priorité.
- Un seul agent peut être **responsable de traitement** d'un fil à un instant donné, mais les agents habilités peuvent contribuer selon la politique d'accès.
- Gestion des états : `OPEN`, `WAITING_MMC`, `WAITING_CUSTOMER`, `RESOLVED`. Marquer comme résolu ne détruit pas la conversation et n'en crée pas une deuxième à la reprise.
- Notes internes facultatives comme entité distincte, **jamais visibles au client**, tests de sérialisation requis.
- Transmission/attribution journalisées avec raisons ; compte suspendu interdit d'accès.
- Aucun bouton « discuter avec un autre client », aucune route arbitraire `recipient_id`.

## Contrats d'API conceptuels (indicatifs)

```text
GET    /v1/me/conversation
GET    /v1/me/conversation/messages?cursor=
POST   /v1/me/conversation/messages
POST   /v1/me/conversation/attachments/initiate
POST   /v1/me/conversation/attachments/complete
GET    /v1/me/conversation/attachments/{id}/download

GET    /v1/staff/inbox?status=&cursor=
GET    /v1/staff/conversations/{id}
POST   /v1/staff/conversations/{id}/reply
POST   /v1/staff/conversations/{id}/assign
POST   /v1/staff/conversations/{id}/set-status
```

**Important :** aucune API client ne prend de `customer_id` cible, car le serveur résout le client à partir de la session. Un agent utilise un ID de conversation seulement après vérification de son périmètre.

Événements WebSocket proposés : `conversation.message.created`, `conversation.message.updated`, `conversation.assignment.changed`, `conversation.status.changed`. L'abonnement à un fil exige vérification de droits ; revérifier sur chaque action et chaque reconnexion.

## Résilience

- Message identifié par `client_message_id` idempotent : rejouage après réseau coupé ≠ doublon.
- Stockage persistant PostgreSQL avant émission ; la notification WebSocket peut être rejouée.
- Historique paginé au retour de connexion ; horodatage serveur de référence.
- Affichage « en attente d'envoi » si la requête n'est pas persistée ; jamais de faux `delivered`.
- Support des connexions intermittentes : brouillon local du côté client sans garantir le dépôt sur serveur avant confirmation.
- Conservation des médias dans stockage privé (aucun lien public permanent), chiffrement des connexions, limites sur tailles/quotas.
- Définir calendrier de rétention par catégorie ; suppression du compte et anonymisation suivant politique légale validée.
- Les messages ne constituent pas par défaut un canal d'urgence.

## Tests de sécurité indispensables

1. Client A utilise URL d'un média, ID de conversation, curseur de messages ou socket de B : refus systématique.
2. Client modifie JSON `author_account_id` : serveur ignore/rejette.
3. Agent non habilité tente téléchargement : refus.
4. Pièce jointe non analysée ou interdite : jamais distribuée.
5. Jeton révoqué au milieu d'une session socket : accès interrompu.
6. Publication et abonnement croisés impossibles entre clients.
7. Double appui envoyer après coupure : un seul message stocké.
8. Notes internes jamais sérialisées sur une API client.
9. Recréation répétée conversation après panne : une seule ligne par client.
10. Recherche publique ne permet jamais de deviner qui sont les autres clients.

Sources de sécurité : https://api-security.owasp.org/editions/2023/fr/0xa1-broken-object-level-authorization/
