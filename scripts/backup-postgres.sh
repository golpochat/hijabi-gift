#!/usr/bin/env bash
set -euo pipefail

# Dump the live Postgres database on the VPS. Copy the file off the box afterwards.
# Example cron, as ubuntu:
#   15 2 * * * bash /opt/hijabi-gift/scripts/backup-postgres.sh

BACKUP_DIR="${BACKUP_DIR:-/var/backups}"
STAMP="$(date +%F)"
OUT="${BACKUP_DIR}/hijabi-gift-${STAMP}.sql"

mkdir -p "$BACKUP_DIR"
docker exec hijabi-gift-postgres pg_dump -U hijabi hijabi_gift > "$OUT"
echo "Wrote $OUT"
