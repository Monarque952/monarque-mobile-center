# B4 — Messagerie et médias privés

**Statut : implémenté sur branche dédiée, clôture conditionnée à la CI et à la revue de la PR.**

## Décisions appliquées

- Chaque compte client possède au plus une conversation canonique, protégée par une contrainte PostgreSQL unique.
- Les routes client utilisent exclusivement le contexte authentifié `/v1/me/conversation` ; aucun client ne choisit un destinataire ou le compte d'un autre client.
- Les messages texte, image, document et vocal utilisent `clientMessageId` comme clé d'idempotence par conversation.
- Un retry avec le même `clientMessageId` retourne le message existant et ne crée pas de doublon.
- Support, ventes, administrateurs et super administrateurs peuvent accéder aux conversations ; les techniciens et livreurs sont refusés par défaut.
- Les pièces jointes sont stockées sous clé opaque dans un stockage privé, jamais sous URL publique persistante.
- Un fichier est `QUARANTINED` à l'upload et ne peut pas être téléchargé avant un résultat `SAFE`. `REJECTED` est définitivement inaccessible.
- Les ACL sont revérifiées lors de la lecture du message, du téléchargement et de l'opération de scan.

## API livrée

- `GET /v1/me/conversation`
- `GET /v1/me/conversation/messages`
- `POST /v1/me/conversation/messages`
- `POST /v1/me/conversation/attachments`
- `GET /v1/me/conversation/attachments/:attachmentId`
- routes équivalentes staff limitées aux rôles autorisés et à un client cible côté serveur
- `POST /v1/staff/attachments/:attachmentId/scan` pour le résultat d'un adaptateur de scan contrôlé

## Preuves attendues

- Conversation unique et retry idempotent.
- Client A isolé de Client B.
- Support autorisé, technicien refusé.
- Médias quarantainés, téléchargement refusé avant scan, autorisé après `SAFE`, refusé après `REJECTED`.
- Migration PostgreSQL, tests d'intégration, typecheck, lint, build et image Docker en CI.

## Limites explicites

B4 ne déploie pas encore de fournisseur antivirus, de S3/MinIO partagé ni de WebSocket. Le stockage privé local et le résultat de scan sont des ports/adaptateurs de développement testables ; l'adaptateur antivirus et l'objet storage de préproduction devront être validés avant données réelles. Le temps réel viendra seulement après validation des mêmes ACL HTTP.
