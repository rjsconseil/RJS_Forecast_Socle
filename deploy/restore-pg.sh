#!/usr/bin/env bash
# Restauration PostgreSQL vérifiée depuis un dump pg_dump -Fc.
# Usage : TARGET_PG_URL=postgres://... ./deploy/restore-pg.sh /chemin/rjs-forecast-YYYYMMDDTHHMMSSZ.dump
set -euo pipefail

: "${TARGET_PG_URL:?TARGET_PG_URL est requis (base cible dédiée)}"
DUMP="${1:?Indiquer le fichier .dump à restaurer}"

if [ ! -f "${DUMP}" ]; then
  echo "Fichier introuvable : ${DUMP}" >&2
  exit 1
fi

if [ -f "${DUMP}.sha256" ]; then
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${DUMP}.sha256"
  else
    shasum -a 256 -c "${DUMP}.sha256"
  fi
fi

pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname="${TARGET_PG_URL}" "${DUMP}"
psql "${TARGET_PG_URL}" -c 'SELECT count(*) AS tables_metier FROM "SY_tables"; SELECT count(*) AS partitions FROM "SY_partitions";'
echo "Restauration vérifiée sur TARGET_PG_URL."
