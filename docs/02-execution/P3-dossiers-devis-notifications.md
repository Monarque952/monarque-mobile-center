# P3 — Dossiers, devis et notifications de parcours

**Statut : livré côté backend, contrat et tests ; intégration des écrans et canaux externes suivie séparément**

P3 rend cohérent le parcours « demande de service → dossier → planification →
intervention → devis → notification » sans faire de l'interface la source de
vérité. Toutes les décisions restent contrôlées par MMC Core, dans le
monolithe modulaire et avec PostgreSQL comme source d'autorité.

## 1. Chaînage métier livré

Une demande client possède un compte propriétaire, un service actif et peut
être reliée au dossier technique. Le dossier conserve le canal, la localisation
d'intervention, le rendez-vous et l'affectation terrain lorsqu'ils existent.
Les références sont mises à jour dans les transactions de qualification,
conversion, confirmation de rendez-vous, affectation et clôture de visite.

Le client ne reçoit pas l'état interne brut comme seule information : la vue de
demande expose `clientStatus` avec un code stable, un libellé et une prochaine
action. Les états internes restent la source de décision ; ce résumé est une
projection contrôlée pour un portail simple.

| État interne | Code client | Prochaine action |
|---|---|---|
| `SUBMITTED` | `RECEIVED` | attendre MMC |
| `QUALIFYING` | `UNDER_REVIEW` | attendre MMC |
| `NEEDS_INFORMATION` | `ACTION_REQUIRED` | fournir les informations demandées |
| `ACCEPTED` | `READY_FOR_SCHEDULING` | attendre/proposer un créneau |
| `SCHEDULED` | `SCHEDULED` | se préparer au rendez-vous |
| `IN_PROGRESS` | `IN_PROGRESS` | suivre l'intervention |
| `COMPLETED` | `COMPLETED` | contrôler le service / demander un SAV |
| `CLOSED` | `CLOSED` | consulter l'historique |
| `DECLINED` | `DECLINED` | consulter le motif ou contacter MMC |

## 2. Devis versionnés et explicites

Chaque devis conserve son snapshot métier : `serviceRequestId`, `serviceId`,
`currency`, `totalMinor`, les lignes, la date d'expiration, `travelFeeMinor`,
la décision client et son horodatage lorsqu'ils existent.

Le backend vérifie que le total est égal à la somme des lignes plus le frais de
déplacement. Une décision `ACCEPTED` ou `DECLINED` met aussi à jour la demande
liée et produit un événement d'outbox transactionnel. Aucun paiement réel ni
confirmation d'encaissement n'est inventé par cette phase.

## 3. Notifications et transitions

Les transitions suivantes produisent des événements d'outbox, consommables de
manière idempotente par le worker existant : changement d'état de demande,
rendez-vous confirmé/replanifié/annulé, affectation terrain créée, visite
démarrée/arrivée/progressée/terminée/annulée et décision de devis.

Les notifications in-app peuvent être générées par le worker. WhatsApp reste
reporté conformément à la décision produit ; aucun secret ni envoi externe n'est
requis pour P3. Les canaux externes restent derrière leurs adaptateurs B7 et
doivent être activés séparément après validation opérationnelle.

## 4. Garanties et preuve

- les mises à jour liées sont transactionnelles et protégées par révision
  optimiste lorsque l'acteur modifie une ressource concurrente ;
- une demande ne peut pas perdre son propriétaire ni sa localisation pendant
  le parcours planifié ;
- les anciennes révisions de devis et les événements d'audit sont conservés ;
- migration PostgreSQL `0016_bitter_jetstream.sql` ajoutée et appliquée
  localement ;
- les tests couvrent parcours positifs, ACL, transitions interdites et
  notifications générées après traitement de l'outbox.

## 5. Limites et suite

WhatsApp, les paiements réels, la politique tarifaire finale et le déploiement
de production restent hors P3. P4 peut maintenant construire la console
opérationnelle sur ce contrat : qualification, calendrier, planning, détail de
mission et gestion des dossiers bloqués. Le portail client doit consommer
`clientStatus` sans recréer de logique de droit, de prix ou de transition côté
UI.
