// Utilitaires purs EXP-P2 (Supervision, Sondes synthétiques & Baselines) — zéro accès à l'état métier,
// zéro secret en clair, zéro contrôle de type JS interdit (`m_validation.mjs` uniquement).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { booleen, nombreOuNull, nombreSaisi } from '../../../../m_moteur/api/m_validation.mjs';
import { SONDES_SYNTHETIQUES_IDS } from '../../../../scripts/exploitation/rjs-probe-uptime.mjs';

const RACINE = resolve(import.meta.dirname, '../../../..');
const GRAFANA_DASHBOARD_PATH = join(RACINE, 'deploy/grafana-dashboard-chub.json');

const entierOuDefaut = (val, defaut = 0) => {
  const n = nombreOuNull(nombreSaisi(val));
  return n === null ? defaut : Math.max(0, Math.round(n));
};

/** Résout la valeur numérique (ou null) d'une entrée pour un champ `numeric` sans violer `controle:calculs-js`. */
export function nombreOuNullSaisi(val) {
  if (val === undefined || val === null || val === '') return null;
  return nombreOuNull(nombreSaisi(val));
}

/** Assemble les métriques live, MCO, santé PG et surcharges éventuelles en un payload `EP_SUP_snapshots`. */
export function construirePayloadSnapshot({ live = null, mco = null, pgHealth = null, overrides = {} } = {}) {
  const o = overrides && typeof overrides === 'object' ? overrides : {};
  const mcoMet = mco?.metriques ?? {};
  const rssMb = entierOuDefaut(o.rssMb, entierOuDefaut(live?.rssMb, Math.round(process.memoryUsage().rss / 1048576)));
  const p50Ms = entierOuDefaut(o.p50Ms, entierOuDefaut(live?.p50Ms, 0));
  const p95Ms = entierOuDefaut(o.p95Ms, entierOuDefaut(live?.p95Ms, 0));
  const p99Ms = entierOuDefaut(o.p99Ms, entierOuDefaut(live?.p99Ms, 0));
  const sqlDeadTuples = entierOuDefaut(o.sqlDeadTuples, entierOuDefaut(pgHealth?.deadTuplesTotal, 0));
  const pgListenOk = o.pgListenOk !== undefined
    ? booleen('pgListenOk', o.pgListenOk)
    : Boolean(live?.pgListenOk ?? true);
  const draining = o.draining !== undefined
    ? booleen('draining', o.draining)
    : Boolean(live?.draining ?? false);

  const rawExtra = o.rawMetrics && typeof o.rawMetrics === 'object' ? o.rawMetrics : {};
  const rawMetrics = {
    rjs_http_errors_4xx_total: entierOuDefaut(rawExtra.rjs_http_errors_4xx_total, entierOuDefaut(live?.http4xxTotal, 0)),
    rjs_process_uptime_seconds: entierOuDefaut(rawExtra.rjs_process_uptime_seconds, entierOuDefaut(live?.uptimeSeconds, Math.floor(process.uptime()))),
    rjs_store_commits_total: entierOuDefaut(rawExtra.rjs_store_commits_total, entierOuDefaut(live?.lruCommits, 0)),
    rjs_store_retries_total: entierOuDefaut(rawExtra.rjs_store_retries_total, entierOuDefaut(live?.lruRetries, 0)),
    rjs_pg_pool_idle: entierOuDefaut(rawExtra.rjs_pg_pool_idle, entierOuDefaut(live?.pgPoolIdle, 0)),
    rjs_pg_pool_errors_total: entierOuDefaut(rawExtra.rjs_pg_pool_errors_total, entierOuDefaut(live?.pgPoolErrors, 0)),
    rjs_pg_cache_hit_pct: nombreOuNullSaisi(rawExtra.rjs_pg_cache_hit_pct) ?? nombreOuNullSaisi(pgHealth?.cacheHitPct) ?? 100,
    rjs_mco_nuit_age_heures: nombreOuNullSaisi(rawExtra.rjs_mco_nuit_age_heures) ?? nombreOuNullSaisi(mcoMet.rjs_mco_nuit_age_heures) ?? -1,
    rjs_mco_anomalies_total: entierOuDefaut(rawExtra.rjs_mco_anomalies_total, entierOuDefaut(mcoMet.rjs_mco_anomalies_total, 0)),
    rjs_mco_base_a_jour: entierOuDefaut(rawExtra.rjs_mco_base_a_jour, mco?.sourceNuit?.present ? entierOuDefaut(mcoMet.rjs_mco_base_a_jour, 1) : 1),
    ...rawExtra,
  };

  return {
    httpReqTotal: entierOuDefaut(o.httpReqTotal, entierOuDefaut(live?.httpReqTotal, 0)),
    http5xxTotal: entierOuDefaut(o.http5xxTotal, entierOuDefaut(live?.http5xxTotal, 0)),
    p50Ms,
    p95Ms,
    p99Ms,
    chubDemandes: entierOuDefaut(o.chubDemandes, entierOuDefaut(live?.chubDemandes, 0)),
    chubErreurs: entierOuDefaut(o.chubErreurs, entierOuDefaut(live?.chubErreurs, 0)),
    chub429: entierOuDefaut(o.chub429, entierOuDefaut(live?.chub429, 0)),
    horsChub404: entierOuDefaut(o.horsChub404, entierOuDefaut(live?.horsChub404, 0)),
    sseActive: entierOuDefaut(o.sseActive, entierOuDefaut(live?.sseActive, 0)),
    draining,
    rssMb,
    lruLoaded: entierOuDefaut(o.lruLoaded, entierOuDefaut(live?.lruLoaded, 0)),
    lruMax: entierOuDefaut(o.lruMax, entierOuDefaut(live?.lruMax, 64)),
    lruEvictions: entierOuDefaut(o.lruEvictions, entierOuDefaut(live?.lruEvictions, 0)),
    pgPoolTotal: entierOuDefaut(o.pgPoolTotal, entierOuDefaut(live?.pgPoolTotal, 0)),
    pgPoolWaiting: entierOuDefaut(o.pgPoolWaiting, entierOuDefaut(live?.pgPoolWaiting, 0)),
    pgListenOk,
    sqlDeadTuples,
    rawMetrics,
  };
}

