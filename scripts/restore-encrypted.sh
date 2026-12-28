#!/usr/bin/env bash
# Encrypted PostgreSQL restore script with elapsed timing against the 4-hour RTO target.
# Usage:
#   RESTORE_DATABASE_URL="postgres://..." BACKUP_ENCRYPTION_KEY="..." ./scripts/restore-encrypted.sh ./backups/jit_srs_YYYYMMDD_HHMMSS.dump.enc

set -euo pipefail

ENC_FILE="${1:?Path to .dump.enc file is required}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL is required}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required}"

START_SEC="$(date +%s)"
SUM_FILE="${ENC_FILE}.sha256"
TMP_DUMP="$(mktemp /tmp/jit_restore_XXXXXX.dump)"
trap 'rm -f "$TMP_DUMP"' EXIT

if [[ -f "$SUM_FILE" ]]; then
  sha256sum -c "$SUM_FILE"
fi

openssl enc -d -aes-256-cbc -pbkdf2 -in "$ENC_FILE" -out "$TMP_DUMP" -pass env:BACKUP_ENCRYPTION_KEY
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" "$TMP_DUMP"
npx prisma migrate deploy

ELAPSED="$(( $(date +%s) - START_SEC ))"
echo "Restore complete in ${ELAPSED}s (RTO target: <= 14400s / 4 hours)."
