// Observabilité production (Palier 4A + enrichissement additif OBS-03) :
// - propagation W3C Trace Context (`traceparent: 00-<32hex>-<16hex>-01`)
// - exposition Prometheus (`GET /metrics`, format text/plain; version=0.0.4) sans dépendance externe.
import { randomBytes } from 'node:crypto';

const TRACEPARENT_RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;
const BUCKETS = [10, 50, 100, 250, 500, 1000, 5000];

/** Les 8 domaines principaux CHUB retenus pour borner la cardinalité Prometheus (`autre` pour le reste). */
export const CHUB_DOMAINES_PRINCIPAUX = Object.freeze([
  'session',
  'administration',
  'noyau',
  'operations',
  'patrimoine',
  'financement',
  'programme',
  'exploitation',
]);

const DOMAINES_SET = new Set(CHUB_DOMAINES_PRINCIPAUX);
/** @type {Readonly<Record<string, string>>} */
const DOMAINES_ALIASES = Object.freeze({
  profils: 'session',
  interface: 'session',
  'temps-reel': 'session',
  admin: 'administration',
  reglages: 'administration',
  inspection: 'administration',
  navigation: 'administration',
  projets: 'noyau',
  cycle: 'noyau',
  calendrier: 'noyau',
  mouvements: 'operations',
  pilotage: 'operations',
  postes: 'operations',
  cloture: 'operations',
  composition: 'operations',
  budget: 'operations',
  'budget-mw': 'operations',
  'patrimoine-mw': 'patrimoine',
  financer: 'financement',
});

const EFFETS_SET = new Set(['lecture', 'apercu', 'mutation', 'flux', 'telechargement']);

/** Normalise un domaine CHUB vers l'un des 8 domaines principaux ou `'autre'` (cardinalité bornée). */
export function normaliserDomaineChub(domaine) {
  const raw = String(domaine ?? '').trim().toLowerCase();
  if (!raw) return 'autre';
  if (DOMAINES_SET.has(raw)) return raw;
  if (Object.hasOwn(DOMAINES_ALIASES, raw)) return DOMAINES_ALIASES[raw];
  if (raw.startsWith('programme-')) return 'programme';
  if (raw.startsWith('exploitation-') || raw.startsWith('exp-')) return 'exploitation';
  return 'autre';
}

/** Normalise un effet CHUB vers la liste fermée des effets ou `'autre'`. */
export function normaliserEffetChub(effet) {
  const raw = String(effet ?? '').trim().toLowerCase();
  return EFFETS_SET.has(raw) ? raw : 'autre';
}

export function resolveTrace(headerValue) {
  const m = TRACEPARENT_RE.exec(String(headerValue ?? '').trim());
  const traceId = (m && !/^0+$/.test(m[1])) ? m[1].toLowerCase() : randomBytes(16).toString('hex');
  const spanId = randomBytes(8).toString('hex');
  const flags = m ? m[3].toLowerCase() : '01';
  return { traceId, spanId, traceparent: `00-${traceId}-${spanId}-${flags}` };
}

