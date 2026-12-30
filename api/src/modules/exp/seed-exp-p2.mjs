// Jeu de données initial idempotent de la Suite Exploitation Lot C (`exp`, EXP-P2) :
//   - Catalogue complet des 23+ métriques Prometheus natives + PG 17 + MCO (29 séries, 12 alertes RJSF-PE-02 §4.3,
//     runbooks I-01 à I-12) dans Operations."EP_SUP_metric_catalog" ;
//   - Cible SLO par défaut (`9990` = 99,90 %, 100 ms / 250 ms / 26 h) dans Operations."EP_SUP_slo_targets" ;
//   - 5 baselines officielles de référence (`RJSF-ME-03 §2`) dans Operations."EP_PRF_baselines".

export const EP_SUP_INITIAL = Object.freeze({
  sloDefaut: Object.freeze({
    availabilityPctX100: 9990,
    readP95Ms: 100,
    writeP95Ms: 250,
    maxNightAgeH: 26,
  }),

  /** 29 métriques (24 séries Prometheus natives HTTP/CHUB/Process/LRU/PG + 2 PG 17 + 3 MCO). */
  catalogueMetriques: Object.freeze([
    // Famille 1 — HTTP & Goulet CHUB
    { metricName: 'rjs_http_requests_total', family: 'http_chub', axis: 'perf', unit: 'req', warnThreshold: null, critThreshold: null, comparator: 'gt', runbookCode: 'I-04', enabled: true },
    { metricName: 'rjs_http_errors_4xx_total', family: 'http_chub', axis: 'dispo', unit: 'err', warnThreshold: 25, critThreshold: 100, comparator: 'gt', runbookCode: 'I-08', enabled: true },
    { metricName: 'rjs_http_errors_5xx_total', family: 'http_chub', axis: 'dispo', unit: 'err', warnThreshold: 1, critThreshold: 5, comparator: 'gt', runbookCode: 'I-02', enabled: true },
    { metricName: 'rjs_http_request_duration_ms_p50', family: 'http_chub', axis: 'perf', unit: 'ms', warnThreshold: 100, critThreshold: 250, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_http_request_duration_ms_p95', family: 'http_chub', axis: 'perf', unit: 'ms', warnThreshold: 250, critThreshold: 1000, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_http_request_duration_ms_p99', family: 'http_chub', axis: 'perf', unit: 'ms', warnThreshold: 500, critThreshold: 2000, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_chub_demandes_total', family: 'http_chub', axis: 'perf', unit: 'req', warnThreshold: null, critThreshold: null, comparator: 'gt', runbookCode: 'I-05', enabled: true },
    { metricName: 'rjs_chub_erreurs_total', family: 'http_chub', axis: 'dispo', unit: 'err', warnThreshold: 10, critThreshold: 50, comparator: 'gt', runbookCode: 'I-08', enabled: true },
    { metricName: 'rjs_chub_hors_chub_rejected_total', family: 'http_chub', axis: 'mco', unit: 'req', warnThreshold: 0, critThreshold: 20, comparator: 'gt', runbookCode: 'I-04', enabled: true },
    { metricName: 'rjs_chub_rate_limited_total', family: 'http_chub', axis: 'perf', unit: 'req', warnThreshold: 5, critThreshold: 50, comparator: 'gt', runbookCode: 'I-05', enabled: true },

    // Famille 2 — Processus Node, SSE & Cache LRU
    { metricName: 'rjs_sse_connections_active', family: 'process_lru', axis: 'dispo', unit: 'conn', warnThreshold: 700, critThreshold: 900, comparator: 'gt', runbookCode: 'I-06', enabled: true },
    { metricName: 'rjs_instance_draining', family: 'process_lru', axis: 'dispo', unit: 'etat', warnThreshold: 1, critThreshold: null, comparator: 'eq', runbookCode: 'I-03', enabled: true },
    { metricName: 'rjs_process_uptime_seconds', family: 'process_lru', axis: 'dispo', unit: 's', warnThreshold: null, critThreshold: null, comparator: 'lt', runbookCode: 'I-01', enabled: true },
    { metricName: 'rjs_process_resident_memory_mb', family: 'process_lru', axis: 'perf', unit: 'Mo', warnThreshold: 768, critThreshold: 1024, comparator: 'gt', runbookCode: 'I-10', enabled: true },
    { metricName: 'rjs_store_partitions_loaded', family: 'process_lru', axis: 'perf', unit: 'part', warnThreshold: 58, critThreshold: 64, comparator: 'gt', runbookCode: 'I-10', enabled: true },
    { metricName: 'rjs_store_partitions_max', family: 'process_lru', axis: 'mco', unit: 'part', warnThreshold: 16, critThreshold: 4, comparator: 'lt', runbookCode: 'I-10', enabled: true },
    { metricName: 'rjs_store_commits_total', family: 'process_lru', axis: 'perf', unit: 'tx', warnThreshold: null, critThreshold: null, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_store_retries_total', family: 'process_lru', axis: 'perf', unit: 'retry', warnThreshold: 10, critThreshold: 50, comparator: 'gt', runbookCode: 'I-06', enabled: true },
    { metricName: 'rjs_store_evictions_total', family: 'process_lru', axis: 'perf', unit: 'evict', warnThreshold: 50, critThreshold: 200, comparator: 'gt', runbookCode: 'I-10', enabled: true },

    // Famille 3 — PostgreSQL 17, Pool & LISTEN/NOTIFY
    { metricName: 'rjs_pg_pool_total', family: 'postgresql', axis: 'perf', unit: 'conn', warnThreshold: 10, critThreshold: 20, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_pg_pool_idle', family: 'postgresql', axis: 'perf', unit: 'conn', warnThreshold: null, critThreshold: null, comparator: 'lt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_pg_pool_waiting', family: 'postgresql', axis: 'perf', unit: 'conn', warnThreshold: 0, critThreshold: 5, comparator: 'gt', runbookCode: 'I-09', enabled: true },
    { metricName: 'rjs_pg_pool_errors_total', family: 'postgresql', axis: 'dispo', unit: 'err', warnThreshold: 0, critThreshold: 5, comparator: 'gt', runbookCode: 'I-02', enabled: true },
    { metricName: 'rjs_pg_listen_connected', family: 'postgresql', axis: 'dispo', unit: 'etat', warnThreshold: null, critThreshold: 0, comparator: 'eq', runbookCode: 'I-06', enabled: true },
    { metricName: 'rjs_sql_dead_tuples', family: 'postgresql', axis: 'mco', unit: 'tuples', warnThreshold: 50000, critThreshold: 200000, comparator: 'gt', runbookCode: 'I-12', enabled: true },
    { metricName: 'rjs_pg_cache_hit_pct', family: 'postgresql', axis: 'perf', unit: '%', warnThreshold: 99, critThreshold: 95, comparator: 'lt', runbookCode: 'I-09', enabled: true },

    // Famille 4 — MCO, Nuits & Intégrité
    { metricName: 'rjs_mco_nuit_age_heures', family: 'mco', axis: 'mco', unit: 'h', warnThreshold: 26, critThreshold: 36, comparator: 'gt', runbookCode: 'I-11', enabled: true },
    { metricName: 'rjs_mco_anomalies_total', family: 'mco', axis: 'mco', unit: 'anom', warnThreshold: null, critThreshold: 0, comparator: 'gt', runbookCode: 'I-12', enabled: true },
    { metricName: 'rjs_mco_base_a_jour', family: 'mco', axis: 'mco', unit: 'etat', warnThreshold: null, critThreshold: 0, comparator: 'eq', runbookCode: 'I-01', enabled: true },
  ]),

  /** 5 baselines officielles de performance (`RJSF-ME-03 §2`). */
  baselinesOfficielles: Object.freeze([
    {
      benchKind: 'volumetrie_10k',
      metricKey: 'ecriture_p50_centiemes_ms',
      referenceVal: 903,
      regressionPctLimit: 25,
      unit: '0,01 ms',
    },
    {
      benchKind: 'volumetrie_50k',
      metricKey: 'ecriture_p50_centiemes_ms',
      referenceVal: 1794,
      regressionPctLimit: 25,
      unit: '0,01 ms',
    },
    {
      benchKind: 'chub_bench',
      metricKey: 'ecriture_300_centiemes_ms',
      referenceVal: 403,
      regressionPctLimit: 25,
      unit: '0,01 ms',
    },
    {
      benchKind: 'charge_haute',
      metricKey: 'lectures_p50_centiemes_ms',
      referenceVal: 20400,
      regressionPctLimit: 25,
      unit: '0,01 ms',
    },
    {
      benchKind: 'build_budgets',
      metricKey: 'initial_js_gzip_kb',
      referenceVal: 197,
      regressionPctLimit: 12,
      unit: 'kB gzip',
    },
  ]),
});

/**
 * Peuple de façon strictement idempotente les référentiels EXP-P2 (catalogue 29 métriques,
 * objectif SLO par défaut et 5 baselines officielles) dans la transaction courante.
 */
export function ep_sup_seederInitial(tx, om, instanceId) {
  const existantesMetriques = new Set(om.list(tx.draft, 'ep_sup_metric_def').map((m) => m.metricName));
  const metricsCreees = [];
  for (const m of EP_SUP_INITIAL.catalogueMetriques) {
    if (existantesMetriques.has(m.metricName)) continue;
    om.create(tx, 'ep_sup_metric_def', { ...m });
    metricsCreees.push(m.metricName);
  }

  const sloCrees = [];
  if (instanceId) {
    const sloExistant = om.list(tx.draft, 'epSupSlo_target').find((s) => s.instanceId === instanceId);
    if (!sloExistant) {
      om.create(tx, 'epSupSlo_target', {
        instanceId,
        ...EP_SUP_INITIAL.sloDefaut,
      });
      sloCrees.push(instanceId);
    }
  }

  const existantesBaselines = new Set(om.list(tx.draft, 'ep_prf_baseline').map((b) => b.benchKind));
  const baselinesCreees = [];
  for (const b of EP_SUP_INITIAL.baselinesOfficielles) {
    if (existantesBaselines.has(b.benchKind)) continue;
    om.create(tx, 'ep_prf_baseline', { ...b });
    baselinesCreees.push(b.benchKind);
  }

  return {
    metricsAjoutees: metricsCreees.length,
    sloAjoute: sloCrees.length,
    baselinesAjoutees: baselinesCreees.length,
    modifie: metricsCreees.length > 0 || sloCrees.length > 0 || baselinesCreees.length > 0,
  };
}
