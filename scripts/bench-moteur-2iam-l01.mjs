#!/usr/bin/env node
// Bench de performance réel PostgreSQL 17 & RAM — Lot L01 (`2m_moteur/`).
// Mesure latences (p50 / p95 / p99 / max), débits (ops/s) et empreinte mémoire sur schéma jetable (`search_path=''`).
//
// Usage :
//   SOCLE_PG_URL_ESSAIS=postgresql://localhost:5432/socle_test node scripts/bench-moteur-2iam-l01.mjs
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import pg from 'pg';
import {
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_uninstall,
} from '../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_controlSources } from '../2m_moteur/2m_control.mjs';
import { adresseDesEssais } from '../m_moteur/base-de-donnees/m_test_database.mjs';
import { CONTROLE_MOTEUR_2IAM } from './controle-moteur-2iam.mjs';

function stats(samplesMs, wallMs) {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  return {
    n: sorted.length,
    wallMs: Number(wallMs.toFixed(2)),
    opsPerSec: Math.round((sorted.length / wallMs) * 1000),
    p50: Number(pct(50).toFixed(4)),
    p95: Number(pct(95).toFixed(4)),
    p99: Number(pct(99).toFixed(4)),
    max: Number(sorted[sorted.length - 1].toFixed(4)),
  };
}

async function benchSeq(label, n, fn) {
  const samples = new Array(n);
  const t0 = performance.now();
  for (let i = 0; i < n; i += 1) {
    const s0 = performance.now();
    await fn(i);
    samples[i] = performance.now() - s0;
  }
  const wall = performance.now() - t0;
  return { label, ...stats(samples, wall) };
}

async function benchConcurrent(label, total, concurrency, fn) {
  const samples = new Array(total);
  let next = 0;
  const t0 = performance.now();
  const worker = async () => {
    for (;;) {
      const i = next;
      next += 1;
      if (i >= total) return;
      const s0 = performance.now();
      await fn(i);
      samples[i] = performance.now() - s0;
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const wall = performance.now() - t0;
  return { label, ...stats(samples, wall) };
}

const schema = `2IAM_bench_${randomUUID().slice(0, 8)}`;
const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 16, options: '-c search_path=' });
const results = [];

