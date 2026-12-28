# Préproduction — checklist MMC

Cette checklist prépare un déploiement contrôlé de MMC Core et MMC Web. Elle ne constitue pas une autorisation de production et aucun secret réel ne doit être ajouté au dépôt.

## API MMC Core

Variables obligatoires en production :

- `NODE_ENV=production` ;
- `DATABASE_URL` vers PostgreSQL privé ;
- `OPENAPI_ENABLED=false` ;
- `CORS_ORIGIN` avec une ou plusieurs origines explicites, jamais `*` ;
- `MMC_PUBLIC_APP_URL` avec l’URL HTTPS du frontend ;
- `MMC_RATE_LIMIT_ENABLED=true` ;
- `MMC_TRUST_PROXY=true` uniquement si l’IP client est correctement transmise par un reverse proxy maîtrisé.

Canaux facultatifs, à activer séparément :

- SMTP : `MMC_SMTP_ENABLED=true`, hôte, port, TLS, utilisateur, mot de passe et expéditeur ; valider la connexion avec `pnpm smtp:verify` sans envoyer de message ;
- WhatsApp : reste désactivé tant que le compte, le numéro, les permissions et les modèles approuvés n’ont pas été validés.

## Déploiement contrôlé

1. Construire l’image backend depuis le SHA exact validé par la CI.
2. Injecter les secrets hors GitHub et hors image.
3. Appliquer les migrations avec une étape explicite avant le démarrage de l’API.
4. Vérifier `/health/live`, `/health/ready` et les logs structurés.
5. Vérifier le healthcheck Docker et l’absence d’exposition publique de PostgreSQL.
6. Exécuter le smoke test authentifié sur l’environnement de préproduction avec des données synthétiques uniquement.
7. Tester une sauvegarde puis une restauration dans une base isolée.
8. Ne déclarer la préproduction stable qu’après vérification des parcours authentifiés, des refus ACL, du SMTP réel contrôlé et des alertes.

## Garde-fous

- Aucun déploiement production ne doit contourner la CI verte sur le SHA déployé.
- Aucun paiement réel, message WhatsApp ou email client ne doit être simulé comme réussi.
- Les comptes et appareils synthétiques doivent être supprimés ou clôturés après validation.
- Les limites observées et les fournisseurs non qualifiés doivent rester documentés.
