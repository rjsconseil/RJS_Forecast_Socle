---
titre: Évaluation SQL des 12 règles d’alerte et export OBS-01
chapeau: Comment PostgreSQL 17 évalue les dépassements de seuils, verrouille le cycle de vie des alertes, génère la pile OBS-01 et escalade vers EP_INC.
pieces: EP_SUP_alerts, FUNC_EP_SUP_evaluer_alertes, M_transitions, EP_INC_tickets
---

## Évaluation 100 % SQL (`FUNC_EP_SUP_evaluer_alertes`)

La fonction SQL **`FUNC_EP_SUP_evaluer_alertes(profil, jour)`** (`base-de-donnees/installation/exp-p2-moteur2.sql`), exposée via la lecture nommée **`epSupAlertesEval`** (`EP_res_SUP_evaluer_alertes`), croise en base quatre sources par produit cartésien `EP_EXP_instances × EP_SUP_metric_catalog` (filtré sur `enabled = true`) :

- Le dernier instantané `EP_SUP_snapshots` de l’instance (`DISTINCT ON ("instanceId")`) ;
- La dernière nuit `EP_MCO_nights` (pour calculer en SQL l’âge en heures et le nombre d’anomalies si absents de `rawMetrics`) ;
- Le dernier relevé `EP_PRF_sql_health` (pour `cacheHitPctX100` et `deadTuplesTotal`) ;
- Les seuils actifs (`warnThreshold`, `critThreshold`) et le comparateur (`gt`, `lt`, `eq`).

Le moteur SQL résout l’état (`ok | warning | critical`), le booléen `depassement`, la valeur mesurée `metricValue` et le `seuilFranchi` pour chaque série, et associe les **12 règles nommées officielles** (`RJSF-PE-02`) aux runbooks `I-01..I-12` :

| Règle d’alerte (`ruleCode`) | Métrique source | Axe | Runbook |
| --- | --- | --- | --- |
| `ForecastApiDown` | `rjs_mco_base_a_jour` (`= 0`) / `up == 0` | `mco`/`dispo` | `I-01` |
| `ForecastTauxErreurs5xxEleve` | `rjs_http_errors_5xx_total` | `dispo` | `I-02` |
| `ForecastInstanceDrainBloque` | `rjs_instance_draining` (`= 1`) | `dispo` | `I-03` |
| `ForecastAppelHorsChubDetecte` | `rjs_chub_hors_chub_rejected_total` (`> 0`) | `mco` | `I-04` |
| `ForecastRateLimitChubActif` | `rjs_chub_rate_limited_total` | `perf`/`mco` | `I-05` |
| `ForecastPgListenDeconnecte` | `rjs_pg_listen_connected` (`= 0`) | `dispo` | `I-06` |
| `ForecastLatenceHttpP95Elevee` | `rjs_http_request_duration_ms_p95` | `perf` | `I-09` |
| `ForecastPgPoolSature` | `rjs_pg_pool_waiting` (`> 0`) | `perf` | `I-09` |
| `ForecastThrashingCacheLru` | `rjs_store_evictions_total` | `perf` | `I-10` |
| `ForecastMemoireRssElevee` | `rjs_process_resident_memory_mb` | `perf` | `I-10` |
| `ForecastNuitEnRetardOuEchec` | `rjs_mco_nuit_age_heures` (`> 26 h / 36 h`) | `mco` | `I-11` |
| `ForecastIntegriteBaseAnomalie` | `rjs_mco_anomalies_total` (`> 0`) | `mco` | `I-12` |

## Cycle de vie verrouillé (`M_transitions`) et escalade idempotente

La colonne `EP_SUP_alerts.status` est gouvernée par `M_transitions` (`api/src/modules/exp/etats.mjs`) selon trois transitions licites uniques :

1. **`active → acknowledged`** : prise en compte manuelle (`CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER`) ou automatique lors d’une escalade en incident.
2. **`active → resolved`** : auto-résolution transactionnelle dès qu’une capture ultérieure ramène `depassement = false` (ou résolution manuelle).
3. **`acknowledged → resolved`** : clôture définitive après remédiation. L’état **`resolved` est terminal** (`SQLSTATE 23514` sur toute tentative de réouverture).

L’extension V2 **`CHUB.EXP.SUPERVISION.ALERTES.ESCALADER`** (`api/src/modules/exp/demandes-supervision-v2.mjs`) garantit une **escalade strictement idempotente** vers `EP_INC_tickets` :

- Si `alert.linkedTicketId` désigne déjà un incident existant, la commande marque `tx.unchanged = true` et retourne cet incident sans créer de doublon.
- Sinon, elle crée le ticket `INC-NNN` (gravité `P1` si alerte `critical`, sinon `P2`, titre `[ruleCode] summary`, reprise du `runbookCode`), inscrit `linkedTicketId` sur l’alerte et la passe de `active` à `acknowledged`.

## Export clé-en-main de la pile externe `OBS-01`

La demande `CHUB.EXP.SUPERVISION.CONFIG_EXPORTER` (`GET /api/exp/supervision/config-export`) invoque `genererConfigsMonitoring(instance, catalogue)` (`utilitaires-p2.mjs`) pour produire une enveloppe **`rjs-forecast-monitoring-config/1.0`** contenant trois artefacts synchronisés avec les seuils personnalisés du catalogue :

- **`prometheusYml`** : scrape jobs `rjs-forecast-api` (`15 s`), `rjs-mco-exporter` (`60 s`) et `blackbox-exporter` (`60 s` sur `/healthz` et `/api/health`).
- **`alertsForecastYml`** : les 12 règles PromQL réparties en 3 groupes (`disponibilite`, `performances`, `mco-et-securite`) injectant dynamiquement `p95Warn`, `rssWarnBytes`, `nightWarnH` et `rateLimitWarn`.
- **`grafanaDashboardJson`** : tableau de bord prêt à importer, enrichi depuis `deploy/grafana-dashboard-chub.json` avec le code d’instance.

:::attention Règle de sécurité zéro secret exporté
Le fichier `prometheus.yml` généré ne contient jamais la valeur de `SOCLE_METRICS_TOKEN` : il référence systématiquement `bearer_token_file: /run/secrets/socle_metrics_token`.
:::
