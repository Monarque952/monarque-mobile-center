#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${ALLOW_DATABASE_RESTORE:?Set ALLOW_DATABASE_RESTORE=true to permit restore}"
if [[ "$ALLOW_DATABASE_RESTORE" != "true" ]]; then
  echo 'Refusing restore: ALLOW_DATABASE_RESTORE must equal true.' >&2
  exit 1
fi
backup_path="${1:?Usage: DATABASE_URL=... ALLOW_DATABASE_RESTORE=true scripts/db/restore.sh backup.dump}"
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "$backup_path"
printf 'Database backup restored: %s\n' "$backup_path"