try {
  const memBefore = process.memoryUsage().heapUsed;

  // 1. Assemblage & montage mémoire pur.
  results.push(await benchSeq('RAM · _2m_assemble() complet (10 organes)', 500, () => {
    _2m_assemble({ locale: 'fr' });
  }));
  const assembly = _2m_assemble({ locale: 'fr' });
  results.push(await benchSeq('RAM · _2m_createEngine() + 10 Proxies', 500, () => {
    _2m_createEngine({ assembly, pool, schema });
  }));

  // 2. Installation froide & idempotente PG 17.
  const c0 = await pool.connect();
  try {
    const tInst = performance.now();
    await _2m_install(c0, { assembly, schema });
    const instMs = performance.now() - tInst;
    results.push({ label: 'PG17 · _2m_install() froid (schéma + DDL + vérif intégrité)', ...stats([instMs], instMs) });

    results.push(await benchSeq('PG17 · _2m_install() idempotent (no-op version)', 50, async () => {
      await _2m_install(c0, { assembly, schema });
    }));
  } finally {
    c0.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });
  // Préchauffage 1 appel (checkVersion unique).
  await moteur.coherence.checkIntegrity({}, { scope: 'schema' });

  // 3. Cache LRU & primitives mémoire chaudes.
  for (let i = 0; i < 200; i += 1) moteur.storage.cache.set(`s:t:${i}`, { v: i });
  results.push(await benchSeq('RAM · 2M2 cache LRU get() chaud', 50_000, (i) => {
    moteur.storage.cache.get(`s:t:${i % 200}`);
  }));
  results.push(await benchSeq('RAM · 2M3 objects.mutate() (garde + suite)', 5_000, async (i) => {
    await moteur.objects.mutate({ kind: 'bench', mode: 'create', fields: { i }, save: () => ({ i }) });
  }));
  results.push(await benchSeq('RAM · 2M5 services.handle(GET /describe)', 5_000, async () => {
    await moteur.services.handle({}, { method: 'GET', path: '/describe' });
  }));

  // 4. Opérations chaudes PG 17 (séquentielles + concurrentes).
  await moteur.storage.database.transaction((c) => moteur.storage.bumpVersion(c, '2M_seq_mapping', 'bench'));

  results.push(await benchSeq('PG17 · 2M2 readVersion O(1) (séquentiel, 1 tx/op)', 500, async () => {
    await moteur.storage.database.transaction((c) => moteur.storage.readVersion(c, '2M_seq_mapping', 'bench'));
  }));

  const cHot = await pool.connect();
  try {
    results.push(await benchSeq('PG17 · 2M2 readVersion O(1) (connexion tenue)', 1_000, async () => {
      await moteur.storage.readVersion(cHot, '2M_seq_mapping', 'bench');
    }));
    results.push(await benchSeq('PG17 · 2M4 getSetting / 2M_FUNC_reglage (connexion tenue)', 1_000, async () => {
      await moteur.calculations.getSetting(cHot, 'protocole.iso_strict', '*');
    }));
  } finally {
    cHot.release();
  }

  results.push(await benchSeq('PG17 · 2M2 bumpVersion O(1) (séquentiel)', 500, async () => {
    await moteur.storage.database.transaction((c) => moteur.storage.bumpVersion(c, '2M_seq_mapping', 'bench'));
  }));

  results.push(await benchConcurrent('PG17 · 2M2 bumpVersion O(1) (10 workers concurrents, clé chaude)', 500, 10, async () => {
    await moteur.storage.database.transaction((c) => moteur.storage.bumpVersion(c, '2M_seq_mapping', 'bench-hot'));
  }));

  results.push(await benchConcurrent('PG17 · 2M2 bumpVersion O(1) (10 workers concurrents, 10 scopes)', 500, 10, async (i) => {
    await moteur.storage.database.transaction((c) => moteur.storage.bumpVersion(c, '2M_seq_mapping', `scope-${i % 10}`));
  }));

  results.push(await benchSeq('PG17 · 2M2 withReceipt création neuve (lock 64b + SHA-256 + INSERT)', 300, async (i) => {
    await moteur.storage.withReceipt(
      { scopeId: 'bench' },
      { requestKey: `create-${i}`, action: 'bench.create', payload: { i } },
      async () => ({ ok: i }),
    );
  }));

  results.push(await benchConcurrent('PG17 · 2M2 withReceipt rejeu idempotent (10 workers concurrents)', 500, 10, async (i) => {
    await moteur.storage.withReceipt(
      { scopeId: 'bench' },
      { requestKey: `create-${i % 50}`, action: 'bench.create', payload: { i: i % 50 } },
      async () => ({ never: true }),
    );
  }));

  results.push(await benchSeq('PG17 · 2M2 writeJournal ACID', 300, async (i) => {
    await moteur.storage.database.transaction((c) => moteur.storage.writeJournal(c, {
      scopeId: 'bench',
      action: 'bench.log',
      requestKey: `j-${i}`,
      created: [`seq:${i}`],
    }));
  }));

  results.push(await benchSeq('PG17 · 2M10 checkIntegrity (2M_VIEW_integrity)', 50, async () => {
    await moteur.coherence.checkIntegrity({}, { scope: 'schema' });
  }));

  // 5. Contrôleur statique complet du dépôt.
  const tCtrl = performance.now();
  const ctrl = _2m_controlSources(CONTROLE_MOTEUR_2IAM);
  const ctrlMs = performance.now() - tCtrl;
  results.push({
    label: `CI · _2m_controlSources (${ctrl.engineFiles} moteur + ${ctrl.hostFiles} hôte, ${ctrl.problems.length} anom.)`,
    ...stats([ctrlMs], ctrlMs),
  });

  // 6. Désinstallation propre.
  const cEnd = await pool.connect();
  try {
    const tDrop = performance.now();
    await _2m_uninstall(cEnd, { schema, data: true });
    const dropMs = performance.now() - tDrop;
    results.push({ label: 'PG17 · _2m_uninstall(data: true) sans CASCADE', ...stats([dropMs], dropMs) });
  } finally {
    cEnd.release();
  }

  const memAfter = process.memoryUsage().heapUsed;
  const deltaMb = ((memAfter - memBefore) / (1024 * 1024)).toFixed(2);

  console.log('\n=== BENCHMARK LOT L01 — MOTEUR 2IAM (`2m_moteur/`, PG 17, search_path="") ===\n');
  console.log('| Mesure | Ops | Wall (ms) | Débit (ops/s) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |');
  console.log('| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const r of results) {
    console.log(`| ${r.label} | ${r.n} | ${r.wallMs} | ${r.opsPerSec} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.max} |`);
  }
  console.log(`\nMémoire V8 (delta heapUsed sur l'ensemble du bench) : ${deltaMb} Mo\n`);
} finally {
  await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
  await pool.end();
}