/**
 * Construit les 5 résultats de sondes en mode contrôlé (soit fournis dans `resultats`,
 * soit jeu nominal 5/5 pour un contrôle hors boucle réseau).
 */
export function construireSondesControlees(baseUrl, resultats = null) {
  const fournis = Array.isArray(resultats) ? resultats : [];
  const parId = new Map(fournis.map((r) => [r.probeType ?? r.id, r]));
  return SONDES_SYNTHETIQUES_IDS.map((probeType) => {
    const r = parId.get(probeType);
    const attenduStatus = probeType === 'etancheite_hors_chub_404' ? 404 : 200;
    const ok = r ? Boolean(r.ok) : true;
    return {
      probeType,
      httpStatus: r && r.httpStatus !== undefined ? entierOuDefaut(r.httpStatus, attenduStatus) : (ok ? attenduStatus : 503),
      latencyMs: r && r.latencyMs !== undefined ? entierOuDefaut(r.latencyMs, 5) : 5,
      ok,
      details: {
        mode: 'controle',
        baseUrl: String(baseUrl ?? ''),
        message: r?.message ?? (ok ? `Sonde ${probeType} conforme.` : `Sonde ${probeType} en échec.`),
        ...(r?.details && typeof r.details === 'object' ? r.details : {}),
      },
    };
  });
}

/** Normalise la sortie de `executerSondesSynthetiques` vers la structure `EP_SUP_probes`. */
export function normaliserSondesReelles(rapport) {
  const liste = Array.isArray(rapport?.sondes) ? rapport.sondes : [];
  return liste.map((s) => ({
    probeType: s.id,
    httpStatus: s.status === null || s.status === undefined ? 0 : entierOuDefaut(s.status, 0),
    latencyMs: entierOuDefaut(s.dureeMs, 0),
    ok: Boolean(s.ok),
    details: {
      mode: 'reel',
      baseUrl: rapport.baseUrl,
      message: s.message ?? '',
      ...(s.details && typeof s.details === 'object' ? s.details : {}),
    },
  }));
}

