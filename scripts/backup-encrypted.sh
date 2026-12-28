#!/usr/bin/env bash
# Daily encrypted PostgreSQL backup (AES-256-CBC via openssl + SHA-256 checksum)
# Usage:
#   DATABASE_URL="postgres://..." BACKUP_ENCRYPTION_KEY="strong-passphrase" ./scripts/backup-encrypted.sh [backup_dir] [retention_days]

set -euo pipefail

BACKUP_DIR="${1:-./backups}"
RETENTION_DAYS="${2:-30}"

: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY is required}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
DUMP_FILE="${BACKUP_DIR}/jit_srs_${TIMESTAMP}.dump"
ENC_FILE="${DUMP_FILE}.enc"
SUM_FILE="${ENC_FILE}.sha256"

pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$DUMP_FILE"
openssl enc -aes-256-cbc -pbkdf2 -salt -in "$DUMP_FILE" -out "$ENC_FILE" -pass env:BACKUP_ENCRYPTION_KEY
rm -f "$DUMP_FILE"
sha256sum "$ENC_FILE" > "$SUM_FILE"

echo "Encrypted backup created: ${ENC_FILE}"
echo "Checksum: ${SUM_FILE}"

# Optional off-site upload (set OFFSITE_DEST e.g. s3://my-bucket/jit-backups/)
if [[ -n "${OFFSITE_DEST:-}" ]] && command -v aws >/dev/null 2>&1; then
  aws s3 cp "$ENC_FILE" "${OFFSITE_DEST}"
  aws s3 cp "$SUM_FILE" "${OFFSITE_DEST}"
  echo "Uploaded to off-site destination: ${OFFSITE_DEST}"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f -name "jit_srs_*.dump.enc*" -mtime +"$RETENTION_DAYS" -print -delete
