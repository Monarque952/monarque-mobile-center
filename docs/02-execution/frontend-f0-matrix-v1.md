# F0 — Registre et matrice de couverture frontend

**Statut : baseline F0 créée ; F2 branche le parcours client domicile sur le contrat existant. Les preuves navigateur réelles restent à produire en environnement connecté.**

Ce document est la vue lisible de la baseline F0. La source structurée est
[frontend-f0-registry-v1.json](frontend-f0-registry-v1.json), contrôlée par la
CI. Toute nouvelle route ou tout nouveau domaine doit être ajouté au JSON et à
la matrice avant d'être considéré comme livré.

## 1. Règle de lecture

| Statut | Signification |
|---|---|
| `existing` | Écran présent et raccordé ; qualification live à conserver. |
| `partial` | Une partie du parcours existe, mais des états ou actions métier manquent. |
| `planned` | Écran ou parcours à construire. |
| `demo-only` | Strictement réservé aux fixtures et scénarios UI. |
| `out-of-scope` | Explicitement reporté ou exclu du lancement services V1. |

Une ligne n'atteint `verified` que lorsque le test navigateur est exécuté avec
une donnée synthétique, que les erreurs et ACL sont vérifiées, que le rendu est
contrôlé et que la preuve est attachée à la PR correspondante.

## 2. Baseline des parcours

| ID | Domaine | Écrans | Rôles | État initial | Preuve attendue |
|---|---|---|---|---|---|
| F0-IAM | Identité | `/login`, `/auth-actions` | Public, client, équipe | Partiel | Smoke navigateur authentifié |
| F0-PROFILE | Compte | `/profile` | Client | Partiel | Mise à jour et clôture contrôlée |
| F0-DEVICES | Appareils | `/devices` | Client | Existant | CRUD et archivage |
| F0-REQUEST | Demande | `/services`, `/requests/[id]` | Client | Partiel | Création et états de demande |
| F0-LOCATION | Lieu domicile | `/requests/[id]` | Client, équipe autorisée | Partiel — F2 client livré | GPS à haute précision, refus/timeout, coordonnées manuelles, confirmation de couverture serveur |
| F0-APPOINTMENT | Rendez-vous | `/requests/[id]`, `/admin/operations` | Client, coordination | Partiel — F2 demande client livrée | Demande de créneau côté client ; confirmation, report et annulation équipe restent à qualifier |
| F0-DISPATCH | Dispatch | `/admin/operations` | Admin, coordination, technicien | Partiel | Disponibilité, affectation, événements |
| F0-CASES | Dossiers | `/interventions`, `/interventions/[id]` | Client, équipe | Partiel | Cycle complet et ACL |
| F0-DIAGNOSTIC | Diagnostics | `/admin/diagnostics`, dossier | Équipe, client en lecture | Partiel | Révision publiée et lecture |
| F0-QUOTE | Devis | `/quotes`, `/admin/quotes` | Client, équipe habilitée | Partiel | Acceptation, refus, expiration, conflit |
| F0-MESSAGING | Messagerie | `/messages`, `/admin/messages` | Client, support, admin | Partiel | Conversation unique, médias, ACL |
| F0-NOTIFICATIONS | Notifications | `/notifications`, `/admin/notifications` | Client, équipe | Existant | Lecture et outbox |
| F0-WARRANTY | Garantie/SAV | `/warranty`, `/admin/warranty` | Client, équipe | Partiel | Éligibilité, résolution et décision |
| F0-ENGAGEMENT | Rappel/avis | `/callback`, `/feedback/[id]` | Client, support | Existant | Création, consultation, doublon refusé |
| F0-OPS | Opérations | `/admin`, `/admin/operations` | Équipe | Partiel | Qualification, conversion, planning |
| F0-STAFF | Sécurité équipe | `/admin/clients`, `/admin/security` | Super-admin, admin | À construire | Rôles, suspension, audit, forbidden |

## 3. États obligatoires par écran

Tous les écrans de données doivent traiter :

`loading`, `success`, `empty`, `error`, `forbidden`, `expired_session`,
`offline`, `saving`, `validation_error`, `stale_data`.

Les écrans ne sont pas obligés d'afficher un état impossible pour leur domaine,
mais doivent documenter cette décision dans la ligne JSON. Les parcours avec
mutation doivent au minimum traiter `saving`, succès, validation, erreur réseau
et conflit de révision si l'API en fournit un.

## 4. Contrats et frontières

- Les composants UI n'appellent pas `fetch`, `httpRequest` ou `httpDownload`.
- Les appels sont regroupés dans `apps/mmc-web/lib/api/client.ts`.
- Les réponses sont normalisées avant affichage.
- Les chemins utilisés doivent exister dans
  `services/mmc-core/api-contracts/openapi-v1.json`.
- Les actions visibles doivent être cohérentes avec les permissions et l'état
  renvoyés par le serveur.
- Aucun état métier, tarif, droit ou éligibilité ne doit être reconstruit par
  heuristique frontend.

## 5. Données de qualification

Les fixtures de `apps/mmc-web/lib/mocks/data.ts` servent uniquement à démontrer
les états UI (`loading`, `empty`, erreurs, conflits et permissions). Les tests
de parcours métier utilisent des comptes et données synthétiques créés par
l'API, avec nettoyage en fin de scénario. Ils ne doivent jamais contenir de
mot de passe, token, secret SMTP, donnée client réelle ou identifiant de
production réutilisable.

## 6. Critères de passage F0

- le registre JSON existe et est valide ;
- les fichiers de routes déjà déclarés existent réellement ;
- chaque contrat mentionné existe dans OpenAPI ;
- les appels réseau restent derrière la couche API ;
- le build Docker frontend impose explicitement le mode live ;
- la matrice distingue le construit, le partiel, le planifié et le hors périmètre ;
- la CI exécute automatiquement ces contrôles ;
- les preuves de parcours sont référencées avant le passage en phase suivante.

## 7. Suite immédiate

F0 étant la baseline, la prochaine phase est F1 : consolider les primitives et
les états UI communs. Ensuite F2 construira le parcours client de service à
domicile, en commençant par la capture de position et la couverture de zone.
