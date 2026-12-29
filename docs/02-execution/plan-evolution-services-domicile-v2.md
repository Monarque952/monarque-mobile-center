# Plan d'évolution V2 — Services techniques à domicile

**Statut : P0 à P3 cadrées et livrées côté backend ; intégration client et règles externes restantes sont explicitement suivies**

**Date : 28 décembre 2026**
**Périmètre : acquisition client, services techniques, interventions à domicile et opérations boutique**

## 1. Décision produit

Mobile Center est une plateforme de services techniques, avec le domicile comme canal principal et la boutique comme canal complémentaire. La vente d'appareils et les paiements produits restent hors du premier cycle de transformation.

Le client doit pouvoir demander un service sans comprendre la complexité interne. L'équipe doit disposer d'un modèle complet pour qualifier, planifier, affecter et suivre les interventions.

## 2. Principes non négociables

1. Le backend est développé et stabilisé avant l'intégration des nouveaux écrans.
2. Chaque domaine possède son contrat OpenAPI, sa migration et ses tests positifs et négatifs.
3. Un dossier ne peut jamais exister sans compte client propriétaire.
4. Le client n'accède qu'à ses demandes, appareils, rendez-vous, messages, devis et SAV.
5. Un technicien ne voit que les missions qui lui sont attribuées et les données nécessaires.
6. Les coordonnées d'intervention sont minimisées et limitées aux rôles autorisés.
7. Chaque transition sensible est historisée avec acteur, date, motif, preuve et corrélation.
8. Les tarifs, frais de déplacement et devis sont explicitement saisis et versionnés.
9. Aucun secret, vrai document client ou donnée de production n'entre dans Git.
10. Aucune modification directe de `main` : branche, PR, CI verte sur le head exact, fusion, CI post-merge, déploiement contrôlé et suppression de branche.

## 3. Parcours cible

### Client à domicile

```text
Découverte → Demande → Qualification → Adresse/zone → Créneau
→ Confirmation → Technicien assigné → En route → Arrivée
→ Diagnostic → Devis éventuel → Acceptation → Intervention
→ Contrôle → Service terminé → Suivi/SAV
```

### Client en boutique

```text
Demande → Créneau de dépôt → Dépôt enregistré → Diagnostic
→ Devis éventuel → Acceptation → Réparation → Contrôle
→ Restitution → SAV éventuel
```

### Équipe

```text
Nouvelle demande → Qualification → Vérification zone/service
→ Proposition de créneau → Confirmation → Affectation
→ Exécution terrain/boutique → Compte rendu → Devis/validation
→ Clôture
```

## 4. Matrice de suivi

Statuts : **EXISTANT**, **PARTIEL**, **À CONSTRUIRE**, **REPORTÉ**, **BLOQUANT**.

| ID | Domaine | Mise à jour | État | Phase | Preuve de sortie |
|---|---|---|---|---|---|
| V2-01 | Positionnement | Domicile prioritaire, boutique secondaire | EXISTANT | P0 | [décisions P0](../00-cadrage/P0-decisions-services-domicile.md) |
| V2-02 | Catalogue services | Services, besoins et règles d'éligibilité | EXISTANT | P1 | CRUD API + tests |
| V2-03 | Demande | Demande simple avant dossier technique | EXISTANT | P1 | API + parcours |
| V2-04 | Compte | Rattachement obligatoire au client | EXISTANT | P1 | tests ownership |
| V2-05 | Canal | Domicile, boutique, dépôt | EXISTANT | P1/P2 | demande et règles de localisation |
| V2-06 | Lieu | Adresse, zone, repère, consentement | EXISTANT/PARTIEL | P2 | ACL + capture versionnée ; rétention externe |
| V2-07 | Zone | Zones couvertes et desserte | EXISTANT | P2 | CRUD équipe + qualification conservatrice |
| V2-08 | Créneau | Proposition, confirmation, replanification | EXISTANT | P2 | machine d'état + tests |
| V2-09 | Dispatch | Disponibilité et affectation | EXISTANT | P2 | verrou et conflits testés |
| V2-10 | Visite | Départ, arrivée, compte rendu, fin | EXISTANT | P2 | événements + compte rendu obligatoire |
| V2-11 | Dossier | Demande, visite, diagnostic, devis liés | EXISTANT/PARTIEL | P1/P2 | demande liée à localisation, rendez-vous et visite |
| V2-12 | États client | Traduction simple des états internes | EXISTANT | P3 | `clientStatus` calculé par l'API + tests |
| V2-13 | Tarifs services | Tarif, déplacement, devis, snapshots | EXISTANT/PARTIEL | P3 | snapshots et somme contrôlée ; politique tarifaire à valider |
| V2-14 | Messagerie | Référence demande/rendez-vous/dossier/SAV | PARTIEL | P3 | contexte sécurisé |
| V2-15 | Notifications | Événements domicile et rendez-vous | EXISTANT/PARTIEL | P3 | outbox transactionnelle ; canaux externes séparés |
| V2-16 | Console équipe | Qualification, calendrier, planning | EXISTANT | P4 | read model API réelle + écrans de pilotage livrés |
| V2-17 | Client UX | Cinq destinations maximum, CTA unique | EXISTANT/PARTIEL | P5 | navigation et demande progressive livrées ; qualification mobile à poursuivre |
| V2-18 | Accessibilité | Loading, vide, erreur, offline, session | PARTIEL | P5 | états principaux couverts ; audit navigateur final à poursuivre |
| V2-19 | SAV | Liaison prestation/canal/intervention | EXISTANT | P6 | règles de restitution + tests |
| V2-20 | Acquisition | Source, campagne, rappel et avis | EXISTANT/PARTIEL | P6 | capture minimale + parcours rappel/avis |
| V2-21 | Données personnelles | Consentement, rétention, accès adresse | BLOQUANT EXTERNE | P0/P6 | base technique documentée ; validation juridique requise |
| V2-22 | Production | Monitoring, sauvegarde, incident | PARTIEL | P7 | runbook + smoke live |
| V2-23 | WhatsApp | Adaptateur optionnel | REPORTÉ | Ultérieur | contrat isolé |
| V2-24 | Commerce produit | Catalogue, panier, paiement, livraison | REPORTÉ | Après stabilisation | décision réactivation |

