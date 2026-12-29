#!/usr/bin/env bash
set -euo pipefail

max_pending_age_seconds="${OUTBOX_MAX_PENDING_AGE_SECONDS:-300}"
[[ "$max_pending_age_seconds" =~ ^[0-9]+$ ]] || { echo 'OUTBOX_MAX_PENDING_AGE_SECONDS must be an integer.' >&2; exit 1; }

if [[ -n "${MMC_DB_CONTAINER:-}" ]]; then
  psql_query() {
    docker exec "$MMC_DB_CONTAINER" psql -U "${POSTGRES_USER:-mmc}" -d "${POSTGRES_DB:-mmc}" -X -A -t -F '|' -v ON_ERROR_STOP=1 -c "$1"
  }
else
  : "${DATABASE_URL:?DATABASE_URL is required when MMC_DB_CONTAINER is not set}"
  psql_query() {
    psql "$DATABASE_URL" -X -A -t -F '|' -v ON_ERROR_STOP=1 -c "$1"
  }
fi

result="$(psql_query "
SELECT
  (SELECT count(*) FROM mmc.outbox_events WHERE status = 'DEAD'),
  (SELECT count(*) FROM mmc.outbox_events WHERE status = 'PENDING' AND created_at < now() - make_interval(secs => ${max_pending_age_seconds})),
  (SELECT count(*) FROM mmc.outbox_events WHERE status = 'PROCESSING' AND locked_at < now() - interval '5 minutes');
")"
IFS='|' read -r dead pending_old processing_stale <<<"$result"
echo "outbox dead=${dead:-0} pending_old=${pending_old:-0} processing_stale=${processing_stale:-0}"
if [[ "${dead:-0}" != 0 || "${pending_old:-0}" != 0 || "${processing_stale:-0}" != 0 ]]; then
  echo 'Outbox health check failed; investigate before declaring the release healthy.' >&2
  exit 1
fi
echo 'Outbox health check passed.'
