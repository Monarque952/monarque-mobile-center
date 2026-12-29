#!/usr/bin/env bash
set -euo pipefail

base_url="${1:-https://mmc.monarquegrp.com}"
base_url="${base_url%/}"

status() {
  curl --silent --show-error --output /dev/null --write-out '%{http_code}' --max-time 15 "$1"
}

assert_status() {
  local url="$1" expected="$2" actual
  actual="$(status "$url")"
  [[ "$actual" == "$expected" ]] || { echo "FAIL $url: expected $expected, got $actual" >&2; exit 1; }
  echo "PASS $url ($actual)"
}

assert_status "$base_url/health/live" 200
assert_status "$base_url/health/ready" 200
assert_status "$base_url/openapi.json" 404
assert_status "$base_url/health/metrics" 404

headers="$(curl --silent --show-error --dump-header - --output /dev/null --max-time 15 "$base_url/")"
grep -qi '^strict-transport-security:' <<<"$headers" || { echo 'FAIL missing HSTS header' >&2; exit 1; }
grep -qi '^x-content-type-options: nosniff' <<<"$headers" || { echo 'FAIL missing nosniff header' >&2; exit 1; }
grep -qi '^x-frame-options: DENY' <<<"$headers" || { echo 'FAIL missing frame protection header' >&2; exit 1; }
echo 'PASS required security headers'
