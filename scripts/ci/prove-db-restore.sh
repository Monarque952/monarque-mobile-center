#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL is required}"
workdir="$(mktemp -d)"
backup="$workdir/mmc.dump"
cleanup() {
  rm -rf "$workdir"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'DROP DATABASE IF EXISTS mmc_restore_test WITH (FORCE);' >/dev/null 2>&1 || true
}
trap cleanup EXIT

pg_dump --format=custom --no-owner --file="$backup" "$DATABASE_URL"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'DROP DATABASE IF EXISTS mmc_restore_test WITH (FORCE);'
createdb --maintenance-db="$DATABASE_URL" mmc_restore_test
pg_restore --no-owner --dbname="$RESTORE_DATABASE_URL" "$backup"
restored_tables="$(psql "$RESTORE_DATABASE_URL" -Atc "SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname = 'mmc';")"
outbox_table="$(psql "$RESTORE_DATABASE_URL" -Atc "SELECT to_regclass('mmc.outbox_events') IS NOT NULL;")"
if [[ "$restored_tables" -lt 1 || "$outbox_table" != 't' ]]; then
  echo 'Restore proof failed: expected MMC tables and outbox_events.' >&2
  exit 1
fi
printf 'Backup/restore proof passed: %s MMC tables restored and outbox_events present.\n' "$restored_tables"
