#!/usr/bin/env bash
# Sauvegarde PostgreSQL compressée (format custom pg_dump -Fc) avec empreinte SHA-256 et rétention.
# Usage : SOCLE_PG_URL=postgres://... BACKUP_DIR=/var/backups/rjs-forecast RETENTION_DAYS=30 ./deploy/backup-pg.sh
set -euo pipefail

: "${SOCLE_PG_URL:?SOCLE_PG_URL est requis}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || { echo "Rétention invalide" >&2; exit 1; }
umask 077
mkdir -p "${BACKUP_DIR}"
TMP="$(mktemp -d "${BACKUP_DIR}/.sauvegarde.XXXXXXXX")"
trap 'rm -rf "$TMP"' EXIT
NOM="rjs-forecast-${STAMP}-${TMP##*.}.dump"
OUT="${BACKUP_DIR}/${NOM}"
pg_dump --format=custom --no-owner --no-privileges --file="$TMP/$NOM" "${SOCLE_PG_URL}"
(
  cd "$TMP"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$NOM" > "$NOM.sha256"
  else
    shasum -a 256 "$NOM" > "$NOM.sha256"
  fi
)
mv "$TMP/$NOM.sha256" "$OUT.sha256"
mv "$TMP/$NOM" "$OUT"

# Purge des sauvegardes au-delà de la rétention
find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name 'rjs-forecast-*.dump' -o -name 'rjs-forecast-*.dump.sha256' \) -mtime "+${RETENTION_DAYS}" -delete

echo "Sauvegarde créée : ${OUT}"
