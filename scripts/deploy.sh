#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

git fetch origin
git checkout main
git pull --ff-only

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

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS http://127.0.0.1:4000/api/v1/health/ready >/dev/null; then
    echo "Deployed $(git rev-parse --short HEAD). API is ready."
    exit 0
  fi
  sleep 2
done

echo "Deploy finished, but the API ready check did not pass." >&2
sudo systemctl --no-pager --full status hijabi-api hijabi-worker hijabi-web || true
exit 1
