# Frontend F5 — dossiers, diagnostics et devis

## Objectif

Fournir au client et à l'équipe une lecture fidèle du dossier technique, de ses
événements immuables, des diagnostics versionnés et des devis explicitement
libellés dans leur devise de règlement.

## Livré

- Le dossier affiche la chronologie renvoyée par le serveur et la prochaine
  action client renvoyée par `clientStatus` ; aucune transition n'est inventée
  par l'interface.
- Les diagnostics sont lus avec leur vraie révision, leurs constatations,
  l'action recommandée, l'auteur et la date. La version maximale est marquée
  comme courante ; les anciennes révisions restent visibles.
- L'équipe peut publier un diagnostic détaillé depuis la console diagnostics.
- L'équipe peut publier une nouvelle révision de devis avec dossier, devise
  `USD` ou `CDF`, plusieurs lignes, frais de déplacement, conditions et date
  d'expiration. Le total affiché aide à la saisie mais le serveur reste l'autorité
  des sommes et de l'état du dossier.
- Le client voit le total, les lignes, les frais, les conditions, l'expiration
  et peut accepter ou refuser la dernière version autorisée par l'API.
- Un conflit `409` conserve un état visible et propose un rechargement explicite.
- Une ancienne révision, un devis expiré ou un devis remplacé ne présente pas
  d'action de décision.

## Règles de sécurité et de métier

- Les droits, la révision courante, la devise, l'expiration et les transitions
  sont décidés par MMC Core ; l'UI ne constitue pas une autorisation.
- Aucun paiement en ligne n'est simulé ou déclaré encaissé.
- Les montants restent des snapshots explicites en unités mineures et aucune
  conversion automatique USD/CDF n'est effectuée.
- Les données d'un autre dossier ou client restent soumises aux ACL de l'API.

## Vérification

Le gate `frontend:f5:check` vérifie les écrans, adaptateurs, normalizers, types,
la prochaine action serveur et l'affichage multi-devise. Les tests backend
existants couvrent les révisions immuables, les montants exacts, l'expiration,
le remplacement d'une version et le refus des décisions sur ancienne révision.
La preuve navigateur et responsive doit encore être produite après déploiement
de cette version, sur un compte synthétique autorisé.
