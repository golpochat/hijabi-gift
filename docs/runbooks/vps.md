# Runbook — VPS deploy from git

Use this when the shop runs on one Ubuntu VPS. Deploy from GitHub, not by copying a laptop folder.

Target box: OVH VPS-2, 4 vCPU / 8 GB / 75 GB, **Europe** location (London, France, Germany, or Warsaw). Do not use Mumbai.

Repo: `https://github.com/golpochat/hijabi-gift.git`  
Current release to ship: `main`.

## What runs on the box

| Process | Bind | Command |
| --- | --- | --- |
| Caddy | `:80` / `:443` | HTTPS reverse proxy to Next.js |
| Next.js web | `127.0.0.1:3000` | `pnpm --filter @hijabigift/web start` |
| Nest API | `127.0.0.1:4000` | `node apps/api/dist/main.js` |
| Worker | none | `node apps/api/dist/worker.js` |
| Postgres 16 | `127.0.0.1:5435` | Docker Compose |
| Redis 7 | `127.0.0.1:6379` | Docker Compose |

The worker must stay up. Cart expiry, abandoned-cart mail, and low-stock scans run there.

## 1. First boot

SSH in as the default Ubuntu user, then:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl git ufw
```

Firewall: allow SSH, HTTP, HTTPS only.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

Install Node 20, pnpm 9, Docker, and Caddy.

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs docker.io docker-compose-v2
sudo corepack enable
sudo corepack prepare pnpm@9.15.0 --activate
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

## 2. Clone from git

```bash
sudo mkdir -p /opt/hijabi-gift
sudo chown "$USER":"$USER" /opt/hijabi-gift
git clone https://github.com/golpochat/hijabi-gift.git /opt/hijabi-gift
cd /opt/hijabi-gift
git checkout main
git pull --ff-only
```

Later deploys are `bash /opt/hijabi-gift/scripts/deploy.sh`. Do not `rsync` the Windows working tree.

## 3. Postgres and Redis

Edit `infra/docker/docker-compose.yml` **on the server only**:

- Change `POSTGRES_PASSWORD` from `hijabi` to a long random value.
- Bind published ports to localhost: `"127.0.0.1:5435:5432"` and `"127.0.0.1:6379:6379"`.

Then:

```bash
cd /opt/hijabi-gift
docker compose -f infra/docker/docker-compose.yml up -d postgres redis
docker compose -f infra/docker/docker-compose.yml ps
```

Do not start the Compose `stack` profile unless you also put production secrets in the environment. The host processes below are enough.

## 4. Production env

Copy `.env.example`. Keep secrets on the server. Never commit them.

`apps/api/.env`:

```bash
NODE_ENV=production
DATABASE_URL="postgresql://hijabi:YOUR_DB_PASSWORD@127.0.0.1:5435/hijabi_gift?schema=public"
REDIS_URL="redis://127.0.0.1:6379"
API_PORT=4000
JWT_SECRET="32+ random characters"
WEB_ORIGIN="https://hijabigift.com"
COOKIE_DOMAIN="hijabigift.com"
ALLOW_MOCK_PAYMENTS="false"
STRIPE_SECRET_KEY="sk_test_..."   # sk_live_ only after a successful test order
STRIPE_WEBHOOK_SECRET="whsec_..."
RESEND_API_KEY="re_..."
EMAIL_FROM="Hijabi Gift <info@hijabigift.com>"
EMAIL_REPLY_TO="info@hijabigift.com"
CONTACT_TO="hello@hijabigift.com"
```

`apps/web/.env.local` (needed at **build** time for `NEXT_PUBLIC_*`):

```bash
NEXT_PUBLIC_API_URL="/api/v1"
API_ORIGIN="http://127.0.0.1:4000"
NEXT_PUBLIC_SITE_URL="https://hijabigift.com"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
# NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=""
# NEXT_PUBLIC_BING_SITE_VERIFICATION=""
# NEXT_PUBLIC_GA_MEASUREMENT_ID=""
# NEXT_PUBLIC_META_PIXEL_ID=""
# NEXT_PUBLIC_TIKTOK_PIXEL_ID=""
# NEXT_PUBLIC_WHATSAPP_E164=""
```

Also set `API_ORIGIN` in the web process environment so `/api/v1` rewrites reach the API.

Leave `ALLOW_HTTP_ORIGIN` unset. Production refuses to boot without Stripe, Resend, a 32-character `JWT_SECRET`, and HTTPS `WEB_ORIGIN`.

## 5. Build and migrate

```bash
cd /opt/hijabi-gift
pnpm install --frozen-lockfile
pnpm --filter "./packages/*" build
pnpm --filter @hijabigift/api exec prisma generate
node apps/api/prisma/link-client.cjs
pnpm --filter @hijabigift/api exec prisma migrate deploy
pnpm --filter @hijabigift/api build
pnpm --filter @hijabigift/web build
```

Use `prisma migrate deploy` on the VPS. Do not run `pnpm db:migrate` (`prisma migrate dev`) in production. Do not run `pnpm db:seed` on the live database.

## 6. systemd

`/etc/systemd/system/hijabi-api.service`:

```ini
[Unit]
Description=Hijabi Gift API
After=network.target docker.service
Requires=docker.service

