# F9 — Qualification frontend complète et release candidate

## Statut de qualification

**État actuel : qualification locale et production contrôlée exécutées ; ouverture commerciale générale encore conditionnée.**

F9 consolide les preuves du frontend sur l’API MMC réelle, les contrôles ACL,
les transitions métier, le rendu responsive et la capacité de reprise. Ce
Le dernier lancement contrôlé a été effectué sur le SHA
`eea6353858fcdd778c7950ea49a28d8b82383264`. L’ouverture commerciale générale
reste une décision séparée, notamment pour la validation humaine des parcours
métier et des critères d’accessibilité.

## Preuves exécutées

Les preuves suivantes ont été exécutées avant la rédaction de ce document :

| Contrôle | Commande ou surface | Résultat |
|---|---|---|
| Intégration backend | `pnpm backend:test:integration` | 47 tests passés, 0 échec |
| Smoke full-stack | `pnpm local:full-stack-smoke` | Passé ; compte synthétique créé puis clôturé ; aucun message réel envoyé |
| Contrat frontend/API | `pnpm frontend:contract:check` | Passé dans la CI précédente et inclus dans la gate |
| F0 à F8 | `pnpm frontend:f0:check` à `pnpm frontend:f8:check` | Contrôles statiques présents dans la gate CI |
| Client authentifié | Edge, `http://localhost:3002`, mode live vers `http://localhost:3001` | 10 routes contrôlées à 390 × 844 ; `main`, `h1`, navigation mobile présents ; aucun débordement horizontal |
| ACL équipe | Edge, compte client sur routes `/admin/*` | Redirection vers `/login`, aucun écran équipe exposé au client |
| Console équipe synthétique | Edge, compte SUPER_ADMIN local | Les 11 routes `/admin/*` qualifiées à 1280 × 900 ont un `main`, un `h1` et aucun débordement |
| Portail client synthétique | Edge, compte client local | 10 routes client qualifiées à 390 × 844 ; `main`, `h1`, navigation mobile et absence de débordement |
| Breakpoints | Edge, console et portail | 390 × 844, 768 × 1024 et 1280 × 900 contrôlés ; aucune largeur horizontale excédentaire |
| Console équipe | Edge, `https://mmc.monarquegrp.com/admin/operations` | Lecture de la page authentifiée effectuée ; aucune mutation de production |
| Clôture de compte | test négatif sans confirmation + smoke avec `confirmation=CLOTURER` | 400 sans confirmation ; 200 avec confirmation |

Le smoke a d’abord révélé une erreur 500 lors d’une clôture sans corps de
requête. Le contrôleur exige désormais explicitement `CLOTURER`, le smoke
envoie la confirmation attendue et le test négatif verrouille le 400. Ce cas
est conservé comme preuve d’un défaut découvert puis corrigé.

## Matrice F9

| Domaine | Rôle et écrans | Contrat / preuve | État |
|---|---|---|---|
| Identité | Client — `/login`, actions de compte | API auth ; smoke et Edge authentifié | Partiellement vérifié local |
| Demande | Client — `/services`, interventions | API service requests ; smoke full-stack | Partiellement vérifié local |
| Domicile | Client/équipe — demande et position | Contrat de localisation ; couverture navigateur complète à reprendre | Partiellement vérifié |
| Rendez-vous | Client/équipe — demande et opérations | Contrat rendez-vous ; traitement équipe non rejoué de bout en bout local | Partiellement vérifié |
| Dispatch | Équipe — `/admin/operations` | Console production inspectée en lecture ; mutation non exécutée | Partiellement vérifié |
| Visite | Équipe — mission et événements | Contrat backend couvert ; parcours navigateur complet restant | Partiellement vérifié |
| Dossier | Client/équipe — `/interventions` | création, mise à jour, archivage et lecture historique dans le smoke | Vérifié local sur le scénario smoke |
| Devis | Client/équipe — `/quotes` | contrat de devis ; écran client contrôlé | Partiellement vérifié local |
| Messagerie | Client/équipe — `/messages` | thread, ACL, initialisation idempotente et vérification Edge du fil vide | Vérifié sur le scénario de régression |
| Notifications | Client/équipe — `/notifications` | outbox et liste contrôlés par intégration ; livraison externe non activée | Partiellement vérifié local |
| SAV | Client/équipe — `/warranty` | intégration SAV ; parcours navigateur complet restant | Partiellement vérifié |
| Compte | Client — `/profile` | profil, sessions et clôture confirmée | Vérifié local sur le scénario smoke |
| Équipe | Staff — `/admin/*` | ACL client et console production en lecture | Partiellement vérifié |
| Accessibilité | Tous les écrans qualifiés | F8 statique, landmarks et navigation mobile | Partiellement vérifié ; lecteur d’écran et contraste restant |
| Responsive | Client — 390 × 844 | contrôle DOM des 10 routes, overflow absent | Partiellement vérifié ; tablette et desktop restant |