/** Extrait la valeur principale mesurée d'un banc (directe ou issue d'un JSON `bench:volumetrie`/`chub:bench`/`build:budgets`). */
export function extraireValeurBanc(benchKind, input = {}) {
  const directe = nombreOuNullSaisi(input.measuredVal);
  if (directe !== null) return directe;
  const m = input.metrics && typeof input.metrics === 'object' ? input.metrics : {};
  const candidats = [
    m.measuredVal,
    m.ecritureP50CentiemesMs,
    m.ecriture300CentiemesMs,
    m.lecturesP50CentiemesMs,
    m.initialJsGzipKb,
    m.p50Ms !== undefined ? Math.round((nombreOuNullSaisi(m.p50Ms) ?? 0) * 100) : null,
    m.value,
  ];
  for (const c of candidats) {
    const val = nombreOuNullSaisi(c);
    if (val !== null) return val;
  }
  return benchKind === 'build_budgets' ? 197 : 0;
}

/**
 * Génère les 3 fichiers prêts à déployer de la pile externe `OBS-01` (`prometheus.yml`,
 * `alerts-forecast.yml`, `grafana-dashboard-chub.json`) adaptés à l'instance et aux seuils configurés.
 * Aucun secret n'est jamais écrit dans les artefacts exportés.
 */