[Service]
Type=simple
WorkingDirectory=/opt/hijabi-gift/apps/api
Environment=NODE_ENV=production
EnvironmentFile=/opt/hijabi-gift/apps/api/.env
ExecStart=/usr/bin/node dist/main.js
Restart=always
User=ubuntu

[Install]
WantedBy=multi-user.target
```

`/etc/systemd/system/hijabi-worker.service`: same as the API unit, with `Description=Hijabi Gift worker` and `ExecStart=/usr/bin/node dist/worker.js`.

`/etc/systemd/system/hijabi-web.service`:

```ini
[Unit]
Description=Hijabi Gift web
After=network.target hijabi-api.service

[Service]
Type=simple
WorkingDirectory=/opt/hijabi-gift
Environment=NODE_ENV=production
Environment=API_ORIGIN=http://127.0.0.1:4000
EnvironmentFile=/opt/hijabi-gift/apps/web/.env.local
ExecStart=/usr/bin/pnpm --filter @hijabigift/web start
Restart=always
User=ubuntu

[Install]
WantedBy=multi-user.target
```

Replace `ubuntu` if the VPS user is different. Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now hijabi-api hijabi-worker hijabi-web
```

## 7. HTTPS and DNS

Point `hijabigift.com` and `www.hijabigift.com` A records at the VPS IPv4.

The same file lives in the repo at `infra/Caddyfile`. Copy it onto the box:

```bash
sudo cp /opt/hijabi-gift/infra/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

`www.hijabigift.com` must 308 or 301 to `https://hijabigift.com`. The Next app also redirects that host after the matching web build is deployed.

Caddy will request Let’s Encrypt certificates once DNS resolves.

Stripe webhook: `https://hijabigift.com/api/v1/webhooks/stripe`  
That path is rewritten to the API. Use the live endpoint secret in `STRIPE_WEBHOOK_SECRET`.

## 8. After deploy

1. `curl -sS https://hijabigift.com/api/v1/health/ready` must return database and redis up.
2. Open `https://hijabigift.com` and sign in.
3. Place a Stripe **test** order. Confirm the branded order email.
4. Confirm `systemctl is-active hijabi-worker` is `active`.
5. Switch Stripe to live keys only after that test succeeds.

## Later deploys

```bash
cd /opt/hijabi-gift
bash scripts/deploy.sh
```

The script pulls `main`, then restarts itself once so the ready check from that release is the one that waits for the API.

The deploy script copies `infra/Caddyfile` onto the box and reloads Caddy. A deploy that started from an older script still needs:

```bash
sudo cp /opt/hijabi-gift/infra/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## Backups

OVH weekly VPS backup is not enough on its own. Dump Postgres daily and copy the file off the VPS:

```bash
bash /opt/hijabi-gift/scripts/backup-postgres.sh
```

The script writes `/var/backups/hijabi-gift-YYYY-MM-DD.sql`. A file that stays on the same disk is not an off-box backup. Also keep `apps/api/uploads` if staff upload product photos there.
