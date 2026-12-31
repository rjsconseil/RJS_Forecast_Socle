// Banc de test OBS-03 : rétrocompatibilité intégrale des 23 séries Prometheus natives
// + enrichissements strictement additifs `rjs_chub_request_duration_ms_bucket` (cardinalité bornée)
// et `rjs_store_relecture_lots_total{mode="cible"|"complet"}`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import {
  CHUB_DOMAINES_PRINCIPAUX,
  createMetricsCollector,
  normaliserDomaineChub,
  normaliserEffetChub,
} from '../../m_moteur/api/m_services/m_prometheus.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';

const SERIES_EXISTANTES = [
  'rjs_http_requests_total{instance="api-prod"} 42',
  'rjs_http_errors_4xx_total{instance="api-prod"} 3',
  'rjs_http_errors_5xx_total{instance="api-prod"} 1',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="10"} 1',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="50"} 1',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="100"} 1',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="250"} 2',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="500"} 2',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="1000"} 2',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="5000"} 2',
  'rjs_http_request_duration_ms_bucket{instance="api-prod",le="+Inf"} 2',
  'rjs_http_request_duration_ms_sum{instance="api-prod"} 193.50',
  'rjs_http_request_duration_ms_count{instance="api-prod"} 2',
  'rjs_sse_connections_active{instance="api-prod"} 4',
  'rjs_instance_draining{instance="api-prod"} 0',
  'rjs_process_uptime_seconds{instance="api-prod"}',
  'rjs_process_resident_memory_bytes{instance="api-prod"}',
  'rjs_chub_demandes_total{instance="api-prod"} 18',
  'rjs_chub_erreurs_total{instance="api-prod"} 2',
  'rjs_chub_hors_chub_rejected_total{instance="api-prod"} 1',
  'rjs_chub_rate_limited_total{instance="api-prod"} 0',
  'rjs_store_partitions_loaded{instance="api-prod"} 5',
  'rjs_store_partitions_max{instance="api-prod"} 64',
  'rjs_store_commits_total{instance="api-prod"} 12',
  'rjs_store_retries_total{instance="api-prod"} 1',
  'rjs_store_evictions_total{instance="api-prod"} 0',
  'rjs_pg_pool_total{instance="api-prod"} 6',
  'rjs_pg_pool_idle{instance="api-prod"} 4',
  'rjs_pg_pool_waiting{instance="api-prod"} 0',
  'rjs_pg_pool_errors_total{instance="api-prod"} 0',
  'rjs_pg_listen_connected{instance="api-prod"} 1',
];

test('OBS-03 · rétrocompatibilité 100 % des 23 séries Prometheus existantes sans rupture de contrat', () => {
  const collector = createMetricsCollector();
  collector.observe(8.5);
  collector.observe(185);

  const text = collector.format({
    instanceId: 'api-prod',
    draining: false,
    startedAt: Date.now() - 15_000,
    runtimeStats: {
      requests: 42,
      errors4xx: 3,
      errors5xx: 1,
      chub: { demandes: 18, erreurs: 2, horsChubRejected: 1, rateLimited: 0 },
    },
    sseActive: 4,
    store: {
      loadedPartitions: 5,
      maxPartitions: 64,
      stats: { commits: 12, retries: 1, evictions: 0 },
    },
    pg: { total: 6, idle: 4, waiting: 0, errors: 0, listenConnected: true },
    moteurs: [
      {
        id: 'exploitation',
        schema: 'Program',
        store: { loadedPartitions: 2, stats: { commits: 7 } },
        pg: { total: 3, idle: 2, waiting: 0, listenConnected: true },
      },
    ],
  });

  for (const expected of SERIES_EXISTANTES) {
    assert.ok(text.includes(expected), `Série Prometheus existante manquante : ${expected}`);
  }
  assert.ok(text.includes('rjs_moteur_store_commits_total{instance="api-prod",moteur="exploitation",schema="Program"} 7'));
  // Sans observation CHUB, aucune série histogramme CHUB vide n'est émise.
  assert.equal(text.includes('rjs_chub_request_duration_ms_bucket'), false);
});

