# B7 — Canaux externes et durcissement de l'outbox

**Statut : implémentation prête pour revue et CI ; validation réelle des fournisseurs conditionnée aux secrets et paramètres d'exploitation.**

## Décisions exécutées

- `IN_APP` reste le canal par défaut lorsque l'événement ne demande pas explicitement un autre canal.
- Les canaux externes autorisés sont `EMAIL` via le serveur SMTP propriétaire et `WHATSAPP` via les API WhatsApp Business détenues par MMC.
- Aucun canal SMS n'est implémenté.
- Un événement peut demander explicitement `deliveryChannels: ['IN_APP', 'EMAIL']`, `['WHATSAPP']` ou une combinaison autorisée.
- Les clients ne contactent jamais directement les fournisseurs : seuls les workers de l'outbox utilisent les adaptateurs côté serveur.

## Livraison et idempotence

La table `notification_deliveries` conserve une ligne unique par `(sourceEventId, accountId, channel)`, avec statut, nombre de tentatives, identifiant fournisseur et dernière erreur. Une livraison déjà `DELIVERED` n'est pas renvoyée par l'application. L'outbox reste responsable des retries et du dead-letter si l'adaptateur échoue.

L'email utilise un `Message-ID` déterministe dérivé de l'événement. WhatsApp utilise un template approuvé, une langue explicite et des paramètres textuels contrôlés. Une réponse HTTP fournisseur non réussie est toujours remontée comme échec ; aucune confirmation n'est fabriquée.

## Configuration

Les canaux sont désactivés par défaut. Pour activer un canal, ses secrets doivent être injectés par l'environnement d'exécution ou un gestionnaire de secrets :

- SMTP : `MMC_SMTP_ENABLED`, hôte, port, TLS, authentification et expéditeur ;
- WhatsApp : `MMC_WHATSAPP_ENABLED`, jeton, identifiant de numéro, base API et, si possible, liste blanche des templates approuvés.

SMTP exige TLS par défaut (`MMC_SMTP_REQUIRE_TLS=true`). L'URL API WhatsApp est obligatoire lorsque le canal est activé, afin de ne pas dépendre silencieusement d'une version d'API implicite.

Les vrais secrets, numéros clients et paramètres de production sont exclus du dépôt. `services/mmc-core/.env.example` n'est qu'un exemple sans valeur opérationnelle.

Pour vérifier l'accès SMTP sans envoyer de message, exécuter depuis PowerShell :

```powershell
.\scripts\verify-smtp.ps1
```

Le mot de passe est saisi masqué, conservé uniquement en mémoire pendant la commande enfant, puis retiré de l'environnement. La vérification utilise `verify()` et n'envoie aucun email.

## Preuves produites

- tests unitaires SMTP : envoi configuré et refus lorsque le canal est désactivé ;
- tests unitaires WhatsApp : template, normalisation internationale, identifiant fournisseur et refus d'erreur API ;
- typecheck, lint et build backend ;
- migration PostgreSQL versionnée pour le registre de livraison.

## Limites restantes

La connexion réelle au serveur SMTP et aux API WhatsApp nécessite les valeurs d'exécution de production et un test contrôlé. La politique de consentement, les modèles de contenu approuvés, la rotation automatisée des secrets et la surveillance fournisseur doivent être validés avant activation en production. Les tests d'intégration PostgreSQL sont exécutés par la CI lorsque la base de service est disponible.
