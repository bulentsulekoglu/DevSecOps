#!/usr/bin/env bash
# Uc-to-uc tarayici testleri: gecici Postgres + kaynak koddan app + Playwright konteyneri.
# CI ve yerel ayni betigi kullanir (run-tests.sh deseniyle birebir).
set -euo pipefail

cd "$(dirname "$0")/.."

SUFFIX="${GITHUB_RUN_ID:-local}-$$"
NET="e2enet-$SUFFIX"
DB="e2edb-$SUFFIX"
APP="e2eapp-$SUFFIX"
PW_IMAGE="mcr.microsoft.com/playwright:v1.49.0-noble"
E2E_PASS="e2e-super-secret-1234"

cleanup() {
  docker rm -f "$APP" "$DB" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$NET" >/dev/null

docker run -d --rm --name "$DB" --network "$NET" --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test \
  postgres:16-alpine >/dev/null

ready=0
for _ in $(seq 1 90); do
  if docker logs "$DB" 2>&1 | grep 'ready to accept connections' >/dev/null; then
    ready=1
    break
  fi
  sleep 1
done
[ "$ready" = 1 ] || { echo "Test veritabani hazir olmadi" >&2; exit 1; }

APP_IMG="e2e-app-img"
docker build -q -t "$APP_IMG" ./app >/dev/null
docker run -d --rm --name "$APP" --network "$NET" \
  -e POSTGRES_HOST="$DB" -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test \
  -e ADMIN_USERNAME=admin -e ADMIN_PASSWORD="$E2E_PASS" \
  "$APP_IMG" >/dev/null

ready=0
for _ in $(seq 1 60); do
  if docker exec "$APP" python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
[ "$ready" = 1 ] || { echo "Uygulama saglik kontrolunden gecmedi" >&2; docker logs "$APP" 2>&1 | tail -20; exit 1; }

docker run --rm --network "$NET" \
  -u "$(id -u):$(id -g)" -e HOME=/tmp \
  -e E2E_BASE="http://$APP:8000" -e E2E_USER=admin -e E2E_PASS="$E2E_PASS" \
  -v "$PWD:/e2e" -w /e2e "$PW_IMAGE" \
  sh -c "npm ci --no-audit --no-fund --cache /tmp/.npm >/dev/null && npx playwright test"
