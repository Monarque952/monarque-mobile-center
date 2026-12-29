#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL is required and must target an isolated database}"
output_path="${1:-backups/mmc-$(date -u +%Y%m%dT%H%M%SZ).dump}"
mkdir -p "$(dirname "$output_path")"

pg_dump --format=custom --no-owner --file="$output_path" "$DATABASE_URL"
pg_restore --clean --if-exists --no-owner --dbname="$RESTORE_DATABASE_URL" "$output_path"

tables="$(psql "$RESTORE_DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname = 'mmc';")"
outbox="$(psql "$RESTORE_DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c "SELECT to_regclass('mmc.outbox_events') IS NOT NULL;")"
[[ "$tables" =~ ^[0-9]+$ && "$tables" -gt 0 && "$outbox" == 't' ]] || { echo 'Backup/restore drill failed.' >&2; exit 1; }
echo "Backup/restore drill passed: ${tables} MMC tables restored from ${output_path}."
