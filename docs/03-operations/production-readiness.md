# Premier lancement direct en production — checklist MMC

Cette checklist prépare le premier déploiement contrôlé de MMC Core et MMC Web. Elle ne constitue pas une autorisation de production et aucun secret réel ne doit être ajouté au dépôt. Une préproduction séparée sera introduite après l'ouverture publique pour les versions suivantes.

## Cible de lancement

- URL publique : `https://mmc.monarquegrp.com` ;
- accès VPS : utiliser l'alias SSH local `ssh kit-service` au moment du déploiement ;
- aucune clé privée, sortie SSH ou secret ne doit être ajoutée au dépôt ou copiée dans le rapport.

Les fichiers de déploiement versionnés sont `deploy/mmc/docker-compose.production.yml` et `deploy/mmc/nginx.mmc.monarquegrp.com.conf`. Le fichier `/opt/mmc/.env.production` reste uniquement sur le VPS.

## API MMC Core

Variables obligatoires en production :

- `NODE_ENV=production` ;
- `DATABASE_URL` vers PostgreSQL privé ;
- `OPENAPI_ENABLED=false` ;
- `CORS_ORIGIN` avec une ou plusieurs origines explicites, jamais `*` ;
- `MMC_PUBLIC_APP_URL` avec l’URL HTTPS du frontend ;
- `MMC_RATE_LIMIT_ENABLED=true` ;
- `HTTP_JSON_BODY_LIMIT=16mb` ou plus, car les pièces jointes V1 sont transportées en Base64 JSON et peuvent atteindre 10 Mo décodés ;
- `PRIVATE_STORAGE_ROOT` vers un chemin absolu persistant, monté avec les droits de l'utilisateur non-root de l'image ; jamais le répertoire temporaire du système ;
- `MMC_TRUST_PROXY=true` uniquement si l’IP client est correctement transmise par un reverse proxy maîtrisé.

## MMC Web

- Construire `apps/mmc-web/Dockerfile` avec `NEXT_PUBLIC_API_BASE_URL` pointant vers l’API MMC de l’environnement ciblé et `NEXT_PUBLIC_USE_MOCKS=false` ; pour le premier lancement, confirmer si l’API partage `https://mmc.monarquegrp.com` ou possède une origine dédiée avant le build ;
- traiter l’URL API comme une configuration publique de build, jamais comme un secret ;
- vérifier la route `/` et les assets CSS depuis l’image exacte construite par la CI ;
- ne pas considérer une route HTTP 200 comme preuve d’un parcours authentifié : le smoke live doit encore couvrir la session, les ACL et les erreurs API.

Canaux facultatifs, à activer séparément :

- SMTP : `MMC_SMTP_ENABLED=true`, hôte, port, TLS, utilisateur, mot de passe et expéditeur ; valider la connexion avec `pnpm smtp:verify` sans envoyer de message ;
- WhatsApp : reste désactivé tant que le compte, le numéro, les permissions et les modèles approuvés n’ont pas été validés.

## Cycle du premier lancement

1. Construire les images backend et frontend depuis le SHA exact validé par la CI.
2. Injecter les secrets hors GitHub et hors image.
3. Appliquer les migrations avec une étape explicite avant le démarrage de l’API.
4. Vérifier `/health/live`, `/health/ready` et les logs structurés.
5. Vérifier les healthchecks Docker et l’absence d’exposition publique de PostgreSQL.
6. Vérifier que le volume de `PRIVATE_STORAGE_ROOT` survit à un redémarrage et que les objets privés ne sont pas servis par le frontend ou un proxy public.
7. Exécuter le smoke test authentifié directement sur l’instance de production avant ouverture publique, avec des données synthétiques uniquement.
8. Tester une sauvegarde puis une restauration dans une base isolée.
9. Ouvrir publiquement uniquement après vérification des parcours authentifiés, des refus ACL, du SMTP réel contrôlé et des alertes.
10. Pendant le cycle initial : observer, corriger et optimiser ; toute correction suit une PR et une CI verte avant nouvelle mise en ligne.

## Après ouverture publique

- introduire une préproduction persistante avant toute mise à jour de production ;
- promouvoir uniquement un SHA validé en préproduction et par la CI ;
- conserver rollback, sauvegarde/restauration et preuve de smoke pour chaque version.

## Garde-fous

- Aucun déploiement ne doit contourner la CI verte sur le SHA déployé.
- Aucun paiement réel, message WhatsApp ou email client ne doit être simulé comme réussi.
- Les comptes et appareils synthétiques doivent être supprimés ou clôturés après validation.
- Les limites observées et les fournisseurs non qualifiés doivent rester documentés.
