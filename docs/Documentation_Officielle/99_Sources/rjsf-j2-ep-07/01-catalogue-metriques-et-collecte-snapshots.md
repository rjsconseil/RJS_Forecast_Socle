---
titre: Catalogue des métriques et collecte des snapshots
chapeau: Les six tables EP_SUP_* dans Operations, le référentiel des 29 métriques Prometheus/PG17/MCO et la capture transactionnelle sans calcul métier JS.
pieces: EP_SUP_metric_catalog, EP_SUP_snapshots, EP_SUP_alerts, EP_SUP_probes, EP_SUP_slo_targets, EP_SUP_checks
---

## Les six tables `"Operations"` du domaine `EP_SUP`

Les données de supervision sont partitionnées par utilisateur et rattachées aux instances du parc (`EP_EXP_instances`) à travers six tables aux préfixes Object Management distincts :

| Table `"Operations"` | Préf. | Propriétaire | Rôle opérationnel |
| --- | --- | --- | --- |
| `EP_SUP_metric_catalog` | `esm` | `exp` (`supervision/`) | Référentiel des 29 métriques (`family`, `axis`, seuils `warn`/`crit`, comparateur, `runbookCode`) |
| `EP_SUP_snapshots` | `ess` | `exp` (`supervision/`) | Instantanés horodatés des compteurs HTTP, CHUB, SSE, LRU, PG et `rawMetrics` JSONB |
| `EP_SUP_alerts` | `esa` | `exp` (`supervision/`) | Alertes générées (`active → acknowledged → resolved`), lien `linkedTicketId` vers `EP_INC` |
| `EP_SUP_probes` | `esp` | `exp` (`supervision/`) | Historique des 5 sondes synthétiques (`httpStatus`, `latencyMs`, `ok`, `details`) |
| `EP_SUP_slo_targets` | `est` | `exp` (`supervision/`) | Cibles SLO uniques par instance (`availabilityPctX100`, `readP95Ms`, `writeP95Ms`, `maxNightAgeH`) |
| `EP_SUP_checks` | `sup` | `ops-mco` (Pool N2 `#1`) | Relevés de santé synthétique bi-moteur (`moteurPrincipalOk`, `moteurExploitationOk`, RSS, PG) |

La table `EP_SUP_checks` (`ops-mco`) offre un pouls rapide des deux moteurs dans l’ordonnanceur MCO, tandis que les cinq tables `EP_SUP_*` de la Suite Exploitation portent l’observabilité détaillée, les seuils configurables et les engagements SLO.

{{figure: pipelineSupervision | Pipeline de collecte et d’évaluation SQL de l’outil EP_SUP :: Fusion des métriques Node/CHUB, MCO et PG 17, archivage transactionnel et déclenchement des alertes sans calcul JS.}}

## Catalogue des 29 métriques Prometheus, PG 17 et MCO

L’amorçage idempotent `ep_sup_seederInitial` (`api/src/modules/exp/seed-exp-p2.mjs`) installe **29 séries normalisées** réparties en **4 familles** et **3 axes** (`perf | mco | dispo`), chacune dotée d’un comparateur (`gt | lt | eq`), de seuils `warnThreshold` / `critThreshold` ajustables via `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` (avec contrôle `expectedRevision`) et d’un lien direct vers l’un des 12 runbooks `I-01..I-12` :

| Famille (`family`) | Nb | Exemples de métriques clés | Axes & Runbooks |
| --- | --- | --- | --- |
| **`http_chub`** | 10 | `rjs_http_requests_total`, `errors_4xx/5xx`, `duration_ms_p50/p95/p99`, `chub_demandes`, `hors_chub_rejected`, `rate_limited` | `perf`, `dispo`, `mco` · `I-02`, `I-04`, `I-05`, `I-08`, `I-09` |
| **`process_lru`** | 9 | `rjs_sse_connections_active`, `instance_draining`, `process_uptime_seconds`, `resident_memory_mb`, `partitions_loaded/max`, `commits`, `retries`, `evictions` | `perf`, `dispo`, `mco` · `I-01`, `I-03`, `I-06`, `I-10` |
| **`postgresql`** | 7 | `rjs_pg_pool_total/idle/waiting`, `pg_pool_errors_total`, `pg_listen_connected`, `sql_dead_tuples`, `pg_cache_hit_pct` | `perf`, `dispo`, `mco` · `I-02`, `I-06`, `I-09`, `I-12` |
| **`mco`** | 3 | `rjs_mco_nuit_age_heures` (warn `26 h` / crit `36 h`), `rjs_mco_anomalies_total` (crit `> 0`), `rjs_mco_base_a_jour` (crit `= 0`) | `mco` · `I-01`, `I-11`, `I-12` |

## Capture transactionnelle unifiée (`capturerMetriques`)

Lorsque l’opérateur ou un automate invoque `CHUB.EXP.SUPERVISION.CAPTURER` (`POST /api/exp/supervision/capturer`), le service agrège trois sources en lecture seule :

1. Les compteurs temps réel du processus via `observabilite.metriquesLive()`.
2. L’état du travail de nuit et des contrôles via `collecterMetriquesMco()` (`scripts/exploitation/mco-metrics.mjs`).
3. La santé PostgreSQL 17 live via `observabilite.pgSante()`.

Dans une **unique transaction Object Management**, `construirePayloadSnapshot` assemble les 19 colonnes typées et le bloc `rawMetrics` JSONB dans `EP_SUP_snapshots`, enregistre conjointement un relevé `EP_PRF_sql_health` si `pgHealth` est disponible, puis relit immédiatement `epSupAlertesEval` dans le `SAVEPOINT` courant pour créer, aggraver ou auto-résoudre les alertes `EP_SUP_alerts`.