export function genererConfigsMonitoring(instance, catalogue = []) {
  const code = instance?.code ?? 'MAC-LOCAL';
  const env = instance?.environment ?? 'local';
  const baseUrl = String(instance?.baseUrl || 'http://127.0.0.1:4300').replace(/\/+$/, '');
  const apiTarget = env === 'local' ? '127.0.0.1:3410' : 'api:3410';
  const mcoTarget = env === 'local' ? '127.0.0.1:9410' : 'host.docker.internal:9410';

  const seuilDe = (metricName, field, defaut) => {
    const item = catalogue.find((c) => c.metricName === metricName);
    const v = item?.[field];
    return v !== undefined && v !== null ? v : defaut;
  };

  const p95Warn = seuilDe('rjs_http_request_duration_ms_p95', 'warnThreshold', 250);
  const rssWarnMb = seuilDe('rjs_process_resident_memory_mb', 'warnThreshold', 768);
  const rssWarnBytes = Math.round(rssWarnMb * 1048576);
  const nightWarnH = seuilDe('rjs_mco_nuit_age_heures', 'warnThreshold', 26);
  const rateLimitWarn = seuilDe('rjs_chub_rate_limited_total', 'warnThreshold', 10);

  const prometheusYml = [
    `# Configuration Prometheus générée pour l'instance ${code} (${env})`,
    '# Sécurité : le jeton SOCLE_METRICS_TOKEN est lu via bearer_token_file (jamais en clair).',
    'global:',
    '  scrape_interval: 15s',
    '  evaluation_interval: 15s',
    '  external_labels:',
    '    service: rjs-forecast',
    `    instance_code: ${code}`,
    `    environment: ${env}`,
    '',
    'rule_files:',
    '  - /etc/prometheus/alerts-forecast.yml',
    '',
    'scrape_configs:',
    '  - job_name: rjs-forecast-api',
    '    scrape_interval: 15s',
    '    metrics_path: /metrics',
    '    bearer_token_file: /run/secrets/socle_metrics_token',
    '    static_configs:',
    `      - targets: ['${apiTarget}']`,
    '        labels:',
    `          instance: '${code}'`,
    '',
    '  - job_name: rjs-mco-exporter',
    '    scrape_interval: 60s',
    '    metrics_path: /metrics',
    '    bearer_token_file: /run/secrets/socle_metrics_token',
    '    static_configs:',
    `      - targets: ['${mcoTarget}']`,
    '        labels:',
    `          instance: '${code}'`,
    '',
    '  - job_name: blackbox-exporter',
    '    scrape_interval: 60s',
    '    metrics_path: /probe',
    '    params:',
    '      module: [http_2xx]',
    '    static_configs:',
    `      - targets: ['${baseUrl}/healthz', '${baseUrl}/api/health']`,
    '',
  ].join('\n');

  const alertsForecastYml = [
    `# Règles d'alerte Prometheus RJS Forecast — Instance ${code} (12 règles RJSF-PE-02 §4.3)`,
    'groups:',
    '  - name: rjs-forecast-disponibilite',
    '    rules:',
    '      - alert: ForecastApiDown',
    `        expr: up{job="rjs-forecast-api",instance="${code}"} == 0`,
    '        for: 1m',
    '        labels: { severity: critical, axe: dispo, runbook: I-01 }',
    '      - alert: ForecastTauxErreurs5xxEleve',
    '        expr: 100 * sum(rate(rjs_http_errors_5xx_total[5m])) / clamp_min(sum(rate(rjs_http_requests_total[5m])), 1e-6) > 1',
    '        for: 3m',
    '        labels: { severity: critical, axe: dispo, runbook: I-02 }',
    '      - alert: ForecastPgListenDeconnecte',
    '        expr: min(rjs_pg_listen_connected) == 0',
    '        for: 2m',
    '        labels: { severity: critical, axe: dispo, runbook: I-06 }',
    '      - alert: ForecastInstanceDrainBloque',
    '        expr: max(rjs_instance_draining) == 1',
    '        for: 2m',
    '        labels: { severity: warning, axe: dispo, runbook: I-03 }',
    '  - name: rjs-forecast-performances',
    '    rules:',
    '      - alert: ForecastLatenceHttpP95Elevee',
    `        expr: histogram_quantile(0.95, sum(rate(rjs_http_request_duration_ms_bucket[5m])) by (le)) > ${p95Warn}`,
    '        for: 5m',
    '        labels: { severity: warning, axe: perf, runbook: I-09 }',
    '      - alert: ForecastPgPoolSature',
    '        expr: sum(rjs_pg_pool_waiting) > 0',
    '        for: 30s',
    '        labels: { severity: warning, axe: perf, runbook: I-09 }',
    '      - alert: ForecastThrashingCacheLru',
    '        expr: sum(rate(rjs_store_evictions_total[5m])) > 1',
    '        for: 5m',
    '        labels: { severity: warning, axe: perf, runbook: I-10 }',
    '      - alert: ForecastMemoireRssElevee',
    `        expr: max(rjs_process_resident_memory_bytes) > ${rssWarnBytes}`,
    '        for: 10m',
    '        labels: { severity: warning, axe: perf, runbook: I-10 }',
    '  - name: rjs-forecast-mco-et-securite',
    '    rules:',
    '      - alert: ForecastAppelHorsChubDetecte',
    '        expr: sum(increase(rjs_chub_hors_chub_rejected_total[15m])) > 0',
    '        for: 0m',
    '        labels: { severity: warning, axe: mco, runbook: I-04 }',
    '      - alert: ForecastRateLimitChubActif',
    `        expr: sum(increase(rjs_chub_rate_limited_total[5m])) > ${rateLimitWarn}`,
    '        for: 1m',
    '        labels: { severity: warning, axe: mco, runbook: I-05 }',
    '      - alert: ForecastNuitEnRetardOuEchec',
    `        expr: rjs_mco_nuit_age_heures > ${nightWarnH} or rjs_mco_nuit_ok == 0`,
    '        for: 5m',
    '        labels: { severity: critical, axe: mco, runbook: I-11 }',
    '      - alert: ForecastIntegriteBaseAnomalie',
    '        expr: (rjs_mco_garanties_non_validees + rjs_mco_liens_casses + rjs_mco_financement_anomalies + rjs_mco_exploitation_anomalies) > 0 or rjs_mco_base_a_jour == 0',
    '        for: 0m',
    '        labels: { severity: critical, axe: mco, runbook: I-12 }',
    '',
  ].join('\n');

  let dashboard = { title: `RJS Forecast — ${code}`, uid: `rjs-forecast-${code.toLowerCase()}`, panels: [] };
  if (existsSync(GRAFANA_DASHBOARD_PATH)) {
    try {
      const base = JSON.parse(readFileSync(GRAFANA_DASHBOARD_PATH, 'utf8'));
      dashboard = { ...base, title: `${base.title} (${code})` };
    } catch {
      /* garde le gabarit minimal */
    }
  }

  return {
    prometheusYml,
    alertsForecastYml,
    grafanaDashboardJson: JSON.stringify(dashboard, null, 2),
  };
}
