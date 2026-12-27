#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
output_path="${1:-backups/mmc-$(date -u +%Y%m%dT%H%M%SZ).dump}"
mkdir -p "$(dirname "$output_path")"
pg_dump --format=custom --no-owner --file="$output_path" "$DATABASE_URL"
printf 'Database backup created: %s\n' "$output_path"
