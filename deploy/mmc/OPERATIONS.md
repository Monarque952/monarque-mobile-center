# MMC — runbook de production contrôlée

Ce runbook s'exécute depuis le VPS avec `ssh kit-service`. Aucun mot de passe,
token, fichier `.env.production` ou sortie contenant un secret ne doit être
copié dans Git ou dans un compte-rendu.

## 1. Préparer la release

Utiliser uniquement un SHA complet déjà fusionné sur `main`, avec CI de PR et
CI post-merge vertes. Construire ou charger les deux images portant exactement
ce SHA :

Pour l’image web, le build de production doit obligatoirement utiliser le mode
API réel. Une base vide est volontaire : Nginx route les appels relatifs `/v1`
vers le conteneur API de la même origine.

```bash
docker build --file apps/mmc-web/Dockerfile \
  --tag "mmc-web:${mmc_sha}" \
  --build-arg NEXT_PUBLIC_USE_MOCKS=false .
```

Ne jamais publier une image web construite avec `NEXT_PUBLIC_USE_MOCKS=true`.

```bash
mmc_sha='<SHA_COMPLET_VALIDE_PAR_CI>'
docker image inspect "mmc-core:${mmc_sha}" >/dev/null
docker image inspect "mmc-web:${mmc_sha}" >/dev/null
```

Le fichier `/opt/mmc/.env.production` doit rester lisible par Docker Compose
mais ne doit jamais être versionné. Il doit notamment définir `MMC_RELEASE_SHA`,
`MMC_DATABASE_URL`, `NODE_ENV=production`, `OPENAPI_ENABLED=false`, une origine
HTTPS explicite, `MMC_RATE_LIMIT_ENABLED=true`, `HTTP_JSON_BODY_LIMIT=16mb`,
`PRIVATE_STORAGE_ROOT` persistant et `MMC_PUBLIC_APP_URL`.

## 2. Prévol et démarrage

```bash
release="$(sed -n 's/^MMC_RELEASE_SHA=//p' /opt/mmc/.env.production | head -n 1)"
cd "/opt/mmc/releases/${release}"
ENV_FILE=/opt/mmc/.env.production \
COMPOSE_FILE="/opt/mmc/releases/${release}/deploy/mmc/docker-compose.production.yml" \
bash scripts/ops/production-preflight.sh

docker compose --project-name mmc --env-file /opt/mmc/.env.production \
  -f deploy/mmc/docker-compose.production.yml run --rm api node dist/platform/database/migrate.js

docker compose --project-name mmc --env-file /opt/mmc/.env.production \
  -f deploy/mmc/docker-compose.production.yml up -d
docker compose --project-name mmc --env-file /opt/mmc/.env.production \
  -f deploy/mmc/docker-compose.production.yml ps
```

Si le chemin de migration compilé diffère, utiliser la commande de migration
officielle de l'image et vérifier son code de sortie avant `up -d`. Ne jamais
faire de downgrade automatique de schéma.

## 3. Contrôles après démarrage

```bash
bash scripts/ops/public-smoke.sh https://mmc.monarquegrp.com
MMC_DB_CONTAINER=mmc-db-1 bash scripts/ops/outbox-health.sh
DATABASE_URL='<secret injecté hors shell history>' \
RESTORE_DATABASE_URL='<base isolée>' \
bash scripts/ops/backup-restore-drill.sh
```

Le smoke authentifié doit utiliser un compte et un appareil synthétiques, tester
les refus d'accès inter-clients, puis clôturer et supprimer le compte. Il ne doit
pas envoyer d'email client réel, de WhatsApp ou de SMS.

Pour un smoke production autorisé avec email de test, configurer un alias de
boîte contrôlé puis exécuter :

```bash
PRODUCTION_SMOKE_EMAIL_BASE='ameno.aton4+mmc-e2e' \
PRODUCTION_SMOKE_EMAIL_DOMAIN='gmail.com' \
node scripts/ops/production-auth-smoke.mjs
```

Le script utilise le token présent dans l'outbox, vérifie le statut de livraison
SMTP dans le ledger, teste l'ACL entre deux clients et clôture les deux comptes.

## 4. Incident et rollback

1. Geler les changements et noter le SHA, l'heure UTC et le symptôme.
2. Vérifier `health/ready`, `docker compose ps`, les logs API/web et
   `outbox-health.sh` sans recopier de contenu personnel.
3. Si la release est défaillante, remettre dans `/opt/mmc/.env.production` le
   dernier SHA connu sain, puis exécuter le prévol et `docker compose up -d`.
4. Ne jamais restaurer une ancienne base par-dessus la production sans accord
   explicite et sauvegarde préalable ; les migrations doivent rester
   compatibles et avancer.
5. Si la base est compromise, isoler le service, sauvegarder, restaurer dans une
   base distincte et décider humainement de la bascule.
6. Ouvrir une issue, corriger par branche/PR et attendre une CI verte avant
   toute nouvelle mise en ligne.

## 5. Après ouverture publique

Une préproduction persistante devient obligatoire avant chaque mise à jour.
Chaque promotion doit conserver : SHA déployé, preuve CI, résultat du prévol,
smoke, backup/restore et décision GO humaine.
