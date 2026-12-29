# Plan de construction et de complétion du frontend MMC — V1 services

**Statut : plan de référence frontend — à exécuter par phases**  
**Périmètre prioritaire : services techniques, interventions à domicile, dossiers, devis, messagerie, notifications et SAV.**

Ce document transforme l'audit frontend en plan de livraison vérifiable. Il ne
déclare pas une fonctionnalité terminée parce qu'une route existe ou parce que
le build passe : chaque élément doit être utilisable dans le navigateur, avec
ses états d'interface, ses contrôles d'autorisation et une preuve reproductible.

## 1. Décisions qui gouvernent tout le frontend

1. Le frontend consomme uniquement l'API publique MMC `/v1`.
2. Le serveur reste l'autorité pour les droits, les prix, les transitions, la
   couverture géographique, les créneaux, les devis et le SAV.
3. Le client ne peut jamais créer un dossier sans compte client MMC.
4. `HOME` est le canal prioritaire ; `STORE` et `DROP_OFF` sont secondaires.
5. La géolocalisation est ponctuelle, explicitement consentie et révocable ;
   aucun suivi en arrière-plan n'est introduit.
6. Le frontend n'introduit aucun stock, fournisseur, paiement réel ou promesse
   de disponibilité non fournie par l'API.
7. WhatsApp reste reporté. Le centre de notifications et SMTP sont les canaux
   disponibles pour la qualification actuelle.
8. Le style MMC reste blanc dominant, violet, magenta, lisible, sobre,
   mobile-first et accessible.
9. Toute modification passe par une branche, une PR et une CI verte ; `main`
   ne reçoit jamais de changement directement.

## 2. État de départ constaté

### Déjà construit

- shell client et console interne responsive ;
- connexion, inscription, session HttpOnly, logout, vérification e-mail et
  réinitialisation du mot de passe ;
- profil, clôture de compte et gestion des appareils ;
- catalogue de services et création d'une demande ;
- liste des demandes, dossiers, devis, décisions, diagnostics, messagerie,
  pièces jointes, notifications, garantie/SAV ;
- demandes de rappel et avis post-prestation ;
- console opérationnelle initiale : qualification, rendez-vous, affectation,
  événements de visite et vue de charge ;
- adaptateurs API, contrat OpenAPI, tokens visuels, composants d'état et mode
  démonstration isolé ;
- typecheck, lint, build, parité de routes et build de conteneur validés par la
  CI.

### Incomplet ou à prouver

- capture et confirmation de géolocalisation client ;
- saisie manuelle de lieu et résultat de couverture ;
- choix, suivi, replanification et annulation de rendez-vous côté client ;
- timeline métier enrichie et prochaine action complète ;
- conversion demande → dossier dans la console ;
- compte rendu, contrôle qualité, restitution et clôture d'une visite ;
- gestion des zones et disponibilités côté équipe ;
- détail complet des missions et gestion des incidents ;
- préférences de notifications, adresses et sécurité de compte ;
- couverture navigateur réelle, accessibilité, responsive et mode hors ligne ;
- tests end-to-end automatisés et matrice de preuve par rôle et par état.

### Hors lancement services V1

Le catalogue de produits, panier, commandes, paiement, livraison commerciale,
retrait produit, promotions et avis produit appartiennent à la phase commerce
ultérieure. Ils ne doivent pas être ajoutés au portail services par défaut.

## 3. Phases de construction

### F0 — Baseline, inventaire et garde-fous

**Objectif :** disposer d'une référence impossible à interpréter différemment.

À construire :

- matrice écran × rôle × route API × état UI × preuve ;
- registre des routes frontend et des routes API utilisées ;
- conventions de nommage, chargement, erreurs, permissions et notifications ;
- jeu de données synthétiques stable pour client, équipe, demandes, rendez-vous,
  dossiers, devis et SAV ;
- règle de build production interdisant les mocks et les secrets navigateur.

Critères de sortie :

