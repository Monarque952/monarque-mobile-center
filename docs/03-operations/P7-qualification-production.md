# P7 — Qualification production

**Statut : qualification technique de production contrôlée exécutée sur `766e098de21d244c16adbde98240f654671ff955` ; ouverture commerciale générale conditionnée**

P7 prépare le premier cycle de production contrôlée de MMC à Lubumbashi. Elle
ne remplace pas une validation humaine du métier, des consentements, des tarifs,
de la politique SAV ou de la délivrabilité SMTP.

## Livrables

- Prévol de release avec SHA Git complet, variables obligatoires, images pinées
  et absence d'exposition PostgreSQL : `scripts/ops/production-preflight.sh`.
- Smoke public des healthchecks, de la désactivation OpenAPI et des en-têtes
  de sécurité : `scripts/ops/public-smoke.sh`.
- Sonde outbox non destructive, alertant sur dead letters, événements en attente
  trop anciens et verrous expirés : `scripts/ops/outbox-health.sh`.
- Exercice de sauvegarde/restauration vers une base explicitement isolée :
  `scripts/ops/backup-restore-drill.sh`.
- Smoke authentifié production avec deux clients synthétiques, preuve d'ACL
  inter-clients, clôture des comptes et lecture du ledger SMTP :
  `scripts/ops/production-auth-smoke.mjs`.
- Compose de production avec worker outbox explicitement activé et métriques
  Prometheus bloquées sur l'URL publique.
- Procédure opérationnelle complète dans [OPERATIONS.md](../../deploy/mmc/OPERATIONS.md).

## Porte GO / NO-GO

### Preuves de la production contrôlée exécutée

- CI PR et CI post-merge vertes pour le SHA `766e098de21d244c16adbde98240f654671ff955`.
- Prévol VPS passé ; API et Web construits et épinglés à ce SHA.
- Migration appliquée avant redémarrage ; PostgreSQL reste privé ; les trois conteneurs sont healthy.
- Smoke public passé : live/ready 200, OpenAPI et métriques 404, en-têtes HSTS, `nosniff` et `DENY` présents.
- Sauvegarde pré-release et restauration isolée passées ; 35 tables et `outbox_events` restaurées.
- Outbox saine : `dead=0`, `pending_old=0`, `processing_stale=0`.
- Smoke authentifié passé avec deux clients synthétiques : SMTP `DELIVERED`, ownership inter-client refusé en 403 et deux comptes clôturés.
- Messagerie support vérifiée dans Edge : boîte équipe à deux conversations, recherche, filtres, statut, attribution, fil client et notes internes visibles sans erreur ; aucun log navigateur d'erreur ou d'avertissement.
- SSE de messagerie livré sur les routes client et équipe, avec PostgreSQL `LISTEN/NOTIFY` et fallback polling.
- Smoke authentifié final exécuté avec `ameno.aton4+mmc-final-e2e` : inscription, vérification, connexion, dossier, refus inter-client, SMTP `DELIVERED` et clôture automatique des deux comptes.

Ces éléments valident la **mise en ligne technique contrôlée**. Ils ne valent
pas à eux seuls ouverture commerciale générale.

Le lancement est **NO-GO** si un seul élément est négatif :

1. le SHA exact a une CI PR verte et une CI post-merge verte ;
2. `production-preflight.sh` passe sur le VPS ;
3. `/health/live` et `/health/ready` répondent 200 ;
4. `/openapi.json` et `/health/metrics` ne sont pas publics ;
5. les en-têtes HSTS, `nosniff` et `DENY` sont présents ;
6. la migration est appliquée avant le trafic et les conteneurs sont healthy ;
7. la sauvegarde puis la restauration isolée sont prouvées ;
8. l'outbox est sans dead letter, sans attente hors seuil et sans lock expiré ;
9. le smoke authentifié avec un compte synthétique couvre inscription,
   vérification, connexion, ownership client A/client B et clôture du compte ;
10. le parcours métier domicile et le parcours boutique sont validés par le
    porteur avec données synthétiques uniquement ;
11. SMTP est vérifié sans message réel puis, si activé, un email contrôlé est
    accepté par le porteur ; le smoke contrôlé a obtenu `DELIVERED` et WhatsApp
    reste désactivé tant qu'il n'est pas validé séparément ;
12. aucun secret, vrai client ou donnée synthétique de test ne reste inutilement
    après la validation.

## Monitoring minimal

Le collecteur interne peut lire `http://127.0.0.1:3801/health/metrics` depuis le
VPS. Cette route n'est pas proxifiée publiquement. Il doit surveiller :

- disponibilité live/ready ;
- taux de réponses 5xx et latence ;
- `outbox-health.sh` toutes les cinq minutes ;
- état des conteneurs et redémarrages ;
- espace disque du volume PostgreSQL et du stockage privé ;
- âge et succès du dernier backup ;
- certificat TLS et résolution DNS.

Seuils initiaux : alerte immédiate sur `DEAD > 0`, lock expiré, ready indisponible
ou disque < 20 % ; alerte sur pending outbox âgée de plus de 5 minutes ; revue
quotidienne des 5xx et des backups. Ces seuils sont opérationnels, pas une
garantie contractuelle de disponibilité.

## Limites restantes

P7 ne fournit pas encore un fournisseur de monitoring hébergé, une rotation
automatique des secrets, une astreinte, une politique juridique validée, ni une
préproduction. Les parcours métier domicile/boutique, le lecteur d’écran, le
contraste exhaustif et la matrice complète des pannes réseau doivent encore
être validés avant de considérer l’ouverture commerciale générale comme
complète. Après ouverture publique, toute évolution devra passer par une
préproduction persistante avant production.

La qualification technique automatisée et la vérification Edge de la messagerie
sont terminées ; ces éléments restants relèvent d'une validation métier,
opérationnelle ou humaine, et non d'un défaut bloquant identifié dans la release.
