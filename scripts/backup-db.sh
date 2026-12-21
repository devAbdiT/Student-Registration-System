#!/usr/bin/env bash
# Daily PostgreSQL backup script (Linux / macOS / CI)
# Usage:
#   DATABASE_URL="postgresql://user:pass@host:5432/jit_srs" ./scripts/backup-db.sh [backup_dir] [retention_days]

set -euo pipefail

BACKUP_DIR="${1:-./backups}"
RETENTION_DAYS="${2:-14}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump not found. Install postgresql-client." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
DUMP_FILE="${BACKUP_DIR}/jit_srs_${TIMESTAMP}.dump"
CHECKSUM_FILE="${DUMP_FILE}.sha256"

echo "Starting backup to ${DUMP_FILE} ..."
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$DUMP_FILE"
sha256sum "$DUMP_FILE" > "$CHECKSUM_FILE"

SIZE_BYTES="$(wc -c < "$DUMP_FILE" | tr -d ' ')"
echo "Backup complete: ${DUMP_FILE} (${SIZE_BYTES} bytes)"
echo "Checksum written to: ${CHECKSUM_FILE}"

# Prune backups older than retention_days
find "$BACKUP_DIR" -maxdepth 1 -type f -name "jit_srs_*.dump*" -mtime +"$RETENTION_DAYS" -print -delete
