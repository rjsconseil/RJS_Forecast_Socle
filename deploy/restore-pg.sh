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

case "${DUMP}" in
  *.sql) echo "Ancienne sauvegarde .sql : la relire avec psql --single-transaction -v ON_ERROR_STOP=1 -f \"${DUMP}\" sur une base vide." >&2; exit 1 ;;
esac

if [ ! -f "${DUMP}.sha256" ]; then
  echo "Empreinte SHA-256 absente pour $DUMP" >&2
  exit 1
else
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

PG_NUM="$(psql -X "${TARGET_PG_URL}" -Atc 'SHOW server_version_num')"
TABLES="$(psql -X "${TARGET_PG_URL}" -Atc "SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')")"

# Restaure ce que désignent les options données, dans une seule transaction.
restaurer() {
  if [ "${PG_NUM}" -lt 170000 ] || [ "${FORCE_PG16_COMPAT:-0}" = "1" ]; then
    # Compatibilité pg_dump 17+ → serveur PostgreSQL 16 : filtre SET transaction_timeout (introduit en PG 17).
    # Ne jamais livrer à psql un flux tronqué si pg_restore échoue à mi-parcours.
    pg_restore "$@" --no-owner --no-privileges -f - "$DUMP" |
      awk '!filtre && /^SET transaction_timeout = 0;$/ {filtre=1; next} {print}' > "$TMP/restauration.sql"
    psql -X --single-transaction -v ON_ERROR_STOP=1 -q "$TARGET_PG_URL" -f "$TMP/restauration.sql"
  else
    pg_restore "$@" --no-owner --no-privileges --single-transaction --dbname="${TARGET_PG_URL}" "${DUMP}"
  fi
}
umask 077
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [ "${TABLES}" = "0" ]; then
  # Base vide : trois étapes (structure, données, index et liens). Chaque objet créé tient un verrou jusqu'à la fin de sa
  # transaction ; en une seule, les verrous d'un serveur PostgreSQL réglé d'origine ne suffisent plus.
  for etape in pre-data data post-data; do
    if ! restaurer --section="${etape}"; then
      echo "Restauration interrompue (étape ${etape}) : cette base est incomplète. La supprimer, puis recommencer dans une base vide." >&2
      exit 1
    fi
  done
else
  # Base déjà remplie : remplacement en une seule transaction. Au moindre échec, elle garde son contenu.
  if ! restaurer --clean --if-exists; then
    echo "Rien n'a été remplacé. Si PostgreSQL parle de « max_locks_per_transaction », restaurer plutôt dans une base neuve et vide." >&2
    exit 1
  fi
fi
psql -X "${TARGET_PG_URL}" -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS tables_catalogue FROM "M_tables"; SELECT count(*) AS partitions FROM "M_partitions";'
if ! node "${RACINE}/base-de-donnees/scripts/base.mjs" verifier --url "${TARGET_PG_URL}" >/dev/null; then
  echo "Données restaurées, mais cette base ne correspond pas aux scripts d'installation du dépôt (sauvegarde d'une autre version ?)." >&2
  echo "Avant de l'ouvrir avec le site : npm run base:mettre-a-jour -- --url <adresse de cette base>" >&2
  exit 1
fi
echo "Restauration vérifiée sur TARGET_PG_URL."
