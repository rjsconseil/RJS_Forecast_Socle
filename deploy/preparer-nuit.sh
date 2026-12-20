#!/usr/bin/env bash
# Préparation nocturne du cache des procédures de calcul (PROC_CL_lot, PROC_FN_lot, PROC_MB_lot, PROC_MP_lot) et nettoyage périodique.
# À planifier en heures creuses (cron / systemd timer / launchd) : fonctionne à chaud pendant que le site tourne.
# Usage : SOCLE_PG_URL=postgres://... RETENTION_DAYS=30 ./deploy/preparer-nuit.sh [AAAA-MM-JJ]
set -euo pipefail

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
JOUR="${1:-$(date +%Y-%m-%d)}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

cd "${RACINE}"
node base-de-donnees/scripts/base.mjs preparer --jour "${JOUR}"
node base-de-donnees/scripts/base.mjs nettoyer --retention-jours "${RETENTION_DAYS}"
