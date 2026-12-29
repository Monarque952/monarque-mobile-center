#!/usr/bin/env bash
set -euo pipefail

compose_file="${COMPOSE_FILE:-deploy/mmc/docker-compose.production.yml}"
env_file="${ENV_FILE:-/opt/mmc/.env.production}"

[[ -r "$compose_file" ]] || { echo "Missing compose file: $compose_file" >&2; exit 1; }
[[ -r "$env_file" ]] || { echo "Missing production env file: $env_file" >&2; exit 1; }

required=(MMC_RELEASE_SHA MMC_DATABASE_URL NODE_ENV OPENAPI_ENABLED CORS_ORIGIN MMC_PUBLIC_APP_URL MMC_RATE_LIMIT_ENABLED HTTP_JSON_BODY_LIMIT PRIVATE_STORAGE_ROOT)
for key in "${required[@]}"; do
  if ! grep -Eq "^${key}=[^[:space:]]+" "$env_file"; then
    echo "Missing required production variable: $key" >&2
    exit 1
  fi
done

release_sha="$(sed -n 's/^MMC_RELEASE_SHA=//p' "$env_file" | head -n 1)"
[[ "$release_sha" =~ ^[0-9a-f]{40}$ ]] || { echo 'MMC_RELEASE_SHA must be a full 40-character Git SHA.' >&2; exit 1; }

config="$(docker compose --env-file "$env_file" -f "$compose_file" config)"
if grep -Eq '(^|[[:space:]-])5432:5432|0\.0\.0\.0:5432' <<<"$config"; then
  echo 'PostgreSQL must not be published outside the private Docker network.' >&2
  exit 1
fi
grep -q "mmc-core:${release_sha}" <<<"$config" || { echo 'API image is not pinned to MMC_RELEASE_SHA.' >&2; exit 1; }
grep -q "mmc-web:${release_sha}" <<<"$config" || { echo 'Web image is not pinned to MMC_RELEASE_SHA.' >&2; exit 1; }

docker image inspect "mmc-core:${release_sha}" >/dev/null
docker image inspect "mmc-web:${release_sha}" >/dev/null
echo "Production preflight passed for release ${release_sha}."
