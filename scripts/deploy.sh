#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

git fetch origin
git checkout main
git pull --ff-only

# Bash keeps running the script that started the deploy. After the pull,
# restart once so the ready-check from this release is the one that runs.
if [[ "${HIJABI_DEPLOY_REEXEC:-}" != "1" ]]; then
  exec env HIJABI_DEPLOY_REEXEC=1 bash "$ROOT/scripts/deploy.sh"
fi

pnpm install --frozen-lockfile
pnpm --filter "./packages/*" build
pnpm --filter @hijabigift/api exec prisma generate
node apps/api/prisma/link-client.cjs
pnpm --filter @hijabigift/api exec prisma migrate deploy
pnpm --filter @hijabigift/api build
pnpm --filter @hijabigift/web build

sudo systemctl restart hijabi-api hijabi-worker hijabi-web

if [[ -f "$ROOT/infra/Caddyfile" ]]; then
  sudo cp "$ROOT/infra/Caddyfile" /etc/caddy/Caddyfile
  sudo systemctl reload caddy
fi

echo "Waiting for the API to become ready..."
for _ in $(seq 1 30); do
  if systemctl is-active --quiet hijabi-api \
    && curl -fsS --connect-timeout 1 --max-time 3 http://127.0.0.1:4000/api/v1/health/ready >/dev/null 2>&1; then
    echo "Deployed $(git rev-parse --short HEAD). API is ready."
    exit 0
  fi
  sleep 1
done

echo "Deploy finished, but the API ready check did not pass." >&2
sudo systemctl --no-pager --full status hijabi-api hijabi-worker hijabi-web || true
exit 1
