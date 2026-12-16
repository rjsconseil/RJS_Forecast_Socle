#!/usr/bin/env bash
# Sauvegarde PostgreSQL compressée (format custom pg_dump -Fc) avec empreinte SHA-256 et rétention.
# Usage : SOCLE_PG_URL=postgres://... BACKUP_DIR=/var/backups/rjs-forecast RETENTION_DAYS=30 ./deploy/backup-pg.sh
set -euo pipefail

: "${SOCLE_PG_URL:?SOCLE_PG_URL est requis}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="${BACKUP_DIR}/rjs-forecast-${STAMP}.dump"

mkdir -p "${BACKUP_DIR}"
umask 077

pg_dump --format=custom --no-owner --no-privileges --file="${OUT}" "${SOCLE_PG_URL}"
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "${OUT}" > "${OUT}.sha256"
else
  shasum -a 256 "${OUT}" > "${OUT}.sha256"
fi

# Purge des sauvegardes au-delà de la rétention
find "${BACKUP_DIR}" -type f \( -name 'rjs-forecast-*.dump' -o -name 'rjs-forecast-*.dump.sha256' \) -mtime "+${RETENTION_DAYS}" -delete

echo "Sauvegarde créée : ${OUT}"
