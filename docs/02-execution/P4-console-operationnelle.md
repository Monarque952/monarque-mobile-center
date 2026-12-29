# P4 — Console opérationnelle équipe

## Objectif

Fournir à l’équipe une vue cohérente de la demande client, du planning et des
interventions à domicile. La console lit un modèle opérationnel calculé par
l’API MMC ; elle ne déduit pas les droits, les états ou les compteurs à partir
de plusieurs listes frontend.

## Contrat livré

`GET /v1/staff/operations/overview`

Paramètres facultatifs :

- `from` : début ISO-8601 de la fenêtre ; par défaut J-7 ;
- `to` : fin ISO-8601 de la fenêtre ; par défaut J+14.

La fenêtre est obligatoire dans l’intervalle `from < to` et limitée à 31 jours.
Les résultats sont bornés à 100 demandes, 100 demandes bloquées et 200 rendez-vous
ou affectations. Les indicateurs restent calculés globalement en base, même si
les listes sont bornées.

La réponse contient :

- `metrics` : demandes ouvertes, bloquées, non affectées, rendez-vous planifiés
  et visites actives ;
- `queue` : file de qualification récente, avec client, service, état, priorité
  et attention requise ;
- `blockedRequests` : file dédiée des demandes nécessitant une action ;
- `calendar` : rendez-vous de la fenêtre ;
- `activeAssignments` : missions actives et résumé de localisation ;
- `technicians` : techniciens actifs et nombre d’affectations actives.

La vue globale ne contient jamais `latitude` ou `longitude`. Le lieu est résumé
par son libellé et sa ville. La position exacte reste accessible uniquement via
les parcours de lieu/mission déjà protégés par ACL.

## Autorisation

Accès autorisé aux rôles `SUPER_ADMIN`, `ADMIN`, `SUPPORT`, `SALES` et
`FIELD_COORDINATOR`. Un `CLIENT`, un `TECHNICIAN` ou un `DRIVER` ne peut pas
lire la vue globale. Le technicien continue d’utiliser ses affectations
propres ; la coordination utilise la console agrégée.

## Preuves automatisées

`services/mmc-core/test/operations-console.integration.spec.ts` vérifie :

- une demande client apparaît dans la file de la console ;
- le support et le coordinateur peuvent lire le modèle ;
- client et technicien reçoivent `403` ;
- une fenêtre supérieure à 31 jours reçoit `400` ;
- aucune coordonnée GPS exacte ne fuit dans la réponse globale.

Le client web dispose de `operationsApi.getOverview()` et l’agrégat admin
utilise désormais les compteurs serveur pour les indicateurs opérationnels.

La page `/admin/operations` couvre les parcours P4 : qualification, revue des
blocages/incidents, calendrier, confirmation de rendez-vous, planning des
affectations et détail de mission avec événements départ/arrivée/démarrage.
Après chaque mutation, la console recharge le read model pour éviter un état
optimiste divergent de la décision serveur.