- chaque route existante est classée `livrée`, `partielle`, `à construire` ou
  `hors périmètre` ;
- aucune fonctionnalité n'est déclarée terminée sans preuve navigateur ;
- la matrice devient la source de suivi de toutes les phases suivantes.

### F1 — Système visuel et composants communs

**Objectif :** empêcher toute dérive de style pendant les développements.

À construire ou renforcer :

- tokens centralisés pour couleurs, typographie, espacements, rayons, ombres,
  focus et états ;
- variantes communes de boutons, champs, selects, badges, cartes, modales,
  tableaux, breadcrumbs et pagination ;
- composants `Loading`, `Empty`, `Error`, `Forbidden`, `Offline`,
  `ExpiredSession`, `Saving`, `Success`, `ValidationError`, `Conflict` ;
- composant de statut métier unique et accessible ;
- composant de timeline serveur ;
- composant d'upload et de téléchargement sécurisé ;
- composant de confirmation pour annulation, clôture, archivage et décisions.

Garde-fous visuels :

- aucune couleur ou dimension critique codée localement si un token existe ;
- logo chargé uniquement depuis `public/brand` et `LOGO_CONFIG` ;
- tailles minimales du logo définies pour desktop, tablette et mobile ;
- focus clavier, contraste et zone tactile vérifiés sur chaque composant ;
- revue visuelle à chaque phase avant ajout de nouveaux composants.

### F2 — Parcours client de demande à domicile

**Objectif :** rendre le service à domicile réellement utilisable.

À construire :

1. étape de sélection `HOME` ;
2. demande explicite de permission GPS ;
3. capture ponctuelle haute précision avec timeout ;
4. affichage de la précision et confirmation du client ;
5. saisie manuelle d'adresse, repère et ville ;
6. point manuel sur carte si GPS refusé ou insuffisant ;
7. envoi à `/location` ;
8. rendu des statuts `COVERED`, `NEEDS_CONFIRMATION`, `OUT_OF_ZONE` ;
9. impossibilité de poursuivre si la couverture obligatoire n'est pas validée ;
10. suppression et nouvelle capture selon les règles serveur.

Cas négatifs obligatoires : permission refusée, timeout, précision > 100 m,
ville non couverte, coordonnées invalides, session expirée, accès à la demande
d'un autre client.

### F3 — Créneaux, rendez-vous et suivi de mission

**Objectif :** transformer une demande qualifiée en intervention compréhensible.

À construire :

- affichage des fenêtres disponibles ;
- demande de créneau ;
- distinction visuelle `demandé` / `confirmé` ;
- confirmation ou alternative proposée par MMC ;
- replanification et annulation avec motif ;
- détail du rendez-vous dans la demande ;
- timeline de mission ;
- affichage des états `ASSIGNED`, `EN_ROUTE`, `ARRIVED`, `IN_PROGRESS`,
  `COMPLETED`, `CANCELLED` ;
- compte rendu et preuve de restitution lorsqu'ils sont disponibles.

Le client ne doit jamais voir un créneau comme confirmé avant confirmation
serveur.

### F4 — Console opérationnelle complète

**Objectif :** donner à l'équipe le contrôle réel des opérations terrain.

À construire :

- file des demandes à qualifier ;
- formulaire de qualification avec raisons obligatoires ;
- conversion transactionnelle demande → dossier ;
- gestion des zones et quartiers actifs ;
- gestion des disponibilités des techniciens ;
- calendrier avec filtres et conflits ;
- affectation, replanification et annulation ;
- détail d'une mission avec position exacte strictement autorisée ;
- actions `EN_ROUTE`, `ARRIVED`, `IN_PROGRESS`, `COMPLETED` ;
- compte rendu obligatoire à la clôture ;
- incidents et reprogrammation ;
- séparation claire des droits support, technicien, coordinateur et admin.

### F5 — Dossiers, diagnostics et devis

**Objectif :** fournir un suivi technique complet et fidèle au serveur.

À construire ou compléter :

