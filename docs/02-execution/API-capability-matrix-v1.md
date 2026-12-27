# Matrice des capacités API — V1 services

Cette matrice définit le CRUD réel du backend sans confondre une modification destructive avec une transition métier historisée.

| Ressource | Create | Read/list | Update | Delete | Règle |
|---|---|---|---|---|---|
| Profil client | `PATCH /v1/me/profile` | `GET /v1/me`, profil autorisé | Oui, champs de profil | `DELETE /v1/me/account` = clôture/anonymisation | Les identifiants personnels sont neutralisés ; les historiques métier et l'identité technique sont conservés.
| Appareil client | `POST /v1/devices` | `GET /v1/devices`, `GET /v1/devices/:id` | `PATCH /v1/devices/:id` | `DELETE /v1/devices/:id` = archivage | L’archivage conserve les dossiers historiques.
| Dossier d’intervention | `POST /v1/service-cases` | liste/détail | `PATCH /v1/service-cases/:id` pour titre/description avant clôture | Non destructif | Les états passent uniquement par `/transitions`, avec historique et preuves.
| Diagnostic | staff `POST`, client `GET` | liste/détail par dossier | Non | Non | Révisions immuables ; une correction crée une nouvelle révision.
| Devis | staff `POST`, client décisions | liste/détail par dossier | Non | Non | Révisions, acceptation et refus sont historisés.
| Conversation/messages | `POST` message/pièce jointe | client/staff selon ACL | Non | Non | Immutabilité et audit ; aucune suppression silencieuse.
| Garantie/SAV | `POST` dossier/résolution | liste/détail | Transitions et décisions | Non | Machine d’état et décisions conservées.
| Notifications | outbox interne, `GET` client | liste/marquage lu | statut de lecture | Non | Les événements de livraison sont idempotents et conservés.
| Comptes/roles | staff `POST` liaison/rôle | compte courant/profil autorisé | suspension/rôle | Non | Les changements de droits sont auditables et révocables sans effacer l’historique.

## Conclusion

Le CRUD est complet pour les ressources effectivement éditables. Les ressources financières, d’audit, de messagerie et de workflow ne proposent volontairement pas `PUT`/`DELETE` génériques : leur équivalent correct est une nouvelle révision, une décision ou une transition tracée. Le catalogue, paniers, commandes, paiements produits et livraison restent hors V1 services et ne sont pas prétendus disponibles par cette API.