## 5. Phases d'implémentation

## P0 — Revalidation fonctionnelle et décisions bloquantes — terminée côté cadrage

Les décisions d'implémentation sont documentées dans [P0 — décisions services à
domicile](../00-cadrage/P0-decisions-services-domicile.md) et dans le registre
[des décisions ouvertes](../00-cadrage/decisions-ouvertes.md).

**Sortie :** les règles tarifaires, légales et de confidentialité critiques ne
sont plus implicites. Les paramètres qui dépendent d'une validation externe
(barème, quartiers exacts, politique SAV, rétention et consentements) restent
explicitement bloquants pour l'ouverture publique.

## P1 — Catalogue de services et demandes — livré côté backend

Créer les modules `service-catalog` et `service-requests` : services actifs, catégories de problèmes, qualification, symptômes, pièces initiales, priorité et source d'acquisition.

API indicative :

- `GET /v1/public/services` ;
- `GET /v1/public/services/:id` ;
- `POST /v1/service-requests` ;
- `GET /v1/service-requests` ;
- `GET /v1/service-requests/:id` ;
- `PATCH /v1/service-requests/:id` ;
- `POST /v1/staff/service-requests/:id/qualify` ;
- `POST /v1/staff/service-requests/:id/reject`.

Une demande peut précéder la qualification, mais aucun dossier technique ne peut exister sans `customerAccountId` valide. La livraison détaillée est documentée dans [P1 — catalogue et demandes](P1-catalogue-et-demandes.md).

Tests livrés : ownership, accès croisé, service inactif, appareil obligatoire, refus motivé, idempotence de conversion et transformation demande → dossier.

## P2 — Lieux, créneaux, dispatch et visites

**Livré côté backend :** voir [P2 — lieux, créneaux, dispatch et visites](P2-lieux-creneaux-dispatch-visites.md).

Les modules `service-locations`, `service-zones`, `appointments`, `dispatch` et
`field-visits` sont désormais présents avec migration, contrat OpenAPI, ACL,
historisation et tests d'intégration.

Entités cibles : `service_locations`, `service_zones`, `appointment_slots`, `appointments`, `technician_availability`, `field_assignments`, `field_visit_events`.

Invariants : adresse appartenant au client, capture explicite et précision
conservatrice, accès limité au personnel concerné, pas de double réservation,
reprogrammation historisée, technicien assigné avant clôture, visite terminée
avec compte rendu et horodatage.

## P3 — Intégration dossiers, devis et notifications — livré côté backend

Ajouter au dossier `serviceRequestId`, `serviceChannel`, `serviceLocationId`, `appointmentId`, `fieldAssignmentId` et un état client calculé par l'API. Cette phase est livrée dans [P3 — dossiers, devis et notifications](P3-dossiers-devis-notifications.md).

Versionner service, déplacement, devise, montant, expiration et décision client dans les devis. Ajouter les événements de demande, qualification, créneau, affectation, déplacement, arrivée, devis, fin et incident à l'outbox. Les canaux WhatsApp et les politiques tarifaires externes ne sont pas prétendus finalisés.

