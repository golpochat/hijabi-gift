# Runbook — deploy

Preferred production path: one Ubuntu VPS, deployed from git. Follow [`vps.md`](vps.md). Later deploys: `bash /opt/hijabi-gift/scripts/deploy.sh`.

## What to host

| Piece | VPS | Notes |
| --- | --- | --- |
| `apps/web` | Same VPS, behind Caddy | `NEXT_PUBLIC_API_URL=/api/v1`, `API_ORIGIN=http://127.0.0.1:4000`. Next rewrites `/api/v1` to the API. |
| `apps/api` | Same VPS | `node apps/api/dist/main.js`. Health: `/api/v1/health/ready`. |
| Worker | Same VPS, second process | `node apps/api/dist/worker.js`. Needs Redis. Cart expiry and abandoned-cart mail run here. |
| Postgres 16 | Docker on the VPS, localhost only | Run `prisma migrate deploy`. Never use the Docker desktop volume in production. |
| Redis 7 | Docker on the VPS, localhost only | BullMQ. |
| Images | `apps/web/public/products` until R2 / S3 `eu-west-1` | |

Split hosting (Vercel + a separate API host) is optional. The VPS runbook keeps web, API, worker, Postgres, and Redis together.

## Build

From the repo root:

```bash
pnpm install --frozen-lockfile
pnpm --filter "./packages/*" build
pnpm --filter @hijabigift/api exec prisma generate
pnpm --filter @hijabigift/api build
pnpm --filter @hijabigift/web build
```

On the VPS, apply migrations with:

```bash
pnpm --filter @hijabigift/api exec prisma migrate deploy
```

Docker (API):

```bash
docker build -f infra/docker/Dockerfile.api -t hijabi-gift-api .
```

## Production env (minimum)

- `NODE_ENV=production`
- `DATABASE_URL`, `REDIS_URL`
- `JWT_SECRET` (32+ random characters, not the example)
- `WEB_ORIGIN` (https storefront)
- `STRIPE_SECRET_KEY` (`sk_test_` on staging, `sk_live_` in production), `STRIPE_WEBHOOK_SECRET`
- `ALLOW_MOCK_PAYMENTS` unset or `false`
- `RESEND_API_KEY`, `EMAIL_FROM`
- Optional: `LEGAL_NAME`, `TRADER_ADDRESS`, `VAT_REGISTERED`, `VAT_NUMBER`
- `ALERT_WEBHOOK_URL` for Slack-compatible 5xx and job-failure posts
- WhatsApp + Square secrets if those channels are on
- `WHATSAPP_VERIFY_TOKEN` not `change-me`

The API and worker **exit on boot** if production secrets are placeholders or Stripe/Resend are missing. That is intentional.

Local `docker compose --profile stack` needs the same secrets (or it will not start). For HTTP on localhost only, set `ALLOW_HTTP_ORIGIN=true`.

## After deploy

1. `GET /api/v1/health/ready` must return database + redis up.
2. Place a test order on Stripe test mode against staging first.
3. Confirm order email, then live keys.