- timeline réellement alimentée par les événements serveur ;
- diagnostic détaillé et versionné ;
- action suivante communiquée au client ;
- devis avec devise, lignes, frais et expiration ;
- acceptation/refus avec confirmation ;
- conflit de révision `409` avec rechargement explicite ;
- aucune action client visible si l'API ne l'autorise pas ;
- historique immuable des révisions et décisions.

### F6 — Garantie, SAV, restitution et fidélisation

**Objectif :** fermer proprement le cycle après intervention.

À construire ou compléter :

- écran de restitution et preuve de remise ;
- création d'une réclamation uniquement après prestation éligible ;
- dépôt de preuves contrôlées ;
- suivi du triage et de la résolution ;
- acceptation/refus de résolution ;
- avis après `RETURNED` ou `CLOSED` ;
- demande de rappel et suivi côté équipe ;
- textes de garantie, consentements et limites validés avant publication.

### F7 — Compte, relation client et sécurité UX

À construire ou compléter :

- préférences de notifications ;
- coordonnées et adresses ;
- sessions actives et révocation ;
- confirmation renforcée des actions sensibles ;
- aide, confidentialité, conditions et retours ;
- gestion cohérente des comptes suspendus et clôturés ;
- expiration de session avec récupération claire sans perte de formulaire ;
- suppression de toute donnée sensible stockée côté navigateur.

### F8 — Accessibilité, responsive et robustesse

À construire :

- tests clavier sur tous les parcours ;
- navigation lecteur d'écran et régions `aria-live` ;
- contraste WCAG vérifié ;
- tailles tactiles mobiles ;
- responsive aux seuils mobile, tablette, laptop et grand écran ;
- aucun débordement horizontal non intentionnel ;
- mode hors ligne explicite ;
- retry et reprise après erreur réseau ;
- préférence `prefers-reduced-motion` ;
- impression ou export uniquement si nécessaire et sécurisé.

### F9 — Qualification complète et release candidate

Pour chaque parcours critique :

1. créer un compte client synthétique ;
2. créer les appareils et données nécessaires ;
3. exécuter le parcours client ;
4. exécuter le traitement équipe ;
5. vérifier les notifications et l'outbox ;
6. tenter les accès interdits avec un second client ;
7. vérifier les transitions et l'état en base ;
8. vérifier le rendu sur les tailles d'écran définies ;
9. capturer la preuve et le commit exact ;
10. clôturer et nettoyer les données synthétiques.

La release candidate ne passe que si la matrice est complète et que la CI est
verte sur le commit exact.

## 4. Matrice de couverture obligatoire

| Domaine | Parcours à couvrir | Priorité | État de départ |
|---|---|---:|---|
| Identité | inscription, vérification, connexion, reset, logout | P0 | Partiel à qualifier navigateur |
| Demande | service, appareil, description, soumission | P0 | Présent |
| Domicile | GPS, adresse, couverture, consentement | P0 | À construire |
| Rendez-vous | demande, confirmation, report, annulation | P0 | Équipe partielle, client à construire |
| Dispatch | disponibilité, affectation, mission | P0 | Partiel |
| Visite | départ, arrivée, intervention, compte rendu, clôture | P0 | Partiel |
| Dossier | timeline, diagnostic, états, actions | P0 | Partiel |
| Devis | consultation, acceptation, refus, expiration, conflit | P0 | Présent à qualifier |
| Messagerie | texte, média, quarantaine, téléchargement, ACL | P0 | Présent à qualifier |
| Notifications | liste, lecture, cohérence avec événements | P1 | Présent à qualifier |
| SAV | création, preuves, résolution, décision | P1 | Présent à qualifier |
| Compte | profil, préférences, sécurité, clôture | P1 | Partiel |
| Équipe | clients, rôles, zones, audit, outbox | P1 | Partiel |
| Accessibilité | clavier, lecteur, contraste, focus | P1 | À prouver |
| Responsive | mobile, tablette, desktop, overflow | P1 | À prouver |

## 5. Stratégie anti-oubli

