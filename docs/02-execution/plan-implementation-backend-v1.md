# Plan d'implémentation backend — MMC Core Full API V1

**Statut : plan directeur d'implémentation.**
**Règle absolue : le frontend ne commence pas avant la stabilisation et la validation du backend.**

## 1. Objectif de sortie

À la fin du plan, MMC disposera d'une API backend exploitable sans interface, avec :

- authentification et autorisation serveur ;
- comptes clients et personnel ;
- dossiers de réparation, maintenance et déverrouillage autorisé ;
- appareils confiés, diagnostics, devis et approbations ;
- garanties, réclamations et SAV ;
- messagerie unique client–MMC ;
- médias privés contrôlés ;
- notifications et outbox ;
- audit, santé, observabilité et procédures d'exploitation ;
- contrats OpenAPI versionnés ;
- migrations PostgreSQL reproductibles ;
- tests unitaires, intégration, contrats, E2E API et sécurité ;
- préproduction et restauration vérifiées.

Le commerce, Medusa, les paiements de vente et les interfaces sont hors du premier incrément backend services-first. Ils seront intégrés par des modules séparés après stabilisation des services techniques.

## 2. Méthode de livraison

Chaque phase est livrée par petites PR liées à une issue. Une PR doit indiquer :

- son périmètre exact ;
- les décisions utilisées ;
- les migrations et contrats modifiés ;
- les commandes exécutées ;
- les tests positifs et négatifs ;
- les limites et preuves restantes.

Les checks obligatoires sont au minimum : format, lint, typecheck, tests unitaires, tests d'intégration, génération/validation OpenAPI, build et analyse de sécurité selon la phase.

## 3. Phases détaillées

### Phase B0 — Bootstrap technique reproductible

**But :** obtenir un backend vide mais exécutable, testable et observable.

Livrables :

- workspace et scripts de build verrouillés ;
- Node.js, package manager et versions exactes documentés ;
- `services/mmc-core` compilable en TypeScript strict ;
- NestJS avec `NodeAdapter` ;
- configuration validée au démarrage, sans secret dans le code ;
- Dockerfile non-root et environnement local Docker Compose ;
- PostgreSQL local ;
- migrations Drizzle initiales et commande de migration explicite ;
- `/health/live` et `/health/ready` ;
- logs JSON et correlation ID ;
- OpenAPI minimal, exportable comme artefact ;
- CI backend : install, lint, typecheck, unit, integration, build.

Tests et preuves :

- démarrage sans secret réel ;
- refus d'une configuration incomplète ;
- health live indépendant de la base ;
- health ready dépendant de la base ;
- migration vide puis migration de test sur PostgreSQL ;
- image Docker exécutée en utilisateur non privilégié.

Porte de sortie : le backend démarre localement et en CI sans frontend.

### Phase B1 — Identité et autorisation

**But :** établir la frontière de confiance avant tout dossier métier.

Livrables :

- sessions internes HttpOnly, rotation et révocation ;
- mapping unique `(issuer, subject)` ;
- comptes clients et personnel ;
- rôles MMC et permissions explicites ;
- ownership et délégations ;
- révocation et suspension ;
- sessions et contexte de requête ;
- audit des changements de rôles et permissions ;
- erreurs uniformes sans fuite d'information.

Tests négatifs obligatoires :

- token expiré, issuer incorrect, audience incorrecte, signature invalide ;
- client A vers ressource B ;
- rôle suspendu ;
- technicien vers données financières ;
- livreur vers conversation ;
- changement de rôle pendant une session ;
- doublon de mapping identité ;
- enumeration d'identifiants.

Porte de sortie : aucune ressource métier ne peut être ajoutée sans un contrôle serveur démontré.

### Phase B2 — Appareils et dossiers techniques

**État d'exécution : implémenté sur branche dédiée ; fermeture après CI verte et fusion contrôlée.**

**But :** construire le noyau services-first.

Livrables :

- appareil client et identifiants sensibles ;
- dossier de réparation, maintenance ou déverrouillage ;
- machine à états append-only ;
- dépôt et restitution ;
- technicien assigné ;
- preuves et documents associés ;
- règles de transition côté serveur ;
- séparation des vues client, technicien, support et administrateur.

Invariants :

- pas de transition impossible par API ;
- pas de restitution sans preuve requise ;
- pas de travail payant sans approbation du devis lorsque cette règle s'applique ;
- l'acteur, l'heure et la raison de chaque transition sont conservés ;
- aucune donnée d'inventaire ou de stock n'est introduite.

Porte de sortie : un dossier complet peut être piloté uniquement par API, du dépôt à la restitution.

### Phase B3 — Diagnostics et devis

**État d'exécution : implémenté sur branche dédiée ; fermeture après CI verte et fusion contrôlée.**

**But :** rendre le parcours commercial des services traçable.

Livrables :

- diagnostic versionné ;
- estimation et devis versionnés ;
- devise et montants explicites ;
- expiration d'offre ;
- acceptation/refus par acteur autorisé ;
- lien entre devis, dossier et prestation ;
- impossibilité de modifier rétroactivement une version acceptée ;
- événements d'audit et notifications métier.

Tests négatifs :