## Limites et décision

La qualification technique de production contrôlée est **GO** pour le SHA
`eea6353858fcdd778c7950ea49a28d8b82383264`. L’ouverture commerciale générale
reste **conditionnée** tant que les éléments suivants ne sont pas prouvés :

- traitement équipe complet avec un compte staff synthétique isolé ;
- matrice multi-breakpoints comprenant tablette, laptop et grand écran ;
- parcours clavier complet, lecteur d’écran et mesure de contraste ;
- contrôle exhaustif de reprise réseau sur toutes les mutations critiques ;
- parcours métier domicile et boutique validés par le porteur ;
- validation opérationnelle des canaux externes. WhatsApp reste reporté ;
  SMTP Hostinger a été vérifié et le smoke contrôlé a obtenu `DELIVERED`.

La CI verte, le prévol, la sauvegarde/restauration, le smoke public et le smoke
authentifié prouvent la release technique ; ils ne remplacent pas la validation
humaine métier, juridique ou commerciale.

## Nettoyage des données synthétiques

Le smoke ferme le compte synthétique qu’il crée. La base locale polluée par les
anciens tests a été réinitialisée puis migrée avant de recréer les comptes
synthétiques nécessaires à la qualification. La procédure reproductible
`pnpm local:reset-test-db` vérifie le fichier Compose et les
labels du volume `local_postgres-data` avant toute suppression. Elle est
explicitement limitée à l’infrastructure locale et ne doit jamais être adaptée
à la production. Aucun secret, token ou donnée réelle n’est inclus dans ce
dépôt.

## Garde-fou CI

`pnpm frontend:f9:check` vérifie la présence de cette matrice, des preuves
exécutées, de la décision explicite et l’absence de secrets dans le rapport.
La gate est volontairement compatible avec une décision `NO-GO` : elle contrôle
la sincérité et la complétude documentaire, tandis que l’autorisation de release
reste une décision opérationnelle après preuves manquantes.

## Qualification production contrôlée la plus récente

Le déploiement du SHA `eea6353858fcdd778c7950ea49a28d8b82383264` a été réalisé
après CI post-merge verte. Les images API et Web sont épinglées à ce SHA, les
migrations ont été appliquées avant le trafic et les trois conteneurs sont
healthy. `public-smoke.sh` a confirmé les healthchecks, l’absence publique de
l’OpenAPI et des métriques, ainsi que les en-têtes HSTS, `nosniff` et `DENY`.

La sauvegarde puis restauration isolée a restauré 35 tables et `outbox_events`.
`outbox-health.sh` a retourné `dead=0 pending_old=0 processing_stale=0`.
Le smoke authentifié a prouvé l’inscription, la vérification SMTP (`DELIVERED`),
la connexion, la création d’appareil et de dossier, le refus inter-client (403)
et la clôture des deux comptes synthétiques. Aucun compte synthétique actif ne
reste en production.

## Qualification locale la plus récente

La qualification Edge a confirmé les parcours client et équipe après
réinitialisation de la base locale. Les contrôles de structure et de rendu sont
verts sur les trois tailles échantillonnées. Cette preuve ne couvre pas un
lecteur d’écran réel, la mesure exhaustive des contrastes, les pannes réseau de
chaque mutation et la validation humaine de tous les parcours métier restent
hors de cette qualification contrôlée.