Chaque ligne de la matrice doit contenir :

- l'écran ou le composant ;
- le rôle concerné ;
- la route API et la méthode ;
- les états positifs et négatifs ;
- le test automatisé ou manuel ;
- la preuve attendue ;
- le commit ou la PR ;
- la date de dernière vérification ;
- le statut `À faire`, `En cours`, `Bloqué`, `Vérifié`.

Une fonctionnalité ne peut passer à `Vérifié` que si :

- l'API refuse les actions interdites ;
- l'interface ne promet pas un état non confirmé ;
- les erreurs sont compréhensibles ;
- les données d'un autre client restent invisibles ;
- le rendu est validé aux tailles ciblées ;
- le test est exécuté et son résultat conservé ;
- la CI est verte sur la PR.

## 6. Gouvernance visuelle

Avant chaque PR frontend :

1. réutiliser un composant existant avant d'en créer un nouveau ;
2. vérifier les tokens de `lib/design-tokens.ts` ;
3. vérifier le logo sur desktop et mobile ;
4. vérifier la hiérarchie titre → description → action ;
5. vérifier les états vides et erreurs ;
6. vérifier le contraste et le focus ;
7. comparer les routes voisines pour éviter les styles divergents ;
8. produire une capture avant/après si la modification est visuelle.

Interdictions :

- introduire une nouvelle palette locale ;
- utiliser une icône ou une typographie incohérente sans justification ;
- ajouter des ombres ou cartes décoratives qui nuisent à la lisibilité ;
- réduire le logo jusqu'à le rendre illisible ;
- masquer une erreur métier pour conserver une apparence “propre” ;
- laisser le mode démo devenir la source de vérité du produit.

## 7. CI et preuve de livraison

Chaque PR frontend doit exécuter au minimum :

```text
pnpm frontend:contract:check
pnpm frontend:typecheck
pnpm frontend:lint
pnpm frontend:build
```

À ajouter progressivement :

- tests unitaires des normalizers et composants d'état ;
- tests d'intégration des adaptateurs API ;
- tests Playwright des parcours client et équipe ;
- tests négatifs ACL et sessions expirées ;
- tests responsive et accessibilité ;
- vérification de l'absence de mocks en production ;
- artefacts de captures et rapports de test.

La fermeture d'une PR exige : CI PR verte, fusion du SHA attendu, CI post-fusion
verte et suppression de la branche fusionnée devenue inutile.

## 8. Critères de fin du frontend V1 services

Le frontend sera déclaré complet seulement lorsque :

- le parcours `demande → domicile → créneau → dispatch → visite → restitution`
  fonctionne dans le navigateur ;
- le client et l'équipe voient chacun uniquement ce qui leur est autorisé ;
- les dossiers, diagnostics, devis, notifications, messages et SAV sont
  cohérents avec les réponses serveur ;
- tous les états d'interface transversaux sont traités ;
- la géolocalisation fonctionne avec GPS, refus, timeout et solution manuelle ;
- la console interne peut opérer une intervention sans action manuelle hors
  système, sauf décision métier explicitement prévue ;
- les tests navigateur, accessibilité et responsive sont exécutés ;
- la matrice de couverture ne contient plus de ligne P0 non vérifiée ;
- la CI est verte sur `main` après fusion ;
- les limitations, décisions métier et éléments reportés sont documentés sans
  maquillage.

## Références

- [Inventaire des interfaces V1](../00-cadrage/inventaire-interfaces-v1.md)
- [Parcours et états métier](../00-cadrage/parcours-et-etats-metier-v1.md)
- [Matrice des permissions](../00-cadrage/matrice-permissions-v1.md)
- [P2 — lieux, créneaux, dispatch et visites](P2-lieux-creneaux-dispatch-visites.md)
- [P5 — portail client](P5-portail-client.md)
- [P6 — acquisition, SAV et fidélisation](P6-acquisition-sav-fidelisation.md)
- [Handoff API frontend](frontend-api-handoff-v1.md)
