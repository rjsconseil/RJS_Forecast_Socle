#!/usr/bin/env bash
# Restauration PostgreSQL vérifiée depuis un dump pg_dump -Fc.
# Usage : TARGET_PG_URL=postgres://... ./deploy/restore-pg.sh /chemin/rjs-forecast-YYYYMMDDTHHMMSSZ.dump
set -euo pipefail

: "${TARGET_PG_URL:?TARGET_PG_URL est requis (base cible dédiée)}"
DUMP="${1:?Indiquer le fichier .dump à restaurer}"
RACINE="$(cd "$(dirname "$0")/.." && pwd)"

if [ ! -f "${DUMP}" ]; then
  echo "Fichier introuvable : ${DUMP}" >&2
  exit 1
fi

if [ -f "${DUMP}.sha256" ]; then
  DUMP_DIR="$(cd "$(dirname "${DUMP}")" && pwd)"
  DUMP_BASENAME="$(basename "${DUMP}")"
  ATTENDU="$(awk '{print $1}' "${DUMP}.sha256")"
  if command -v sha256sum >/dev/null 2>&1; then
    REEL="$(sha256sum "${DUMP}" | awk '{print $1}')"
  else
    REEL="$(shasum -a 256 "${DUMP}" | awk '{print $1}')"
  fi
  if [ "${REEL}" != "${ATTENDU}" ]; then
    echo "Empreinte SHA-256 invalide pour ${DUMP_DIR}/${DUMP_BASENAME} (attendu ${ATTENDU}, lu ${REEL})" >&2
    exit 1
  fi
fi

PG_NUM="$(psql "${TARGET_PG_URL}" -Atc 'SHOW server_version_num')"
if [ "${PG_NUM}" -lt 170000 ] || [ "${FORCE_PG16_COMPAT:-0}" = "1" ]; then
  # Compatibilité pg_dump 17+ → serveur PostgreSQL 16 : filtre SET transaction_timeout (introduit en PG 17).
  pg_restore --clean --if-exists --no-owner --no-privileges -f - "${DUMP}" \
    | grep -v '^SET transaction_timeout = 0;$' \
    | psql --single-transaction -v ON_ERROR_STOP=1 -q "${TARGET_PG_URL}"
else
  pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname="${TARGET_PG_URL}" "${DUMP}"
fi
psql "${TARGET_PG_URL}" -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS tables_catalogue FROM "PARAM_tables"; SELECT count(*) AS partitions FROM "PARAM_partitions";'
node "${RACINE}/base-de-donnees/scripts/base.mjs" verifier --url "${TARGET_PG_URL}" >/dev/null
echo "Restauration vérifiée sur TARGET_PG_URL."