test('OBS-03 · observeChub : histogramme par domaine et effet avec cardinalité strictement bornée (8 domaines + autre)', () => {
  assert.equal(CHUB_DOMAINES_PRINCIPAUX.length, 8);
  assert.equal(normaliserDomaineChub('programme-mco'), 'programme');
  assert.equal(normaliserDomaineChub('exp-supervision'), 'exploitation');
  assert.equal(normaliserDomaineChub('financer'), 'financement');
  assert.equal(normaliserDomaineChub('mouvements'), 'operations');
  assert.equal(normaliserDomaineChub('admin'), 'administration');
  assert.equal(normaliserDomaineChub('tenant_aleatoire_999'), 'autre');
  assert.equal(normaliserDomaineChub(null), 'autre');
  assert.equal(normaliserEffetChub('lecture'), 'lecture');
  assert.equal(normaliserEffetChub('inconnu_xyz'), 'autre');

  const collector = createMetricsCollector();
  // 8 domaines principaux
  for (const dom of CHUB_DOMAINES_PRINCIPAUX) {
    collector.observeChub(dom, 'lecture', 15);
  }
  // Sous-domaines mappés sur les 8 domaines principaux
  collector.observeChub('programme-tickets', 'mutation', 45);
  collector.observeChub('exp-incidents', 'lecture', 90);
  // Explosion simulée : 250 domaines arbitraires -> tous regroupés dans domaine="autre"
  for (let i = 0; i < 250; i += 1) {
    collector.observeChub(`domaine_libre_${i}`, i % 2 === 0 ? 'lecture' : 'mutation', 30);
  }
  collector.observeChub('inconnu', 'effet-libre', 600);

  const text = collector.format({
    instanceId: 'api-obs',
    draining: false,
    startedAt: Date.now() - 1000,
    runtimeStats: { requests: 260, errors4xx: 0, errors5xx: 0, chub: { demandes: 260, erreurs: 0, horsChubRejected: 0, rateLimited: 0 } },
    sseActive: 0,
    store: null,
    pg: null,
  });

  // Vérifie l'en-tête unique HELP/TYPE et la présence des séries bucket / sum / count
  assert.equal((text.match(/^# TYPE rjs_chub_request_duration_ms histogram$/gm) ?? []).length, 1);
  assert.ok(text.includes('rjs_chub_request_duration_ms_bucket{instance="api-obs",domaine="programme",effet="mutation",le="50"} 1'));
  assert.ok(text.includes('rjs_chub_request_duration_ms_sum{instance="api-obs",domaine="programme",effet="mutation"} 45.00'));
  assert.ok(text.includes('rjs_chub_request_duration_ms_count{instance="api-obs",domaine="programme",effet="mutation"} 1'));
  assert.ok(text.includes('rjs_chub_request_duration_ms_count{instance="api-obs",domaine="autre",effet="lecture"} 125'));
  assert.ok(text.includes('rjs_chub_request_duration_ms_count{instance="api-obs",domaine="autre",effet="mutation"} 125'));
  assert.ok(text.includes('rjs_chub_request_duration_ms_count{instance="api-obs",domaine="autre",effet="autre"} 1'));

  // Cardinalité bornée : au plus 9 valeurs distinctes de `domaine` (8 principaux + 'autre')
  const domainesEmis = new Set(
    [...text.matchAll(/rjs_chub_request_duration_ms_count\{[^}]*domaine="([^"]+)"/g)].map((m) => m[1]),
  );
  assert.ok(domainesEmis.size <= 9, `Cardinalité domaine explosée : ${domainesEmis.size}`);
  for (const d of domainesEmis) {
    assert.ok(
      d === 'autre' || CHUB_DOMAINES_PRINCIPAUX.includes(d),
      `Domaine hors liste bornée émis dans Prometheus : ${d}`,
    );
  }
});

test('OBS-03 · observeRelecture et exposition rjs_store_relecture_lots_total{mode="cible"|"complet"}', () => {
  // 1. Appel direct observeRelecture(mode)
  const col1 = createMetricsCollector();
  col1.observeRelecture('cible');
  col1.observeRelecture('cible');
  col1.observeRelecture('complet');
  col1.observeRelecture('mode-invalide'); // ignoré

  const t1 = col1.format({
    instanceId: 'api-r1',
    draining: false,
    startedAt: Date.now() - 1000,
    runtimeStats: { requests: 0, errors4xx: 0, errors5xx: 0 },
    sseActive: 0,
    store: null,
    pg: null,
  });
  assert.ok(t1.includes('# TYPE rjs_store_relecture_lots_total counter'));
  assert.ok(t1.includes('rjs_store_relecture_lots_total{instance="api-r1",mode="cible"} 2'));
  assert.ok(t1.includes('rjs_store_relecture_lots_total{instance="api-r1",mode="complet"} 1'));
  assert.equal(t1.includes('mode-invalide'), false);

  // 2. Lecture depuis store.relecturesCiblees / store.relecturesCompletes
  const col2 = createMetricsCollector();
  const t2 = col2.format({
    instanceId: 'api-r2',
    draining: false,
    startedAt: Date.now() - 1000,
    runtimeStats: { requests: 1, errors4xx: 0, errors5xx: 0 },
    sseActive: 0,
    store: {
      loadedPartitions: 1,
      maxPartitions: 64,
      stats: { commits: 10, retries: 0, evictions: 0 },
      relecturesCiblees: 8,
      relecturesCompletes: 2,
    },
    pg: null,
  });
  assert.ok(t2.includes('rjs_store_relecture_lots_total{instance="api-r2",mode="cible"} 8'));
  assert.ok(t2.includes('rjs_store_relecture_lots_total{instance="api-r2",mode="complet"} 2'));

  // 3. Lecture depuis runtimeStats.relecturesCiblees / runtimeStats.relecturesCompletes
  const col3 = createMetricsCollector();
  const t3 = col3.format({
    instanceId: 'api-r3',
    draining: false,
    startedAt: Date.now() - 1000,
    runtimeStats: { requests: 1, errors4xx: 0, errors5xx: 0, relecturesCiblees: 5, relecturesCompletes: 1 },
    sseActive: 0,
    store: null,
    pg: null,
  });
  assert.ok(t3.includes('rjs_store_relecture_lots_total{instance="api-r3",mode="cible"} 5'));
  assert.ok(t3.includes('rjs_store_relecture_lots_total{instance="api-r3",mode="complet"} 1'));
});

test('OBS-03 · raccordement live dans m_http.mjs : POST /api/chub/demande alimente GET /metrics', async () => {
  const moduleTest = {
    id: 'obsprobe',
    level: 3,
    label: 'Sonde OBS-03',
    dependsOn: [],
    extensions: {
      chubCatalogue: () => [
        {
          demande: 'CHUB.PRG.SONDE.LIRE',
          domaine: 'programme-mco',
          acteur: 'obsprobe',
          methode: 'GET',
          route: '/api/chub/catalogue',
          exposition: 'obsprobe',
          effet: 'lecture',
          publique: true,
          paramsChemin: [],
          idempotence: 'naturelle',
          revision: 'aucune',
        },
        {
          demande: 'CHUB.CUSTOM.SONDE.LIRE',
          domaine: 'domaine-tiers-exotique',
          acteur: 'obsprobe',
          methode: 'GET',
          route: '/api/chub/schemas',
          exposition: 'obsprobe',
          effet: 'lecture',
          publique: true,
          paramsChemin: [],
          idempotence: 'naturelle',
          revision: 'aucune',
        },
      ],
    },
    routes() {
      return [];
    },
  };

  const socle = await createSocle({ modules: [moduleTest], sansBase: true });
  assert.deepEqual(socle.store.relectureMetrics(), { relecturesCiblees: 0, relecturesCompletes: 0 });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const r1 = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ demande: 'CHUB.PRG.SONDE.LIRE' }),
    });
    assert.equal(r1.status, 200);

    const r2 = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ demande: 'CHUB.CUSTOM.SONDE.LIRE' }),
    });
    assert.equal(r2.status, 200);

    const metricsRes = await fetch(`${base}/metrics`);
    assert.equal(metricsRes.status, 200);
    const body = await metricsRes.text();

    assert.match(body, /rjs_chub_request_duration_ms_bucket\{[^}]*domaine="programme",effet="lecture",le="\+Inf"\} 1\b/);
    assert.match(body, /rjs_chub_request_duration_ms_count\{[^}]*domaine="programme",effet="lecture"\} 1\b/);
    assert.match(body, /rjs_chub_request_duration_ms_count\{[^}]*domaine="autre",effet="lecture"\} 1\b/);
    assert.match(body, /rjs_store_relecture_lots_total\{[^}]*mode="cible"\} 0\b/);
    assert.match(body, /rjs_store_relecture_lots_total\{[^}]*mode="complet"\} 0\b/);
    assert.equal(body.includes('domaine-tiers-exotique'), false);
  } finally {
    await handler.close();
    await new Promise((r) => server.close(r));
    await socle.close();
  }
});