## P4 — Console opérationnelle équipe

Le socle API et les écrans de la console sont livrés dans [P4 — console opérationnelle équipe](P4-console-operationnelle.md) : un read model borné fournit la file de qualification, les dossiers bloqués, le calendrier, les affectations actives et la charge des techniciens ; `/admin/operations` couvre le pilotage correspondant.

Les actions de qualification, confirmation de rendez-vous et événements de visite passent par l’API et sont rechargées après mutation. Aucun indicateur métier ni droit n’est recalculé dans le navigateur.

Rôles cibles : `SUPER_ADMIN`, `ADMIN`, `SUPPORT`, `SALES`, `TECHNICIAN`, `FIELD_COORDINATOR`, `DRIVER`. Chaque permission doit être contrôlée par l'API et testée par rôle, ressource, propriétaire et affectation.

## P5 — Simplification du portail client

La première tranche P5 est livrée dans [P5 — portail client simplifié](P5-portail-client.md).

Navigation cible : `Accueil`, `Demander un service`, `Mes demandes`, `Messages`, `Compte`.

Règles livrées : CTA principal immédiat, formulaire progressif en trois étapes,
IMEI non obligatoire par défaut, vocabulaire non technique, choix domicile
prioritaire/boutique, états simples et prochaine action visible dans le détail
de la demande. Les appareils, devis, notifications et SAV restent accessibles
depuis le compte ou les liens contextuels sans surcharger la navigation globale.

Le frontend ne démarre qu'après stabilisation du contrat API et de la CI des phases P1 à P4.

## P6 — Acquisition, SAV et fidélisation

P6 est livrée côté code et CI dans [le dossier de clôture P6](P6-acquisition-sav-fidelisation.md).
Les sources de demande, la capture minimale campagne/recommandation, les
demandes de rappel, l'avis post-service et la liaison intervention → SAV sont
disponibles. Le SAV ne peut être ouvert qu'après restitution ou clôture de la
prestation. Les relances automatiques après devis et les canaux WhatsApp/SMS
restent hors P6.

## P7 — Qualification production

P7 est livrée côté outillage et documentation dans [le dossier de qualification production](../03-operations/P7-qualification-production.md) et le [runbook VPS](../../deploy/mmc/OPERATIONS.md). Elle couvre le prévol de release, le smoke public, la surveillance de l'outbox, la preuve de sauvegarde/restauration, le rollback et le GO/NO-GO. La validation authentifiée, métier et humaine en production reste à exécuter au moment du lancement réel.

## 6. Matrice de tests obligatoires

| Domaine | Positif | Négatif |
|---|---|---|
| Demande | créer et suivre sa demande | lire celle d'un autre client |
| Compte | rattachement automatique | dossier sans propriétaire |
| Service | choisir un service actif | service désactivé |
| Zone | adresse couverte | adresse hors zone |
| Créneau | confirmer un créneau | double réservation |
| Dispatch | affecter un technicien disponible | technicien indisponible |
| Visite | départ, arrivée, fin, compte rendu | clôture sans affectation |
| Devis | accepter dernière révision | ancienne révision |
| Prix | snapshot service/déplacement | modification rétroactive |
| Messagerie | client et agent dans le fil unique | accès client B |
| Fichier | fichier contrôlé | fichier interdit/non scanné |
| Notification | événement livré une fois | doublon |
| SAV | ouvrir un SAV lié | SAV d'un autre client |
| Permissions | rôle autorisé | rôle non autorisé reçoit 403 |
| Résilience | reprise contrôlée | transition partielle implicite |

## 7. Gouvernance de livraison

Pour chaque phase : issue, branche, migration, contrat, code minimal, tests, documentation, PR, CI verte sur head exact, revue sécurité, fusion, CI post-merge, déploiement du SHA fusionné, smoke test, puis suppression de la branche.

## 8. Critère global de fin

La V2 est terminée lorsqu'un client peut demander un service à domicile sans friction, que l'équipe peut qualifier/planifier/affecter/exécuter l'intervention, que le client peut suivre et valider les étapes, que les droits sont prouvés et que les parcours domicile et boutique sont validés en production contrôlée.

## 9. Ordre immédiat

1. Valider P0.
2. Mettre à jour le cadrage.
3. Construire `service-catalog` et `service-requests`.
4. Construire lieux, créneaux, dispatch et visites.
5. Intégrer dossiers, devis, notifications et SAV.
6. Stabiliser l'API et la CI.
7. Simplifier le portail client.
8. Construire la console terrain.
9. Rejouer les parcours complets.
10. Préparer l'ouverture publique contrôlée.