- acceptation d'un devis expiré ;
- modification d'une version déjà acceptée ;
- approbation par un mauvais client ;
- intervention lancée sans approbation obligatoire ;
- montant calculé avec flottants ;
- double acceptation ou requête rejouée.

Porte de sortie : le devis est une preuve métier versionnée et non un simple champ d'écran.

### Phase B4 — Messagerie et médias privés

**État d'exécution : implémenté sur branche dédiée ; fermeture après CI verte et fusion contrôlée.**

**But :** livrer la conversation client–MMC sans risque d'accès croisé.

Livrables :

- une conversation générale unique par client ;
- messages texte et références aux dossiers ;
- envoi idempotent par `client_message_id` ;
- stockage objet privé ;
- flux `QUARANTINED` puis `SAFE` ou `REJECTED` ;
- scan MIME, taille, extension et contenu ;
- téléchargement par endpoint contrôlé ;
- URL courte liée à l'identité autorisée ;
- boîte agent avec permissions ;
- WebSocket/SSE seulement après validation HTTP des ACL.

Tests obligatoires :

- client A vers conversation B ;
- client A vers média B ;
- agent non autorisé ;
- URL expirée ou rejouée ;
- upload suspect ;
- double envoi ;
- reconnexion et rejouage ;
- révocation pendant une connexion temps réel.

Porte de sortie : aucune fuite inter-clients par HTTP, média ou temps réel.

### Phase B5 — Notifications, outbox et résilience

**État d'exécution : implémenté sur branche dédiée ; fermeture après CI verte et fusion contrôlée.**

**But :** séparer les mutations métier des effets externes.

Livrables :

- table outbox transactionnelle ;
- worker interne ;
- verrouillage et reprise après crash ;
- idempotence des consommateurs ;
- centre de notifications interne ;
- adaptateur SMTP propriétaire pour email et adaptateur WhatsApp Business derrière ports ; aucun SMS ;
- redaction des données sensibles ;
- dead-letter et procédure de reprise ;
- métriques de retard, échec et retry.

Porte de sortie : une panne de notification ne corrompt jamais la transaction métier.

### Phase B6 — Garanties, réclamations et SAV

**État d'exécution : implémenté sur branche dédiée ; fermeture après CI verte et fusion contrôlée.**

**But :** compléter le cycle de service sans introduire silencieusement de politique légale.

Livrables :

- réclamation liée à un dossier ou une commande future ;
- état et historique ;
- pièces justificatives privées ;
- attribution et résolution ;
- audit des décisions ;
- règles de garantie configurables uniquement après validation métier.

Blocage : les durées, exclusions, obligations légales et conditions commerciales doivent être validées avant activation réelle.

Porte de sortie : le code ne prétend pas définir une politique juridique non approuvée.

### Phase B7 — Durcissement opérationnel

**But :** rendre le backend déployable pour le premier lancement direct en production contrôlée.

Livrables :

- adaptateurs serveur SMTP et WhatsApp Business derrière des ports, avec registre de livraison idempotent ;
- activation explicite par environnement, sans secret dans Git, et aucun canal SMS ;

- Docker image reproductible ;
- configuration par environnement ;
- rotation et gestion externe des secrets ;
- migrations séparées du démarrage applicatif ;
- sauvegarde PostgreSQL ;
- restauration sur environnement isolé ;
- logs, traces, métriques et alertes ;
- rate limit, CORS, taille de corps et timeouts ;
- procédure d'incident et rollback ;
- SBOM, audit dépendances et CodeQL ;
- tests de charge ciblés sur API et DB.

Porte de sortie : déploiement de production contrôlée reproductible et restauration démontrée.

### Phase B8 — Porte de sortie backend

La phase backend est terminée uniquement si :

- l'API fonctionne sans frontend ;
- les contrats OpenAPI sont versionnés ;
- les migrations sont exécutables et vérifiées ;
- les tests positifs et négatifs sont verts ;
- les ACL inter-clients sont prouvées ;
- les médias privés sont protégés ;
- les parcours dossier/devis/restitution sont démontrés ;
- l'audit et l'observabilité sont actifs ;
- sauvegarde et restauration ont été exécutées ;
- le premier lancement en production contrôlée est stable ;
- les limites restantes sont explicites.

Le frontend peut être qualifié sur le contrat stabilisé ; l'ouverture publique reste conditionnée à cette porte.

## 4. Évolutivité vers les microservices

Nous ne découpons pas le système maintenant. Nous préparons l'extraction par :

- modules sans accès direct aux internals des autres modules ;
- ports et adaptateurs ;
- contrats d'événements versionnés ;
- outbox et consommateurs idempotents ;
- identifiants stables ;
- absence de logique métier dans les contrôleurs ;
- absence de dépendance à un cache comme source d'autorité.

Un module ne deviendra un microservice que si une preuve indique un gain réel : charge indépendante, disponibilité différente, déploiement indépendant, isolation de sécurité ou ownership opérationnel distinct.

## 5. Ce qui reste volontairement hors décision technique

- prestataire de paiement réel ;
- contrats marchands, fiscalité et garanties légales ;
- politique de conservation validée juridiquement ;
- comptes de distribution Apple/Google ;
- hébergement de production et contrats de service ;
- règles opérationnelles définitives de déverrouillage.

Ces sujets ont des conséquences externes et ne seront pas inventés dans le code.