export function createMetricsCollector() {
  const counts = new Array(BUCKETS.length + 1).fill(0);
  let sumMs = 0;
  let total = 0;
  /** @type {Map<string, { domaine: string, effet: string, counts: number[], sumMs: number, total: number }>} */
  const chubHistograms = new Map();
  const relectures = { cible: 0, complet: 0 };

  const quantileMs = (q) => {
    if (total <= 0) return 0;
    const rank = total * q;
    let prevBound = 0;
    let prevCount = 0;
    for (let i = 0; i < BUCKETS.length; i += 1) {
      const c = counts[i];
      if (c >= rank) {
        const span = Math.max(1, c - prevCount);
        const ratio = Math.max(0, Math.min(1, (rank - prevCount) / span));
        return Math.round(prevBound + (BUCKETS[i] - prevBound) * ratio);
      }
      prevBound = BUCKETS[i];
      prevCount = c;
    }
    return BUCKETS[BUCKETS.length - 1];
  };

  return {
    snapshot() {
      return {
        total,
        sumMs: Math.round(sumMs * 100) / 100,
        buckets: [...BUCKETS],
        counts: [...counts],
        p50Ms: quantileMs(0.5),
        p95Ms: quantileMs(0.95),
        p99Ms: quantileMs(0.99),
      };
    },
    observe(durationMs) {
      const ms = Math.max(0, Number(durationMs) || 0);
      total += 1;
      sumMs += ms;
      for (let i = 0; i < BUCKETS.length; i += 1) {
        if (ms <= BUCKETS[i]) counts[i] += 1;
      }
      counts[BUCKETS.length] += 1;
    },
    /** Enregistre une latence CHUB par domaine normalisé (8 principaux ou `'autre'`) et effet (OBS-03). */
    observeChub(domaine, effet, durationMs) {
      const d = normaliserDomaineChub(domaine);
      const e = normaliserEffetChub(effet);
      const key = `${d}\0${e}`;
      let entry = chubHistograms.get(key);
      if (!entry) {
        entry = { domaine: d, effet: e, counts: new Array(BUCKETS.length + 1).fill(0), sumMs: 0, total: 0 };
        chubHistograms.set(key, entry);
      }
      const ms = Math.max(0, Number(durationMs) || 0);
      entry.total += 1;
      entry.sumMs += ms;
      for (let i = 0; i < BUCKETS.length; i += 1) {
        if (ms <= BUCKETS[i]) entry.counts[i] += 1;
      }
      entry.counts[BUCKETS.length] += 1;
    },
    /** Enregistre une relecture de lots SQL selon son mode (`'cible'` ou `'complet'`, OBS-03). */
    observeRelecture(mode) {
      if (mode === 'cible') relectures.cible += 1;
      else if (mode === 'complet') relectures.complet += 1;
    },
    /** @param {{ instanceId: string, draining: boolean, startedAt: number, runtimeStats: any, sseActive: number, store: any, pg: any, moteurs?: Array<{ id: string, schema?: string | null, store?: any, pg?: any }> | null }} opts */
    format({ instanceId, draining, startedAt, runtimeStats, sseActive, store, pg, moteurs = null }) {
      const esc = (v) => String(v ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const inst = `instance="${esc(instanceId)}"`;
      const lines = [
        '# HELP rjs_http_requests_total Total HTTP requests handled.',
        '# TYPE rjs_http_requests_total counter',
        `rjs_http_requests_total{${inst}} ${runtimeStats.requests}`,
        '# HELP rjs_http_errors_4xx_total Total HTTP 4xx responses.',
        '# TYPE rjs_http_errors_4xx_total counter',
        `rjs_http_errors_4xx_total{${inst}} ${runtimeStats.errors4xx}`,
        '# HELP rjs_http_errors_5xx_total Total HTTP 5xx responses.',
        '# TYPE rjs_http_errors_5xx_total counter',
        `rjs_http_errors_5xx_total{${inst}} ${runtimeStats.errors5xx}`,
        '# HELP rjs_http_request_duration_ms HTTP request duration in milliseconds.',
        '# TYPE rjs_http_request_duration_ms histogram',
        ...BUCKETS.map((le, i) => `rjs_http_request_duration_ms_bucket{${inst},le="${le}"} ${counts[i]}`),
        `rjs_http_request_duration_ms_bucket{${inst},le="+Inf"} ${counts[BUCKETS.length]}`,
        `rjs_http_request_duration_ms_sum{${inst}} ${sumMs.toFixed(2)}`,
        `rjs_http_request_duration_ms_count{${inst}} ${total}`,
        '# HELP rjs_sse_connections_active Active SSE client streams.',
        '# TYPE rjs_sse_connections_active gauge',
        `rjs_sse_connections_active{${inst}} ${sseActive}`,
        '# HELP rjs_instance_draining Whether this instance is draining (1) or serving (0).',
        '# TYPE rjs_instance_draining gauge',
        `rjs_instance_draining{${inst}} ${draining ? 1 : 0}`,
        '# HELP rjs_process_uptime_seconds Process uptime in seconds.',
        '# TYPE rjs_process_uptime_seconds gauge',
        `rjs_process_uptime_seconds{${inst}} ${Math.floor((Date.now() - startedAt) / 1000)}`,
        '# HELP rjs_process_resident_memory_bytes Resident set size in bytes.',
        '# TYPE rjs_process_resident_memory_bytes gauge',
        `rjs_process_resident_memory_bytes{${inst}} ${process.memoryUsage().rss}`,
      ];
      if (runtimeStats.chub) {
        lines.push(
          '# HELP rjs_chub_demandes_total Total CHUB requests handled via /api/chub/*.',
          '# TYPE rjs_chub_demandes_total counter',
          `rjs_chub_demandes_total{${inst}} ${runtimeStats.chub.demandes ?? 0}`,
          '# HELP rjs_chub_erreurs_total Total CHUB requests resulting in 4xx or 5xx.',
          '# TYPE rjs_chub_erreurs_total counter',
          `rjs_chub_erreurs_total{${inst}} ${runtimeStats.chub.erreurs ?? 0}`,
          '# HELP rjs_chub_hors_chub_rejected_total Total direct legacy /api/* requests rejected (404) outside CHUB.',
          '# TYPE rjs_chub_hors_chub_rejected_total counter',
          `rjs_chub_hors_chub_rejected_total{${inst}} ${runtimeStats.chub.horsChubRejected ?? 0}`,
          '# HELP rjs_chub_rate_limited_total Total CHUB requests rejected (429) by rate limiter.',
          '# TYPE rjs_chub_rate_limited_total counter',
          `rjs_chub_rate_limited_total{${inst}} ${runtimeStats.chub.rateLimited ?? 0}`,
        );
      }
      if (chubHistograms.size > 0) {
        lines.push(
          '# HELP rjs_chub_request_duration_ms CHUB request duration in milliseconds by domain and effect.',
          '# TYPE rjs_chub_request_duration_ms histogram',
        );
        const sorted = [...chubHistograms.entries()].sort(([a], [b]) => a.localeCompare(b, 'en'));
        for (const [, entry] of sorted) {
          const lbl = `${inst},domaine="${esc(entry.domaine)}",effet="${esc(entry.effet)}"`;
          for (let i = 0; i < BUCKETS.length; i += 1) {
            lines.push(`rjs_chub_request_duration_ms_bucket{${lbl},le="${BUCKETS[i]}"} ${entry.counts[i]}`);
          }
          lines.push(
            `rjs_chub_request_duration_ms_bucket{${lbl},le="+Inf"} ${entry.counts[BUCKETS.length]}`,
            `rjs_chub_request_duration_ms_sum{${lbl}} ${entry.sumMs.toFixed(2)}`,
            `rjs_chub_request_duration_ms_count{${lbl}} ${entry.total}`,
          );
        }
      }
      if (store) {
        lines.push(
          '# HELP rjs_store_partitions_loaded Partitions currently cached in LRU.',
          '# TYPE rjs_store_partitions_loaded gauge',
          `rjs_store_partitions_loaded{${inst}} ${store.loadedPartitions ?? 0}`,
          `rjs_store_partitions_max{${inst}} ${store.maxPartitions ?? 0}`,
          `rjs_store_commits_total{${inst}} ${store.stats?.commits ?? 0}`,
          `rjs_store_retries_total{${inst}} ${store.stats?.retries ?? 0}`,
          `rjs_store_evictions_total{${inst}} ${store.stats?.evictions ?? 0}`,
        );
      }
      const hasRelecture = Boolean(
        store
        || relectures.cible > 0
        || relectures.complet > 0
        || runtimeStats?.relecturesCiblees !== undefined
        || runtimeStats?.relecturesCompletes !== undefined,
      );
      if (hasRelecture) {
        const extCible = Number(
          store?.relecturesCiblees
          ?? store?.stats?.relecturesCiblees
          ?? runtimeStats?.relecturesCiblees
          ?? store?.stats?.relecturesSelectives
          ?? 0,
        ) || 0;
        const extComplet = Number(
          store?.relecturesCompletes
          ?? store?.stats?.relecturesCompletes
          ?? runtimeStats?.relecturesCompletes
          ?? 0,
        ) || 0;
        lines.push(
          '# HELP rjs_store_relecture_lots_total Total store lot re-reads by mode (cible or complet).',
          '# TYPE rjs_store_relecture_lots_total counter',
          `rjs_store_relecture_lots_total{${inst},mode="cible"} ${relectures.cible + extCible}`,
          `rjs_store_relecture_lots_total{${inst},mode="complet"} ${relectures.complet + extComplet}`,
        );
      }
      if (pg) {
        lines.push(
          '# HELP rjs_pg_pool_total PostgreSQL pool connections.',
          '# TYPE rjs_pg_pool_total gauge',
          `rjs_pg_pool_total{${inst}} ${pg.total ?? 0}`,
          `rjs_pg_pool_idle{${inst}} ${pg.idle ?? 0}`,
          `rjs_pg_pool_waiting{${inst}} ${pg.waiting ?? 0}`,
          `rjs_pg_pool_errors_total{${inst}} ${pg.errors ?? 0}`,
          `rjs_pg_listen_connected{${inst}} ${pg.listenConnected ? 1 : 0}`,
        );
      }
      if (Array.isArray(moteurs) && moteurs.length) {
        lines.push(
          '# HELP rjs_moteur_store_partitions_loaded Partitions currently cached in a secondary engine LRU.',
          '# TYPE rjs_moteur_store_partitions_loaded gauge',
          '# HELP rjs_moteur_store_commits_total Total commits in a secondary engine.',
          '# TYPE rjs_moteur_store_commits_total counter',
          '# HELP rjs_moteur_pg_pool_total PostgreSQL pool connections of a secondary engine.',
          '# TYPE rjs_moteur_pg_pool_total gauge',
        );
        for (const m of moteurs) {
          const labels = `${inst},moteur="${esc(m.id)}",schema="${esc(m.schema ?? '')}"`;
          if (m.store) {
            lines.push(
              `rjs_moteur_store_partitions_loaded{${labels}} ${m.store.loadedPartitions ?? 0}`,
              `rjs_moteur_store_commits_total{${labels}} ${m.store.stats?.commits ?? 0}`,
            );
          }
          if (m.pg) {
            lines.push(
              `rjs_moteur_pg_pool_total{${labels}} ${m.pg.total ?? 0}`,
              `rjs_moteur_pg_pool_idle{${labels}} ${m.pg.idle ?? 0}`,
              `rjs_moteur_pg_pool_waiting{${labels}} ${m.pg.waiting ?? 0}`,
              `rjs_moteur_pg_listen_connected{${labels}} ${m.pg.listenConnected ? 1 : 0}`,
            );
          }
        }
      }
      return `${lines.join('\n')}\n`;
    },
  };
}
