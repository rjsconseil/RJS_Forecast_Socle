---
titre: Modèle de données EP-MCO (6 tables) et objets JS
chapeau: Six tables `EP_MCO_*` dans `"Operations"` (`emn`, `emb`, `emr`, `ems`, `mco`, `run`), la garantie zéro-stockage de secret et les services `ep_mco_*` / `ops-mco`.
pieces: EP_MCO_nights, EP_MCO_backups, EP_MCO_rituals, EP_MCO_secret_rotations, EP_MCO_tasks, EP_MCO_runs
---
## Les 6 tables `"Operations"."EP_MCO_*"`

Quatre tables sont déclarées dans `api/src/modules/exp/schemas.mjs` (rattachées par `instanceId` à `EP_EXP_instances`) et deux tables dans `api/src/modules/exploitation/schemas.mjs` (`SCHEMAS_OPS_MCO`) :

| Table SQL (`"Operations"`) | Kind OM & Préfixe | Colonnes structurantes (`M_EXT_C_schema`) | Rôle exact |
| :--- | :--- | :--- | :--- |
| **`EP_MCO_nights`** (`PF-J2M-0713`) | `ep_mco_night` (`emn`) | `instanceId`, `ranAt`, `durationMs`, `nightState` (`ok\|anomalies\|echec`), `backupFile`, `backupBytes`, `restoreOk`, `checksCount`, `anomaliesCount`, `details` | Historique synchronisé depuis `api/data/nuit.json` (dédupliqué sur `ranAt\|backupFile`) |
| **`EP_MCO_backups`** (`PF-J2M-0712`) | `ep_mco_backup` (`emb`) | `instanceId`, `location` (`local\|external_disk\|s3`), `encrypted`, `fileName`, `sizeBytes`, `sha256`, `verifiedRestore`, `capturedAt`, `notes` | Preuve de conformité à la règle 3-2-1 et au RPO vérifié |
| **`EP_MCO_rituals`** (`PF-J2M-0714`) | `ep_mco_ritual` (`emr`) | `instanceId`, `code`, `cadence` (`quotidien\|hebdomadaire\|mensuel\|trimestriel`), `title`, `commandHint`, `owner`, `status` (`actif\|en_pause\|archive`), `lastDoneAt`, `nextDueAt`, `lastNote` | 6 rituels périodiques (`RIT-01..06`) avec calcul automatique de `nextDueAt` |
| **`EP_MCO_secret_rotations`** (`PF-J2M-0716`) | `ep_mco_secret_rotation` (`ems`) | `instanceId`, `secretCategory` (`SOCLE_AUTH_SECRET\|SOCLE_METRICS_TOKEN\|TLS_CERT\|PG_PASSWORD`), `rotatedAt`, `previousRemovedAt`, `nextDueAt`, `owner`, `notes` | Journal métadonnées de rotation **zéro-secret** et suivi double-secret 14 j |
| **`EP_MCO_tasks`** (`PF-J2M-0717`) | `ep_mco_task` (`mco`) | `programId`, `instanceId`, `sourceToolCode`, `code`, `title`, `category`, `cadence`, `commandHint`, `runbookCode`, `status` (`active\|pause\|archivee`), `autoOpenTicketOnFail`, `lastRunAt`, `lastOutcome`, `nextDueAt` | Catalogue des tâches planifiées de l’ordonnanceur `ops-mco` |
| **`EP_MCO_runs`** (`PF-J2M-0715`) | `ep_mco_run` (`run`) | `taskId` (`fk!:ep_mco_tasks`), `linkedTicketId`, `triggerMode` (`manuel\|planifie\|nuit`), `outcome` (`ok\|warning\|fail`), `durationMs`, `summary`, `details`, `ranAt` | Journal horodaté de chaque exécution planifiée, manuelle ou nocturne |

## Rituels initiaux (`RIT-01..06`) et discipline zéro-secret (double-secret 14 j)

À l’amorçage (`CHUB.EXP.INITIALISER`), `seed-exp.mjs` crée six rituels couvrant toute la cadence MCO : `RIT-01` (quotidien, `npm run nuit`), `RIT-02` (hebdomadaire, copie hors-site chiffrée `base:copier`), `RIT-03` (mensuel, `base:eprouver && base:verifier`), `RIT-04` (mensuel, `npm audit` + `sbom:generer --verifier`), `RIT-05` (mensuel, ménage contrôlé des bases `_avant_`/`_ecartee_`) et `RIT-06` (trimestriel, rotation `SOCLE_AUTH_SECRET` avec `SOCLE_AUTH_SECRET_PREVIOUS` sur 14 jours + banc volumétrie).

Les fonctions pures `prochaineEcheanceRituel` (`1/7/30/90` j) et `prochaineRotationSecret` (`90` j pour `SOCLE_AUTH_SECRET`, `SOCLE_METRICS_TOKEN`, `PG_PASSWORD` ; `60` j pour `TLS_CERT`) dans `api/src/modules/exp/utilitaires.mjs` planifient la prochaine échéance. Dans `noterRotationSecret` (`mco/index.mjs`) et `cloreRotationSecret` (`demandes-mco-v2.mjs`), un garde-fou rejette toute requête contenant `secret`, `secretValue` ou `value`. Tant que `previousRemovedAt` vaut `NULL`, la rotation est comptée dans `secretsEnAttenteRetrait` jusqu’à sa clôture explicite via `CHUB.EXP.MCO.SECRETS.CLORE_ROTATION`.

## Objets JavaScript `ep_mco_*` et `ops-mco`

- **`ep_mco_creerServiceMco`** (`api/src/modules/exp/mco/index.mjs`, `PF-J2A-0634`) : `lireEtatMco`, `synchroniserNuits`, `listerSauvegardes`, `enregistrerSauvegarde`, `listerRituels`, `acquitterRituel`, `listerSecrets`, `noterRotationSecret`.
- **`ep_mco_creerServiceMcoV2` & `ep_mco_routesMcoV2`** (`api/src/modules/exp/demandes-mco-v2.mjs`, `PF-J2A-0635..0636`) : expose `cloreRotationSecret` (`POST /api/exp/mco/secrets/rotations/:id/clore`) et complète les passerelles MCO/KB/Preuves de la Famille 2.
- **`ops-mco/index.mjs` & `ops-mco/ordonnanceur.mjs`** : implémente `avecVerrouConsultatifPg`, `creerOrdonnanceurMco` (timer Node `.unref()` pour ne jamais bloquer l’arrêt propre), `executerTacheMco`, `executerCommandeReelle`, `executerCycleOrdonnanceur`, `piloterOrdonnanceur` et `attacherTicketRun`.
