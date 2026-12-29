# P6 — Acquisition, SAV et fidélisation

**Statut : livrée côté code et CI ; qualification production non revendiquée**

## Objectif

Compléter le parcours demande → intervention → suivi, avec une acquisition
minimale et traçable, un rappel client simple, un avis post-service et un SAV
strictement rattaché à une prestation restituée ou clôturée. P6 ne transforme
pas MMC en CRM généraliste.

## Livré

- Une demande conserve sa source (`DIRECT`, `REFERRAL`, `CAMPAIGN`, `STAFF`) et
  peut conserver un code de campagne ou de recommandation, sans stocker de
  secret ni de profil public tiers.
- Le formulaire de service capture `utm_campaign`/`campaign` et
  `ref`/`referral` lorsqu'ils sont présents dans l'URL.
- Le client peut créer et consulter une demande de rappel (`PHONE` ou `EMAIL`).
  Le personnel peut la passer à `IN_PROGRESS`, `COMPLETED` ou `CANCELLED`.
  Les accès sont protégés par propriétaire/rôle et les transitions sont
  auditées.
- Le client peut déposer un avis de 1 à 5 avec commentaire sur un dossier
  `RETURNED` ou `CLOSED`, une seule fois par dossier.
- Le SAV lié à un dossier est refusé tant que la prestation n'est pas
  `RETURNED` ou `CLOSED`.
- Les écrans client `/callback` et `/feedback/[id]` et les actions contextuelles
  après restitution sont branchés sur le contrat API généré.

## Contrats et preuves

- Migration `0017_outgoing_bill_hollister.sql`.
- Contrat OpenAPI V1 exporté et validé : 83 chemins.
- Tests d'intégration P6 : 46/46 réussis, dont ACL inter-client, doublon d'avis,
  résolution du rappel et refus du SAV avant restitution.
- Typecheck/lint backend et frontend, build frontend et tests unitaires exécutés
  localement avec succès.

## Limites explicites

P6 ne prétend pas mesurer une conversion publicitaire, n'intègre aucun
fournisseur de publicité, WhatsApp ou SMS, et ne promet pas de délai de rappel.
La modération des avis, la politique de garantie et les textes de consentement
restent à valider avant exposition publique. La qualification production et les
smoke tests live appartiennent à P7.
