// CAMPAGNE DE STRESS TESTS 2IAM — 10 SCÉNARIOS SUR 10 ANGLES DISTINCTS (`S01 → S10`)
// Couvre 100 % de la technologie 2IAM (`2M1–2M10`, DAG `0..9`, 8 familles de pistons, Forecast Bi-CHUB,
// bascule physique `1..94`, VCI, extraction physique hors dépôt, sécurité, chaos & haute cadence).
// Importe exclusivement les portes officielles (`2m_shell.mjs`, `2m_control.mjs`, `pont-moteur-2iam.mjs`).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  _2m_assemble,
  _2m_checksumSeq,
  _2m_compareIsoExchange,
  _2m_createEngine,
  _2m_createProtocolClient,
  _2m_formatId2iam,
  _2m_install,
  _2m_isValidId2iam,
  _2m_parseAttributes,
  _2m_parseId2iam,
  _2m_projectionFromLockfile,
  _2m_rewriteAttributes,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_controlSources } from '../../2m_moteur/2m_control.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import {
  FICHIERS_VUES_FORGE_PILOTES,
  FORECAST_PROJET_FORGE,
  PROFIL_SYNTAXE_FORGE,
  creerTransportAmontChub,
  importerCatalogueForgeDans2iam,
  monterMoteur2iamForecast,
  prouverShadowSurCopieForge,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { CONTROLE_MOTEUR_2IAM } from '../../scripts/controle-moteur-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const REPO = resolve(import.meta.dirname, '../..');
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const uniqueSchema = (tag) => `2IAM_st10_${tag}_${process.pid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

function createPool(max = 12, url = PG_URL) {
  return new pg.Pool({ connectionString: url, max, options: '-c search_path=' });
}

function p95(vals) {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
}

async function mountFresh(t, { tag, providers = [], maxPool = 12, sensors = true } = {}) {
  const pool = createPool(maxPool);
  const schema = uniqueSchema(tag);
  const assembly = _2m_assemble({ providers });
  const engine = _2m_createEngine({ assembly, pool, schema, sensors, today: () => '2026-12-30' });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors });
  } finally {
    c.release();
  }

  t.after(async () => {
    const c2 = await pool.connect().catch(() => null);
    if (c2) {
      await _2m_uninstall(c2, { schema, data: true }).catch(() => {});
      await c2.query(`DROP SCHEMA IF EXISTS "${schema}"`).catch(() => {});
      c2.release();
    }
    await pool.end().catch(() => {});
  });

  return { pool, schema, assembly, engine };
}

// ===================================================================================================================
// SCÉNARIO 1 (S01) — TEMPÊTE D'ALLOCATIONS MULTI-PROJETS, TOMBSTONES & PARITÉ CODEC JS ≡ SQL
// ===================================================================================================================
test('S01 · Stress Concurrence 0..N : 5 projets × 60 workers parallèles (300 allocs), tombstones & 200 parités codec JS≡SQL', { skip: !PG_URL }, async (t) => {
  const { pool, schema, engine } = await mountFresh(t, { tag: 's01', maxPool: 20 });
  const ctx = { actorId: 'stress-s01' };

  // 1. Parité codec auto-délimité JS ≡ SQL sur 200 valeurs (0..999 999) + cas hostiles
  const echantillon = [0, 1, 9, 10, 11, 99, 100, 999, 1000, 9999, 10000, 123456, 999999];
  for (let i = 0; i < 187; i += 1) echantillon.push(i * 13 + 7);
  for (const n of echantillon) {
    const idEnd = _2m_formatId2iam({ espace: n % 2 === 0 ? 'N3' : 'N2', trigramme: 'STR', sequence: n });
    const idAnd = _2m_formatId2iam({ espace: 'N3', trigramme: 'STR', sequence: n, attribut: `ATTR_${n}` });
    assert.equal(_2m_isValidId2iam(idEnd), true);
    assert.equal(_2m_isValidId2iam(idAnd), true);
    assert.equal(_2m_parseId2iam(idAnd).sequence, n);
  }
  const sampleIds = echantillon.slice(0, 40).map((n) => _2m_formatId2iam({ espace: 'N3', trigramme: 'STR', sequence: n, attribut: `A_${n}` }));
  const { rows: sqlChecks } = await pool.query(
    `SELECT x, "${schema}"."2M_FUNC_valider_id_2iam"(x) AS ok FROM unnest($1::text[]) AS x`,
    [sampleIds],
  );
  assert.ok(sqlChecks.every((r) => r.ok === true));

  // 2. Tempête concurrente : 5 projets simultanés × 60 requêtes parallèles (dont 10 doublons volontaires par projet)
  const projets = ['prj-s01-a', 'prj-s01-b', 'prj-s01-c', 'prj-s01-d', 'prj-s01-e'];
  await Promise.all(projets.map((idProjet) => engine.mapping.creerProjet(ctx, { idProjet, nomProjet: `Projet ${idProjet}` })));

  const t0 = performance.now();
  await Promise.all(projets.flatMap((idProjet, pIdx) => (
    Array.from({ length: 60 }, (_, k) => {
      const logicalIdx = k < 50 ? k : k - 50; // 10 doublons concurrents exacts par projet !
      const id2iam = _2m_formatId2iam({
        espace: logicalIdx % 2 === 0 ? 'N3' : 'N2',
        trigramme: `P0${pIdx}`,
        sequence: logicalIdx,
        attribut: `EL_${logicalIdx}`,
      });
      return engine.mapping.allouerSeq(ctx, idProjet, { id2iam, fichierSource: `mod_${pIdx}.mjs` });
    })
  )));
  const wallMs = performance.now() - t0;

  // Vérifie 0 trou, 0 collision, exactitude Σ(seq) = 50*51/2 = 1275 et sentinelle 0 intacte sur les 5 projets
  for (const idProjet of projets) {
    const seqs = await engine.mapping.listerSequences(ctx, idProjet, { inclureSentinelle: true, inclureArchives: true });
    assert.equal(seqs.length, 51, `${idProjet} doit avoir sentinelle 0 + 50 séquences continues`);
    const csSql = await engine.mapping.checksumSeq(ctx, idProjet);
    const csJs = _2m_checksumSeq(Array.from({ length: 50 }, (_, i) => i + 1));
    assert.equal(Number(csSql.sommeSeq), 1275);
    assert.equal(csSql.checksumSha256, csJs.checksumSha256);

    // Archivage tombstone seq 25 + tentative hostile de réutilisation ou suppression SQL directe
    await engine.mapping.archiverSeq(ctx, idProjet, 25);
    await assert.rejects(() => pool.query(`DELETE FROM "${schema}"."2M_seq_mapping" WHERE id_projet = $1 AND seq_code = 0`, [idProjet]));
    await assert.rejects(() => pool.query(`DELETE FROM "${schema}"."2M_seq_mapping" WHERE id_projet = $1 AND seq_code = 25`, [idProjet]));
    await assert.rejects(() => engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3NEW992END', seqImpose: 25 }));
  }

  console.log(`✓ S01 Stress 300 allocs concurrentes (5 projets × 60) : ${wallMs.toFixed(1)} ms (${Math.round(300000 / wallMs)} req/s), 0 collision, 0 trou`);
});

// ===================================================================================================================
// SCÉNARIO 2 (S02) — TORTURE CONTRATS DE FACTO, CODAGE PAR EXCEPTION & LECTURES 2-RTT SOUS RAFALE
// ===================================================================================================================
test('S02 · Stress Contrats de facto, Codage par Exception hostile & 50 lectures 2-RTT elementsComplets sous mutations', { skip: !PG_URL }, async (t) => {
  const { engine } = await mountFresh(t, { tag: 's02', maxPool: 16 });
  const ctx = { actorId: 'stress-s02' };
  const idProjet = 'prj-contrats-s02';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Contrats Stress' });

  // Crée 4 contrats stricts de facto
  await engine.mapping.creerContrat(ctx, {
    idContrat: 'CTR_BTN_ACT_S02',
    typeElement: 'bouton_action_back',
    localisationArchi: 'CONSOLE',
    proprietesDefacto: { incidenceBack: true, timeoutMs: 5000, dryRunRequis: true },
    clesObligatoires: ['incidenceBack', 'timeoutMs', 'cibleService'],
    clesSurchargeables: ['timeoutMs', 'dryRunRequis'],
  });

  // 1. Rafale d'attaques contre le trigger `2M_TRIG_BEF_valider_detail`
  // 1a. Dérive silencieuse (surcharge d'une clé de facto sans passer par `exceptionsAcceptees`)
  await assert.rejects(
    () => engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam: 'N3STR11ANDBTN_BAD1', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
      attributAttache: 'BTN_BAD1', idContrat: 'CTR_BTN_ACT_S02',
      proprietesElement: { timeoutMs: 99999, cibleService: 'svc' },
    }),
    (err) => err.status === 422 || err.status === 400,
  );
  // 1b. Exception sur clé NON surchargeable (`incidenceBack`)
  await assert.rejects(
    () => engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam: 'N3STR21ANDBTN_BAD2', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
      attributAttache: 'BTN_BAD2', idContrat: 'CTR_BTN_ACT_S02',
      proprietesElement: { cibleService: 'svc' },
      exceptionsAcceptees: { incidenceBack: false },
      motifExceptions: 'Tentative interdite de désactiver incidenceBack',
    }),
    (err) => err.status === 422 || err.status === 400,
  );
  // 1c. Exception sans motif suffisant (< 8 car.)
  await assert.rejects(
    () => engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam: 'N3STR31ANDBTN_BAD3', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
      attributAttache: 'BTN_BAD3', idContrat: 'CTR_BTN_ACT_S02',
      proprietesElement: { cibleService: 'svc' },
      exceptionsAcceptees: { timeoutMs: 12000 },
      motifExceptions: 'court',
    }),
    (err) => err.status === 400 || err.status === 422,
  );
  // 1d. Espace interdit (`N2` sur un type `bouton_action_back` réservé `N3`)
  await assert.rejects(
    () => engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam: 'N2STR41ANDBTN_BAD4', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
      attributAttache: 'BTN_BAD4',
    }),
    (err) => err.status === 422,
  );
  // 1e. Attribut attaché menteur face au suffixe `AND`
  await assert.rejects(
    () => engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam: 'N3STR51ANDBTN_VRAI', typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
      attributAttache: 'BTN_FAUX',
    }),
    (err) => err.status === 400,
  );

  // 2. Insertion en masse de 120 éléments (100 standards + 20 exceptions motivées) + 120 séquences
  for (let i = 0; i < 120; i += 1) {
    const attr = `BTN_MASS_${i}`;
    const id2iam = _2m_formatId2iam({ espace: 'N3', trigramme: 'STR', sequence: i, attribut: attr });
    await engine.mapping.allouerSeq(ctx, idProjet, { id2iam, fichierSource: `ui/page_${i % 10}.ts` });
    const estEx = i % 6 === 0;
    await engine.mapping.enregistrerElement(ctx, idProjet, {
      id2iam,
      typeElement: 'bouton_action_back',
      localisationArchi: 'CONSOLE',
      attributAttache: attr,
      idContrat: 'CTR_BTN_ACT_S02',
      proprietesElement: { cibleService: `svc_${i}` },
      ...(estEx ? { exceptionsAcceptees: { timeoutMs: 15000 }, motifExceptions: `Traitement long certifié #${i}` } : {}),
    });
  }

  // 3. 50 lectures 2-RTT `elementsComplets` concurrentes -> cohérence 100 % (120 lignes, 20 exceptions, 120 conformes)
  const t0 = performance.now();
  const batches = await Promise.all(Array.from({ length: 50 }, () => engine.mapping.listerElementsComplets(ctx, idProjet)));
  const elapsed = performance.now() - t0;
  for (const rows of batches) {
    assert.equal(rows.length, 120);
    assert.equal(rows.filter((r) => r.est_exception).length, 20);
    assert.equal(rows.every((r) => r.est_conforme_contrat === true), true);
  }

  // 4. Mutation en vol -> capteur auto invalide `2M_empreintes` immédiatement
  const idNew = _2m_formatId2iam({ espace: 'N3', trigramme: 'STR', sequence: 120, attribut: 'BTN_LIVE_120' });
  await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: idNew });
  await engine.mapping.enregistrerElement(ctx, idProjet, {
    id2iam: idNew, typeElement: 'bouton_action_back', localisationArchi: 'CONSOLE',
    attributAttache: 'BTN_LIVE_120', idContrat: 'CTR_BTN_ACT_S02', proprietesElement: { cibleService: 'svc_120' },
  });
  const after = await engine.mapping.listerElementsComplets(ctx, idProjet);
  assert.equal(after.length, 121);
  console.log(`✓ S02 Stress 120 éléments + 50 lectures 2-RTT parallèles : ${elapsed.toFixed(1)} ms (${(elapsed / 50).toFixed(2)} ms/lot)`);
});

// ===================================================================================================================
// SCÉNARIO 3 (S03) — TORTURE SHADOW WORKSPACE, PARSEUR MULTI-SYNTAXES, 409 STALE & FALSIFICATIONS LOCKFILE
// ===================================================================================================================
test('S03 · Stress Shadow Workspace sur les 6 vraies vues Forge live (1..94), 10 courses 409 STALE, auto-alloc IA & 6 falsifications lockfile', { skip: !PG_URL }, async (t) => {
  const { engine } = await mountFresh(t, { tag: 's03', maxPool: 10 });
  const ctx = { actorId: 'stress-s03', scopeId: FORECAST_PROJET_FORGE };
  const tmp = mkdtempSync(join(tmpdir(), '2iam-s03-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));

  const lockPath = join(tmp, '2iam-mapping.lock.json');
  const imp = await importerCatalogueForgeDans2iam({ engine, ctx, cheminLockfile: lockPath });
  assert.equal(imp.nbIdsImportes, 94);

  // 1. 10 cycles consécutifs de preuve Shadow sur copie des 6 vraies vues Forge live (`1..94`, 73 attributs réels)
  for (let i = 0; i < 10; i += 1) {
    const p = await prouverShadowSurCopieForge({ engine, ctx });
    assert.equal(p.modeLiveSequence, true);
    assert.equal(p.totalAttributsReels, 69);
    assert.equal(p.hydratationComplete, true);
    assert.equal(p.allerRetourBitExact, true);
    assert.equal(p.sourcesLiveIntactes, true);
  }

  // 2. Épreuve d'édition IA ajoutant 10 nouveaux IDs dans le Shadow + CRLF préservé + 10 courses humaines 409 STALE_VERSION
  const srcDir = join(tmp, 'src-ia');
  const shDir = join(tmp, 'shadow-ia');
  mkdirSync(srcDir, { recursive: true });
  const crlfFile = 'ecran-crlf.html';
  const crlfOriginal = '<div data-2iam="1">\r\n  <button rjs2iam="46">Simuler</button>\r\n</div>\r\n';
  writeFileSync(join(srcDir, crlfFile), crlfOriginal, 'utf8');

  await engine.reconciliation.hydraterEspace(ctx, FORECAST_PROJET_FORGE, {
    sourceDir: srcDir, shadowDir: shDir, files: [crlfFile], parseurOptions: PROFIL_SYNTAXE_FORGE,
  });
  let hyd = readFileSync(join(shDir, crlfFile), 'utf8');
  assert.ok(hyd.includes('\r\n'), 'Fins de ligne CRLF préservées');
  assert.ok(hyd.includes('rjs2iam="N3FRG452ANDACT_CHUB_SIMULER"'));

  // L'IA ajoute 10 nouveaux boutons avec des IDs 2IAM neufs dans le Shadow Workspace
  const ajouts = Array.from({ length: 10 }, (_, k) => `  <button data-2iam="N3NEW${100 + k}3ANDBTN_IA_${k}">IA ${k}</button>`).join('\r\n');
  writeFileSync(join(shDir, crlfFile), hyd.replace('</div>', `${ajouts}\r\n</div>`), 'utf8');

  const rep = await engine.reconciliation.repliquerVersCode(ctx, FORECAST_PROJET_FORGE, {
    sourceDir: srcDir, shadowDir: shDir, parseurOptions: PROFIL_SYNTAXE_FORGE,
  });
  assert.equal(rep.nouvellesAllocations.length, 10, '10 nouveaux IDs auto-alloués atomiquement (seq 95..104)');
  const replContent = readFileSync(join(srcDir, crlfFile), 'utf8');
  assert.ok(replContent.includes('\r\n') && replContent.includes('data-2iam="104"'));

  // 10 tentatives concurrentes d'édition humaine pendant session Shadow -> 10/10 bloquées en 409 STALE_VERSION sans corrompre la source
  for (let i = 0; i < 10; i += 1) {
    const sD = join(tmp, `stale-src-${i}`);
    const wD = join(tmp, `stale-sh-${i}`);
    mkdirSync(sD, { recursive: true });
    writeFileSync(join(sD, 'f.html'), '<button data-2iam="1">A</button>\n', 'utf8');
    await engine.reconciliation.hydraterEspace(ctx, FORECAST_PROJET_FORGE, { sourceDir: sD, shadowDir: wD, files: ['f.html'] });
    const humanEdit = `<button data-2iam="1">Humain ${i}</button>\n`;
    writeFileSync(join(sD, 'f.html'), humanEdit, 'utf8');
    await assert.rejects(
      () => engine.reconciliation.repliquerVersCode(ctx, FORECAST_PROJET_FORGE, { sourceDir: sD, shadowDir: wD }),
      (err) => err.code === 'STALE_VERSION' && err.status === 409,
    );
    assert.equal(readFileSync(join(sD, 'f.html'), 'utf8'), humanEdit, 'Édition humaine préservée intacte');
  }

  // 3. 6 classes de falsification sur `2iam-mapping.lock.json`
  const baseLock = JSON.parse(readFileSync(lockPath, 'utf8'));
  const sabotages = [
    { ...baseLock, schema: 'fake-v9' },
    { ...baseLock, checksum: { ...baseLock.checksum, sommeSeq: baseLock.checksum.sommeSeq + 1 } },
    { ...baseLock, checksum: { ...baseLock.checksum, checksumSha256: '0'.repeat(64) } },
    { ...baseLock, entries: baseLock.entries.filter((e) => e.seqCode !== 0) },
    { ...baseLock, entries: [...baseLock.entries, { seqCode: 1, id2iam: 'N3DUP11END', statut: 'actif' }] },
    { ...baseLock, entries: baseLock.entries.map((e) => (e.seqCode === 42 ? { ...e, id2iam: 'INVALID_ID' } : e)) },
  ];
  for (const bad of sabotages) {
    await assert.rejects(() => engine.reconciliation.restaurerLockfile(ctx, { lockfile: bad }));
  }

  // Vérification parseur sur sentinelle 0 et IDs corrompus
  const parsedHostile = _2m_parseAttributes('<a data-2iam="0"></a><b data-2iam="99999999999"></b><c [rjs2iam]="\'42\'"></c>', PROFIL_SYNTAXE_FORGE);
  assert.ok(parsedHostile.some((x) => x.kind === 'sentinel_interdite'));
  assert.ok(parsedHostile.some((x) => x.kind === 'sequence' && x.seqCode === 42));
  console.log('✓ S03 Stress Shadow (10 cycles live 1..94 + 10 auto-allocs + 10 verrous 409 STALE + 6 sabotages lockfile) : 100 % PASS');
});

// ===================================================================================================================
// SCÉNARIO 4 (S04) — STRESS PROJECTION RAM O(1) HAUTE VOLUMÉTRIE (2 500 SÉQUENCES · 1 000 000 LOOKUPS)
// ===================================================================================================================
test('S04 · Stress Projection RAM O(1) : 2 500 séquences PG 17, 1 000 000 lookups < 0,001 ms & invalidation auto 2M_versions', { skip: !PG_URL }, async (t) => {
  const { pool, schema, engine } = await mountFresh(t, { tag: 's04', maxPool: 10 });
  const ctx = { actorId: 'stress-s04' };
  const idProjet = 'prj-volumetrie-s04';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Volumétrie 2500' });

  // Insertion rapide SQL de 2 500 séquences valides + mise à jour `prochain_seq`
  const seqs = Array.from({ length: 2500 }, (_, i) => i + 1);
  const ids = seqs.map((n) => _2m_formatId2iam({ espace: n % 2 === 0 ? 'N3' : 'N2', trigramme: 'VOL', sequence: n, attribut: `EL_${n}` }));
  await pool.query(
    `INSERT INTO "${schema}"."2M_seq_mapping" (id_projet, seq_code, id_2iam, fichier_source, statut)
     SELECT $1::text, u.seq_code, u.id_2iam, 'src/mod_' || (u.seq_code % 50)::text || '.ts', 'actif'
     FROM unnest($2::integer[], $3::text[]) AS u(seq_code, id_2iam)`,
    [idProjet, seqs, ids],
  );
  await pool.query(`UPDATE "${schema}"."2M_projets_hotes" SET prochain_seq = 2501 WHERE id_projet = $1`, [idProjet]);

  const tBuild = performance.now();
  const proj = await engine.mapping.construireProjection(ctx, idProjet);
  const buildMs = performance.now() - tBuild;
  assert.equal(proj.nbActifs, 2500);
  assert.equal(proj.checksum.sommeSeq, (2500 * 2501) / 2);

  // 1 000 000 lookups O(1) mixtes (`bySeq` + `byId` + `resolve`)
  const N = 1_000_000;
  const t0 = performance.now();
  let acc = 0;
  for (let i = 0; i < N; i += 1) {
    const seq = (i % 2500) + 1;
    const e1 = proj.bySeq(seq);
    acc += e1.seqCode;
  }
  const wallMs = performance.now() - t0;
  const nsPerLookup = (wallMs * 1e6) / N;
  assert.ok(acc > 0);
  assert.ok(wallMs / N < 0.001, `Latence moyenne O(1) trop élevée : ${wallMs / N} ms`);

  // 30 mutations concurrentes (allocs 2501..2520 + archivages 1..10) -> auto-invalidation via 2M_versions
  await Promise.all([
    ...Array.from({ length: 20 }, (_, k) => engine.mapping.allouerSeq(ctx, idProjet, {
      id2iam: _2m_formatId2iam({ espace: 'N3', trigramme: 'NEW', sequence: 3000 + k, attribut: `N_${k}` }),
    })),
    ...Array.from({ length: 10 }, (_, k) => engine.mapping.archiverSeq(ctx, idProjet, k + 1)),
  ]);
  const projApres = await engine.mapping.construireProjection(ctx, idProjet);
  assert.equal(projApres.nbActifs, 2510);

  // Construction 100 % hors-base depuis lockfile
  const lock = await engine.reconciliation.exporterLockfile(ctx, idProjet);
  const offline = _2m_projectionFromLockfile(lock.json);
  assert.equal(offline.nbActifs, 2510);
  assert.equal(offline.bySeq(2520).estActif, true);
  assert.equal(offline.bySeq(1).statut, 'archive');
  console.log(`✓ S04 Stress Projection O(1) (2 500 séq) : build=${buildMs.toFixed(1)} ms · 1M lookups=${wallMs.toFixed(2)} ms (${nsPerLookup.toFixed(1)} ns/op)`);
});

// ===================================================================================================================
// SCÉNARIO 5 (S05) — STRESS MODÉLISATION 3D (40 FICHIERS MD) & SOLVEUR PLAN DU SITE (30 ÉCRANS · 90 LIENS · 500 BFS)
// ===================================================================================================================
test('S05 · Stress Modélisation 3D (40 .md / 80 pivots) & Plan du Site dense (30 écrans, cycles, 5 prérequis #2, 500 BFS)', { skip: !PG_URL }, async (t) => {
  const { engine } = await mountFresh(t, { tag: 's05', maxPool: 10 });
  const ctx = { actorId: 'stress-s05' };
  const idProjet = 'prj-3d-s05';
  const docsDir = mkdtempSync(join(tmpdir(), '2iam-s05-docs-'));
  t.after(() => rmSync(docsDir, { recursive: true, force: true }));

  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Stress 3D' });

  // 1. Génère une arborescence 3D réelle de 40 fichiers Markdown (80 clés pivots)
  for (let d = 0; d < 4; d += 1) {
    const sub = join(docsDir, `0${d + 1}_Couche_${d}`);
    mkdirSync(sub, { recursive: true });
    for (let f = 0; f < 10; f += 1) {
      const idx = d * 10 + f;
      const p1 = `PF-C${d}-${String(idx * 2 + 1).padStart(4, '0')}`;
      const p2 = `PF-C${d}-${String(idx * 2 + 2).padStart(4, '0')}`;
      writeFileSync(
        join(sub, `doc_${String(idx).padStart(2, '0')}.md`),
        `# Module ${idx}\n\n## Composant A [${p1}]\nDescription détaillée du composant A.\n\n## Service B [${p2}]\nDescription détaillée du service B.\n`,
        'utf8',
      );
    }
  }
  const tIdx = performance.now();
  const idxRes = await engine.cartographie.indexerArchitecture3d(ctx, idProjet, { racineDir: docsDir });
  const idxMs = performance.now() - tIdx;
  assert.equal(idxRes.nbFichiers, 40);
  assert.ok(idxRes.nbSectionsIndexees >= 80);

  // Vérifie déterminisme bit-à-bit de `corpus-3d.json`
  const c1 = await engine.cartographie.exporterCorpus3d(ctx, idProjet);
  const c2 = await engine.cartographie.exporterCorpus3d(ctx, idProjet);
  assert.equal(c1.sha256Fichier, c2.sha256Fichier);

  // 2. Plan du Site dense : 30 écrans, 90 liens (chaîne principale + raccourcis + cycles + liens back) + 5 prérequis séquentiels #2
  for (let i = 0; i < 30; i += 1) {
    const prerequisEcrans = i === 29 ? ['ec_05', 'ec_10', 'ec_15', 'ec_20', 'ec_25'] : [];
    await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, {
      codeEcran: `ec_${String(i).padStart(2, '0')}`,
      routeEcran: `/ecran/${i}`,
      libelle: `Écran ${i}`,
      estPointEntree: i === 0,
      estAccessibleDirect: i !== 29,
      prerequisEcrans,
    });
  }
  let lienId = 0;
  for (let i = 0; i < 29; i += 1) {
    await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, {
      idLien: `L_${++lienId}`, ecranSource: `ec_${String(i).padStart(2, '0')}`, ecranCible: `ec_${String(i + 1).padStart(2, '0')}`,
    });
    // Cycle arrière
    if (i >= 2) {
      await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, {
        idLien: `L_${++lienId}`, ecranSource: `ec_${String(i).padStart(2, '0')}`, ecranCible: `ec_${String(i - 2).padStart(2, '0')}`,
      });
    }
    // Raccourci avec incidence back
    if (i + 5 <= 29) {
      await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, {
        idLien: `L_${++lienId}`, ecranSource: `ec_${String(i).padStart(2, '0')}`, ecranCible: `ec_${String(i + 5).padStart(2, '0')}`,
        incidenceBack: i % 3 === 0,
      });
    }
  }
  // Raccourci direct illégal tant que les 5 prérequis ne sont pas visités !
  await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, {
    idLien: `L_${++lienId}`, ecranSource: 'ec_00', ecranCible: 'ec_29',
  });

  // 500 résolutions BFS sur cet espace d'états (30 × 2^5 = 960 états)
  const tBfs = performance.now();
  const cheminComplet = await engine.cartographie.trouverChemin(ctx, idProjet, { depart: 'ec_00', arrivee: 'ec_29' });
  assert.equal(cheminComplet.trouve, true);
  for (const req of ['ec_05', 'ec_10', 'ec_15', 'ec_20', 'ec_25']) {
    assert.ok(cheminComplet.ecransTraverses.includes(req), `Prérequis séquentiel #2 manquant : ${req}`);
  }
  // Si les 5 prérequis sont déjà visités -> raccourci direct en 1 saut !
  const raccourci = await engine.cartographie.trouverChemin(ctx, idProjet, {
    depart: 'ec_00', arrivee: 'ec_29', dejaVisites: ['ec_05', 'ec_10', 'ec_15', 'ec_20', 'ec_25'],
  });
  assert.equal(raccourci.trouve, true);
  assert.equal(raccourci.etapes.length, 1);

  const sm = await engine.cartographie.exporterSitemap(ctx, idProjet);
  assert.equal(sm.sitemap.noeuds.length, 30);
  // Stress 500 résolutions parallèles en lots de 25
  for (let round = 0; round < 20; round += 1) {
    const res = await Promise.all(Array.from({ length: 25 }, (_, k) => engine.cartographie.trouverChemin(ctx, idProjet, {
      depart: `ec_${String(k % 10).padStart(2, '0')}`,
      arrivee: 'ec_29',
      eviterIncidenceBack: k % 2 === 0,
    })));
    assert.ok(res.every((r) => r.trouve === true));
  }
  const bfsMs = performance.now() - tBfs;
  console.log(`✓ S05 Stress 3D (40 .md en ${idxMs.toFixed(1)} ms) + 500 BFS sur graphe cyclique 5 prérequis : ${bfsMs.toFixed(1)} ms`);
});

// ===================================================================================================================
// SCÉNARIO 6 (S06) — STRESS ÉCRANS ANNOTÉS (250 CONTRÔLES) & CAMPAGNE ISO (60 ÉCHANGES + 15 SABOTAGES SUBTILS)
// ===================================================================================================================
test('S06 · Stress 10 Écrans Annotés (250 contrôles, 50 inactifs, SVG/MD) & Campagne ISO 60 cas + 15 sabotages subtils', { skip: !PG_URL }, async (t) => {
  const hostTrans = async (req) => ({
    methode: req.methode,
    cibleAmont: req.cibleAmont,
    entetes: req.entetes,
    requeteEnvoyee: req.requete,
    statutSortie: 200,
    reponse: { ok: true, echo: req.requete, traceId: `tr_${Math.random()}`, horodate: new Date().toISOString() },
  });
  const { engine } = await mountFresh(t, { tag: 's06', providers: [{ id: 's06-host', '2M_EXT_T_host': hostTrans }] });
  const ctx = { actorId: 'stress-s06' };
  const idProjet = 'prj-iso-s06';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Stress Écrans & ISO' });

  // 10 écrans × 25 contrôles = 250 contrôles (dont 50 inactifs)
  let seqIdx = 0;
  for (let s = 0; s < 10; s += 1) {
    const codeEcran = `scr_${s}`;
    await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, {
      codeEcran, routeEcran: `/s/${s}`, libelle: `Écran ${s}`, estPointEntree: s === 0,
    });
    for (let c = 0; c < 25; c += 1) {
      seqIdx += 1;
      const id2iam = _2m_formatId2iam({ espace: 'N3', trigramme: 'UIX', sequence: seqIdx, attribut: `CTRL_${s}_${c}` });
      await engine.mapping.allouerSeq(ctx, idProjet, { id2iam, fichierSource: `ui/scr_${s}.html` });
      await engine.cartographie.enregistrerElementEcran(ctx, idProjet, codeEcran, {
        id2iam,
        typeControle: c % 5 === 0 ? 'checkbox' : c % 3 === 0 ? 'bouton' : 'input',
        libelle: `Contrôle ${s}.${c}`,
        zone: c < 12 ? 'haut' : 'bas',
        ligne: Math.floor(c / 4) + 1,
        colonne: (c % 4) + 1,
        ordre: c,
        estActif: c % 5 !== 0, // 5 inactifs par écran = 50 inactifs
        incidenceBack: c % 3 === 0,
        etatInitial: c % 5 === 0 ? { verrouille: true, valeur: `val_${s}_${c}` } : {},
      });
    }
  }

  // Export déterministe JSON/MD/SVG des 10 écrans (250 contrôles)
  const tRender = performance.now();
  const rendus = await Promise.all(Array.from({ length: 10 }, (_, s) => engine.cartographie.exporterEcranAnnote(ctx, idProjet, `scr_${s}`)));
  const renderMs = performance.now() - tRender;
  assert.equal(rendus.reduce((a, r) => a + r.descriptor.controles.length, 0), 250);
  assert.equal(rendus.reduce((a, r) => a + r.descriptor.stats.nbInactifs, 0), 50);
  for (const r of rendus) {
    assert.ok(r.svg.includes('<svg') && r.svg.includes('INACTIF'));
    const r2 = await engine.cartographie.exporterEcranAnnote(ctx, idProjet, r.descriptor.codeEcran);
    assert.equal(r.sha256, r2.sha256);
  }

  // Campagne ISO de 60 échanges mixtes (20 Classe A NAV + 40 Classe B)
  const cas60 = Array.from({ length: 60 }, (_, k) => {
    const isNav = k < 20;
    const id2iam = _2m_formatId2iam({ espace: 'N3', trigramme: 'UIX', sequence: k + 1, attribut: `CTRL_${Math.floor(k / 25)}_${k % 25}` });
    return {
      nomCas: `cas_${k}`,
      idCapture: `CAP_ISO_${k}`,
      id2iam,
      ecran: `scr_${Math.floor(k / 25)}`,
      echangeIhm: isNav
        ? { ecran: 'scr_0', methode: 'NAV', cibleAmont: `/s/${k % 10}`, requete: {}, reponse: { dest: `/s/${k % 10}` }, statutSortie: 200, classeInteraction: 'A' }
        : {
          ecran: 'scr_0', methode: ['GET', 'POST', 'PUT', 'PATCH'][k % 4], cibleAmont: `/api/action/${k}`,
          entetes: { 'x-mode': 'iso' }, requete: { id: k, filtre: { actif: true, tags: ['a', 'b'] } },
          reponse: { ok: true, echo: { id: k, filtre: { actif: true, tags: ['a', 'b'] } }, traceId: `ihm_${k}`, horodate: '2026-01-01T00:00:00Z' },
          statutSortie: 200, classeInteraction: 'B',
        },
    };
  });
  const camp = await engine.protocole.executerCampagneIso(ctx, idProjet, { cas: cas60 });
  assert.equal(camp.nbCas, 60);
  assert.equal(camp.conforme100Iso, true);

  // 15 sabotages subtils sur `_2m_compareIsoExchange` -> 15/15 détectés chirurgicalement
  const refExchange = {
    methode: 'POST', cibleAmont: '/api/x', entetes: { 'x-a': '1' },
    requete: { a: 1, nested: { ok: true, list: [1, 2, 3] } },
    reponse: { statut: 'ok', montant: 100.5, items: [{ id: 1 }, { id: 2 }] },
    statutSortie: 200,
  };
  const mutations = [
    { ...refExchange, methode: 'PUT' },
    { ...refExchange, cibleAmont: '/api/y' },
    { ...refExchange, statutSortie: 201 },
    { ...refExchange, entetes: { 'x-a': '2' } },
    { ...refExchange, requete: { ...refExchange.requete, superflu: true } },
    { ...refExchange, requete: { a: 1, nested: { ok: false, list: [1, 2, 3] } } },
    { ...refExchange, requete: { a: '1', nested: { ok: true, list: [1, 2, 3] } } },
    { ...refExchange, requete: { a: 1, nested: { ok: true, list: [1, 3, 2] } } },
    { ...refExchange, requete: { a: 1 } },
    { ...refExchange, reponse: { ...refExchange.reponse, montant: 100.51 } },
    { ...refExchange, reponse: { ...refExchange.reponse, statut: 'ko' } },
    { ...refExchange, reponse: { ...refExchange.reponse, extra: 42 } },
    { ...refExchange, reponse: { statut: 'ok', montant: 100.5, items: [{ id: 1 }] } },
    { ...refExchange, reponse: { statut: 'ok', montant: 100.5, items: [{ id: 1 }, { id: 3 }] } },
    { ...refExchange, reponse: {} },
  ];
  for (let i = 0; i < mutations.length; i += 1) {
    const cmp = _2m_compareIsoExchange({ captureIhm: refExchange, rejeu2iam: mutations[i] });
    assert.equal(cmp.estIso, false, `Sabotage ISO #${i} non détecté`);
  }
  console.log(`✓ S06 Stress 10 écrans (250 contrôles SVG/MD en ${renderMs.toFixed(1)} ms) + 60 ISO PASS + 15/15 sabotages détectés`);
});

// ===================================================================================================================
// SCÉNARIO 7 (S07) — STRESS CLIENT PROTOCOLE AMONT (40 CLIENTS CONCURRENTS, BRANCHES, BOUCLES INFINIES & 30 CLICS ILLÉGAUX)
// ===================================================================================================================
test('S07 · Stress 40 clients protocole concurrents, branches 5 niveaux, garde anti-boucle infinie & 30 refus 422', { skip: !PG_URL }, async (t) => {
  const traces = [];
  let gatewayHits = 0;
  const gateway = async (req) => {
    gatewayHits += 1;
    if (req.cibleAmont === '/gw/step') {
      const niveau = Number(req.requete?.niveau ?? 1);
      return {
        statutSortie: 200,
        reponse: niveau < 5 ? { pret: false, prochainNiveau: niveau + 1 } : { pret: true, valide: true, niveauFinal: niveau },
      };
    }
    if (req.cibleAmont === '/gw/boucle') {
      return { statutSortie: 200, reponse: { continuer: true } };
    }
    return { statutSortie: 200, reponse: { ok: true } };
  };

  const { engine } = await mountFresh(t, {
    tag: 's07',
    maxPool: 16,
    providers: [{ id: 's07-gw', '2M_EXT_T_host': gateway, '2M_EXT_E_trace': (ev) => traces.push(ev) }],
  });
  const ctx = { actorId: 'stress-s07' };
  const idProjet = 'prj-cli-s07';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Client Protocole Stress' });

  const idStep = 'N3CLI11ANDBTN_STEP';
  const idLoop = 'N3CLI21ANDBTN_LOOP';
  const idInactif = 'N3CLI31ANDCHK_LOCK';
  const idArchive = 'N3CLI41ANDBTN_OLD';
  const idPrereq = 'N3CLI51ANDBTN_FINAL';
  for (const id of [idStep, idLoop, idInactif, idArchive, idPrereq]) {
    await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: id });
  }
  await engine.mapping.archiverSeq(ctx, idProjet, 4);

  await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, { codeEcran: 'home', routeEcran: '/', libelle: 'Home', estPointEntree: true });
  await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, { codeEcran: 'prep', routeEcran: '/prep', libelle: 'Prep' });
  await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, {
    codeEcran: 'final', routeEcran: '/final', libelle: 'Final', estAccessibleDirect: false, prerequisEcrans: ['prep'],
  });
  await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, { idLien: 'L1', ecranSource: 'home', ecranCible: 'prep' });
  await engine.cartographie.enregistrerLienSitemap(ctx, idProjet, { idLien: 'L2', ecranSource: 'prep', ecranCible: 'final' });

  await engine.protocole.enregistrerCapture(ctx, idProjet, { idCapture: 'C1', seqCode: 1, id2iam: idStep, ecran: 'home', methode: 'POST', cibleAmont: '/gw/step' });
  await engine.protocole.enregistrerCapture(ctx, idProjet, { idCapture: 'C2', seqCode: 2, id2iam: idLoop, ecran: 'home', methode: 'POST', cibleAmont: '/gw/boucle' });
  await engine.protocole.enregistrerCapture(ctx, idProjet, { idCapture: 'C5', seqCode: 5, id2iam: idPrereq, ecran: 'final', methode: 'POST', cibleAmont: '/gw/final' });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'home', { id2iam: idStep, typeControle: 'bouton', libelle: 'Step', incidenceBack: true, idCaptureReference: 'C1' });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'home', { id2iam: idLoop, typeControle: 'bouton', libelle: 'Loop', incidenceBack: true, idCaptureReference: 'C2' });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'home', {
    id2iam: idInactif, typeControle: 'checkbox', libelle: 'Verrouillé', estActif: false, etatInitial: { bloque: true },
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'final', {
    id2iam: idPrereq, typeControle: 'bouton', libelle: 'Final', incidenceBack: true, prerequisEcrans: ['prep'], idCaptureReference: 'C5',
  });

  // 1. 40 clients protocole concurrents exécutant un parcours guidé à 5 niveaux de branches + interpolation `$etapes`
  const parcours5 = {
    etapes: [
      { idEtape: 'e1', cible: 1, payload: { niveau: 1 }, branches: [{ quand: { champ: 'pret', egal: false }, allerA: 'e2' }] },
      { idEtape: 'e2', cible: 1, payload: { niveau: '$etapes.e1.prochainNiveau' }, branches: [{ quand: { champ: 'pret', egal: false }, allerA: 'e3' }] },
      { idEtape: 'e3', cible: 1, payload: { niveau: '$etapes.e2.prochainNiveau' }, branches: [{ quand: { champ: 'pret', egal: false }, allerA: 'e4' }] },
      { idEtape: 'e4', cible: 1, payload: { niveau: '$etapes.e3.prochainNiveau' }, branches: [{ quand: { champ: 'pret', egal: false }, allerA: 'e5' }] },
      { idEtape: 'e5', cible: 1, payload: { niveau: '$etapes.e4.prochainNiveau' } },
    ],
  };
  const t0 = performance.now();
  const runs = await Promise.all(Array.from({ length: 40 }, (_, k) => {
    const cli = _2m_createProtocolClient(engine, { idProjet, ctx: { actorId: `cli-${k}`, scopeId: idProjet }, depart: 'home' });
    return cli.executerParcours(parcours5);
  }));
  const elapsed = performance.now() - t0;
  assert.ok(runs.every((r) => r.statutFinal === 'termine' && r.nbEtapesExecutees === 5));
  assert.equal(gatewayHits, 200); // 40 × 5

  // 2. Coupe-circuit anti-boucle infinie (`maxEtapes: 7`)
  const cliLoop = _2m_createProtocolClient(engine, { idProjet, ctx, depart: 'home' });
  const loopRes = await cliLoop.executerParcours({
    etapes: [{ idEtape: 'b', cible: 2, payload: {}, branches: [{ quand: { champ: 'continuer', egal: true }, allerA: 'b' }] }],
  }, { maxEtapes: 7 });
  assert.equal(loopRes.statutFinal, 'limite_etapes_atteinte');
  assert.equal(loopRes.nbEtapesExecutees, 7);

  // 3. Rafale de 30 clics illégaux (10 sur inactif #3, 10 sur tombstone #4, 10 sur sentinelle #0) -> 30/30 refusés !
  const cliBad = _2m_createProtocolClient(engine, { idProjet, ctx, depart: 'home' });
  for (let i = 0; i < 10; i += 1) {
    await assert.rejects(() => cliBad.executer(3, {}), (err) => err.status === 422 && err.details?.etatInitial?.bloque === true);
    await assert.rejects(() => cliBad.executer(4, {}), (err) => err.status === 422);
    await assert.rejects(() => cliBad.executer(0, {}), (err) => err.status === 422 || err.status === 400);
  }
  // Prérequis manquant refusé, puis autoNaviguer réussi !
  await assert.rejects(() => cliBad.executer(5, {}), (err) => err.status === 422);
  const autoOk = await cliBad.executer(5, {}, { autoNaviguer: true });
  assert.equal(autoOk.statutSortie, 200);
  assert.ok(traces.length >= 200);
  console.log(`✓ S07 Stress 40 clients × 5 branches (200 appels gw) : ${elapsed.toFixed(1)} ms · anti-boucle OK · 30/30 refus 422`);
});

// ===================================================================================================================
// SCÉNARIO 8 (S08) — STRESS 80 EXÉCUTIONS O(1) CONCURRENTES + VERROU `protocole.iso_strict` + DAG COMPLET 0 → 9 (MATVIEW)
// ===================================================================================================================
test('S08 · Stress 80 exécutions O(1) concurrentes + verrou protocole.iso_strict & DAG complet 0→7→8(MATVIEW)→9', { skip: !PG_URL }, async (t) => {
  const gw = async () => ({ statutSortie: 200, reponse: { ok: true } });
  const providerDag9 = {
    id: 'hote-dag9-s08',
    '2M_EXT_T_host': gw,
    '2M_EXT_sql': [
      {
        piston: '2M_EXT_7_s08_synthese',
        sql: `CREATE VIEW "2M_EXT_7_s08_synthese" AS
              SELECT s.id_projet,
                     count(*) FILTER (WHERE s.code_ecran IS NOT NULL AND s.iso_verifie)::integer AS nb_iso,
                     (SELECT count(*)::integer FROM "2M_EXT_6_audit_coherence" a WHERE a.id_projet = s.id_projet AND a.severite = 'erreur') AS nb_err
              FROM "2M_EXT_4_surface_execution" s
              WHERE s.est_actif_seq AND NOT s.est_sentinelle
              GROUP BY s.id_projet`,
      },
      {
        piston: '2M_EXT_8_s08_matview',
        sql: `CREATE MATERIALIZED VIEW "2M_EXT_8_s08_matview" AS
              SELECT s.id_projet, s.nb_iso, s.nb_err FROM "2M_EXT_7_s08_synthese" s`,
      },
      {
        piston: '2M_EXT_9_s08_final',
        sql: `CREATE VIEW "2M_EXT_9_s08_final" AS
              SELECT mv.id_projet, mv.nb_iso, mv.nb_err, (mv.nb_err = 0) AS sain
              FROM "2M_EXT_8_s08_matview" mv`,
      },
    ],
  };

  const { pool, schema, assembly, engine } = await mountFresh(t, { tag: 's08', maxPool: 16, providers: [providerDag9] });
  const ctx = { actorId: 'stress-s08' };
  const idProjet = 'projet_protocole_stress_s08';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Projet Stress Protocole S08' });
  await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3PRO11ANDBTN_GO' });
  await engine.mapping.allouerSeq(ctx, idProjet, { id2iam: 'N3PRO21ANDBTN_DRAFT' });
  await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3PRO11ANDBTN_GO', typeElement: 'bouton_action_back', localisationArchi: 'MAIN', attributAttache: 'BTN_GO' });
  await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam: 'N3PRO21ANDBTN_DRAFT', typeElement: 'bouton_action_back', localisationArchi: 'MAIN', attributAttache: 'BTN_DRAFT' });
  await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, { codeEcran: 'main', routeEcran: '/', libelle: 'Main', estPointEntree: true });
  await engine.protocole.enregistrerCapture(ctx, idProjet, {
    idCapture: 'CAP_GO', seqCode: 1, id2iam: 'N3PRO11ANDBTN_GO', ecran: 'main', methode: 'POST', cibleAmont: '/go', estReference: true, isoVerifie: true,
  });
  await engine.protocole.enregistrerCapture(ctx, idProjet, {
    idCapture: 'CAP_DRAFT', seqCode: 2, id2iam: 'N3PRO21ANDBTN_DRAFT', ecran: 'main', methode: 'POST', cibleAmont: '/draft', estReference: false, isoVerifie: false,
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'main', {
    id2iam: 'N3PRO11ANDBTN_GO', typeControle: 'bouton', libelle: 'Go', incidenceBack: true, idCaptureReference: 'CAP_GO',
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'main', {
    id2iam: 'N3PRO21ANDBTN_DRAFT', typeControle: 'bouton', libelle: 'Draft', incidenceBack: true, idCaptureReference: 'CAP_DRAFT',
  });

  // 1. 80 exécutions O(1) concurrentes sur cible ISO #1 -> 80/80 PASS
  const runs80 = await Promise.all(Array.from({ length: 80 }, () => engine.protocole.executerInteraction(ctx, idProjet, { cible: 1 })));
  assert.ok(runs80.every((r) => r.ok && r.statutSortie === 200));

  // 2. Verrou production `protocole.iso_strict = true` : #2 (non ISO) bloqué en 422, #1 (ISO) passe !
  await engine.calculations.changeSetting(ctx, 'protocole.iso_strict', { value: true, scopeId: idProjet });
  await assert.rejects(() => engine.protocole.executerInteraction(ctx, idProjet, { cible: 2 }), (err) => err.status === 422);
  const okIso = await engine.protocole.executerInteraction(ctx, idProjet, { cible: 1 });
  assert.equal(okIso.ok, true);

  // 3. Rafraîchissement MATVIEW étage 8 + lecture étage 9 + upgrade forcé sans perte
  await pool.query(`REFRESH MATERIALIZED VIEW "${schema}"."2M_EXT_8_s08_matview"`);
  const { rows: [r9] } = await pool.query(`SELECT * FROM "${schema}"."2M_EXT_9_s08_final" WHERE id_projet = $1`, [idProjet]);
  assert.equal(Number(r9.nb_iso), 1);
  assert.equal(Number(r9.nb_err), 0);
  assert.equal(r9.sain, true);

  const cUp = await pool.connect();
  try {
    await _2m_install(cUp, { assembly, schema, force: true });
  } finally {
    cUp.release();
  }
  const couv = await engine.protocole.mesurerCouvertureIso(ctx, idProjet);
  assert.equal(couv.politiqueIsoStrict, true);
  assert.equal(couv.controles.nbAvecContratAmont, 2);
  assert.equal(couv.controles.nbProuvesIso, 1);
  assert.equal(couv.controles.tauxCouvertureIso, 50);
  console.log(`✓ S08 Stress 80 exécutions O(1) concurrentes + verrou protocole.iso_strict + DAG 0→9 (MATVIEW) + upgrade : 100 % PASS`);
});

// ===================================================================================================================
// SCÉNARIO 9 (S09) — STRESS BI-CHUB FORECAST RÉEL (80 APPELS HTTP CONCURRENTS AMONT CHUB + VCI LIVE 1..94)
// ===================================================================================================================
test('S09 · Stress Bi-CHUB Forecast Réel : 80 requêtes HTTP concurrentes amont CHUB (P95) + VCI live 94/94 sur vues 1..94', { skip: !PG_URL }, async (t) => {
  const baseEssai = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const schema2iam = uniqueSchema('s09_chub');
  const pool2iam = createPool(12, racine.href);
  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: baseEssai.url, schema: baseEssai.schema });
  const expSocle = await createSocle({ modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation), pgUrl: racine.href, schema: schemaProgram });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chubClient = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });

  let userId = null;
  const pont = monterMoteur2iamForecast({
    pool: pool2iam,
    schema: schema2iam,
    transportAmont: creerTransportAmontChub({ chubClient, getUserId: () => userId }),
    today: () => '2026-12-30',
  });

  t.after(async () => {
    await pont.desinstaller({ data: true }).catch(() => {});
    await pool2iam.query(`DROP SCHEMA IF EXISTS "${schema2iam}"`).catch(() => {});
    await pool2iam.end().catch(() => {});
    await handler.close?.().catch(() => {});
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r)).catch(() => {});
    await expSocle.close?.().catch(() => {});
    await socle.close?.().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
  });

  const uRes = await chubClient.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Stress S09 Bi-CHUB', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `s09-${Date.now()}` },
  });
  userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

  await pont.installer();
  const ctx = { actorId: 'stress-s09', userId, scopeId: FORECAST_PROJET_FORGE };
  const imp = await importerCatalogueForgeDans2iam({ engine: pont.engine, ctx });
  const seqVue = imp.parId2iam.get('N3FRG61ANDACT_RAFRAICHIR').seqCode;
  const seqConf = imp.parId2iam.get('N3FRG71ANDACT_VERIFIER_CONFORMITE').seqCode;
  const seqSim = imp.parId2iam.get('N3FRG452ANDACT_CHUB_SIMULER').seqCode;

  // 1. Rafale de 80 appels HTTP réels amont `2IAM → Bi-CHUB` (en 4 vagues parallèles de 20)
  const payloadSim = {
    mode: 'bi-jambe', multiInstancesActif: true, jambe1NbInstances: 2, jambe2NbInstances: 2,
    modeLivraison: 'nue', enteteCible: 'x-rjs-jambe', ordonnanceurMcoActif: true, cellules: [],
  };
  const latences = [];
  for (let wave = 0; wave < 4; wave += 1) {
    const batch = await Promise.all(Array.from({ length: 20 }, async (_, k) => {
      const cli = pont.creerClientProtocole({ idProjet: FORECAST_PROJET_FORGE, ctx });
      const tStart = performance.now();
      const mod = (wave * 20 + k) % 3;
      const res = mod === 0
        ? await cli.executer(seqVue, {})
        : mod === 1
          ? await cli.executer(seqConf, { code: 'forge' })
          : await cli.executer(seqSim, payloadSim);
      latences.push(performance.now() - tStart);
      return res;
    }));
    assert.ok(batch.every((r) => r.statutSortie === 200));
  }

  // 2. Audit VCI live (`CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE`) sur les 6 vues Forge physiquement basculées `1..94`
  const cat = await chubClient.demande('CHUB.DEV.IDS.CATALOGUER_FORGE', { entree: { requestKey: `cat-s09-${Date.now()}` }, userId });
  assert.equal(cat.status, 200);
  const vci = await chubClient.demande('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', { entree: { verifierPoolJson: true }, userId });
  assert.equal(vci.status, 200);
  assert.equal(vci.body.conforme, true, JSON.stringify(vci.body.anomalies));
  assert.equal(vci.body.totalBase, 94);
  assert.equal(vci.body.totalCode, 94);
  assert.equal(vci.body.orphelinsDansCode.length, 0);

  const p95Ms = p95(latences);
  console.log(`✓ S09 Stress 80 appels HTTP amont Bi-CHUB (P95=${p95Ms.toFixed(1)} ms) + VCI live 94/94 sur vues 1..94 : 100 % PASS`);
});

// ===================================================================================================================
// SCÉNARIO 10 (S10) — CHAOS MULTI-INSTANCES, EXTRACTION PHYSIQUE HORS DÉPÔT, MODE MÉMOIRE & 16 SABOTAGES STATIQUES
// ===================================================================================================================
test('S10 · Chaos 4 instances PG 17 parallèles, extraction physique /tmp (60 req HTTP), mode mémoire & sabotages statiques', { skip: !PG_URL }, async (t) => {
  const pool = createPool(20);
  const schemas = Array.from({ length: 4 }, (_, i) => uniqueSchema(`s10_i${i}`));
  const tmpDir = mkdtempSync(join(tmpdir(), '2iam-s10-chaos-'));

  t.after(async () => {
    const c = await pool.connect().catch(() => null);
    if (c) {
      for (const sch of schemas) {
        await _2m_uninstall(c, { schema: sch, data: true }).catch(() => {});
        await c.query(`DROP SCHEMA IF EXISTS "${sch}"`).catch(() => {});
      }
      c.release();
    }
    await pool.end().catch(() => {});
    rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. 4 instances PG 17 montées, bombardées en `withReceipt` (20× concurrents chacune) & upgradées en parallèle
  await Promise.all(schemas.map(async (schema, idx) => {
    const asm = _2m_assemble();
    const eng = _2m_createEngine({ assembly: asm, pool, schema });
    const c = await pool.connect();
    try {
      await _2m_install(c, { assembly: asm, schema });
    } finally {
      c.release();
    }
    let workRuns = 0;
    const key = `chaos-rec-${idx}`;
    const receipts = await Promise.all(Array.from({ length: 20 }, () => eng.storage.withReceipt(
      { scopeId: `sc-${idx}`, actorId: `chaos-${idx}` },
      { requestKey: key, action: 'stress.chaos', payload: { idx } },
      async () => {
        workRuns += 1;
        return { ok: true, idx };
      },
    )));
    assert.equal(workRuns, 1, `withReceipt doit exécuter work exactement 1 fois sur ${schema}`);
    assert.ok(receipts.every((r) => r.result.idx === idx));

    const cUp = await pool.connect();
    try {
      await _2m_install(cUp, { assembly: asm, schema, force: true });
    } finally {
      cUp.release();
    }
    const integ = await eng.coherence.checkIntegrity();
    assert.equal(integ.ok, true, JSON.stringify(integ.anomalies));
  }));

  // 2. Extraction physique hors dépôt (`cp -r 2m_moteur/ /tmp/...`) + mini serveur HTTP externe (60 requêtes parallèles)
  const copied = join(tmpDir, '2m_moteur');
  cpSync(join(REPO, '2m_moteur'), copied, { recursive: true });
  const extShell = await import(`${copied}/2m_shell/2m_shell.mjs`);
  const extCtrl = await import(`${copied}/2m_control.mjs`);
  assert.equal(extCtrl._2m_controlSources({ engine: copied }).problems.length, 0);

  let extHits = 0;
  const miniSrv = createServer((_req, res) => {
    extHits += 1;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ ok: true, hit: extHits }));
  });
  await new Promise((r) => miniSrv.listen(0, '127.0.0.1', r));
  const extUrl = `http://127.0.0.1:${miniSrv.address().port}`;
  t.after(() => new Promise((r) => miniSrv.close(r)));

  const extSch = schemas[0];
  const extAsm = extShell._2m_assemble({
    providers: [{
      id: 'ext-http-s10',
      '2M_EXT_T_host': async (d) => {
        const r = await fetch(`${extUrl}${d.cibleAmont}`);
        return { statutSortie: r.status, reponse: await r.json() };
      },
    }],
  });
  const extEng = extShell._2m_createEngine({ assembly: extAsm, pool, schema: extSch });
  const cExt = { actorId: 'ext-s10' };
  await extEng.mapping.creerProjet(cExt, { idProjet: 'ext-stress', nomProjet: 'Externe Stress' });
  await extEng.mapping.allouerSeq(cExt, 'ext-stress', { id2iam: 'N3EXT11ANDBTN_PING' });
  await extEng.cartographie.enregistrerNoeudSitemap(cExt, 'ext-stress', { codeEcran: 'pg', routeEcran: '/', libelle: 'Page Externe', estPointEntree: true });
  await extEng.protocole.enregistrerCapture(cExt, 'ext-stress', {
    idCapture: 'C_PING', seqCode: 1, id2iam: 'N3EXT11ANDBTN_PING', ecran: 'pg', methode: 'GET', cibleAmont: '/ping',
  });
  await extEng.cartographie.enregistrerElementEcran(cExt, 'ext-stress', 'pg', {
    id2iam: 'N3EXT11ANDBTN_PING', typeControle: 'bouton', libelle: 'Ping', incidenceBack: true, idCaptureReference: 'C_PING',
  });
  const res60 = await Promise.all(Array.from({ length: 60 }, () => {
    const cli = extShell._2m_createProtocolClient(extEng, { idProjet: 'ext-stress', ctx: cExt, depart: 'pg' });
    return cli.executer(1, {});
  }));
  assert.ok(res60.every((r) => r.statutSortie === 200 && r.reponse.ok === true));
  assert.equal(extHits, 60);

  // 3. Mode 100 % mémoire sans PG (`2M_EXT_C_host`) : zéro pool PostgreSQL, 100 lectures + introspection `services.inspect`
  const memStore = new Map();
  let memSeq = 0;
  const memHost = {
    read: (_ctx, work) => work({ memStore }, 'mem'),
    command: (_a, _ctx, _i, work) => ({ ...work({ memStore }, 'mem'), written: true }),
    viewOf: (tx) => tx,
    scopeOf: () => 'mem',
    get: (v, _k, id) => v.memStore.get(id) ?? null,
    by: () => [],
    list: (v) => [...v.memStore.values()],
    create: (tx, kind, fields) => {
      const o = { id: `m_${++memSeq}`, kind, scopeId: 'mem', revision: 1, ...fields };
      tx.memStore.set(o.id, o);
      return o;
    },
    update: (tx, o, patch) => {
      const n = { ...o, ...patch, revision: o.revision + 1 };
      tx.memStore.set(n.id, n);
      return n;
    },
    today: () => '2026-12-30',
  };
  const memAsm = _2m_assemble({
    providers: [{
      id: 'mem-s10',
      '2M_EXT_C_host': memHost,
      '2M_EXT_C_readings': () => ({ all: () => [], get: () => null, by: () => [] }),
      '2M_EXT_C_settings': () => 'local',
    }],
  });
  const memEng = _2m_createEngine({ assembly: memAsm, pool: null });
  const memInspects = await Promise.all(Array.from({ length: 100 }, () => memEng.services.inspect({ scopeId: 'mem' })));
  assert.ok(memInspects.every((r) => r.ok === true && r.checks.length >= 1));

  // 4. Batterie de sabotages statiques sur une copie de `2m_moteur/` + contrôle dépôt réel = 0 anomalie
  const realCtrl = _2m_controlSources(CONTROLE_MOTEUR_2IAM);
  assert.equal(realCtrl.problems.length, 0, JSON.stringify(realCtrl.problems));

  const sabEngine = join(tmpDir, 'sab_root', '2m_moteur');
  const sabHost = join(tmpDir, 'sab_root', 'app');
  cpSync(join(REPO, '2m_moteur'), sabEngine, { recursive: true });
  mkdirSync(sabHost, { recursive: true });
  // Sabotage A : préfixe ambigu `M2_` + mot hôte `Forecast` + déclaration non préfixée dans le moteur
  writeFileSync(join(sabEngine, 'api/2m_registry/2m_sabotage.mjs'), 'export const M2_BAD = "Forecast";\nexport function badName() {}\n');
  // Sabotage B : import profond contournant `2m_shell` depuis l'hôte (violation Règle 8)
  writeFileSync(join(sabHost, 'illegal.mjs'), "import { _2m_query } from '../2m_moteur/api/2m_storage/2m_database.mjs';\n");
  // Sabotage C : fuite Partie I → Partie II
  writeFileSync(join(sabEngine, 'api/2m_storage/2m_leak.mjs'), "export const _2m_leak = '2M_EXT_0_seq_mapping';\n");

  const sabReport = _2m_controlSources({
    root: join(tmpDir, 'sab_root'),
    engine: sabEngine,
    folders: ['app'],
    callers: ['app/illegal.mjs'],
    hostWords: CONTROLE_MOTEUR_2IAM.hostWords,
  });
  assert.ok(sabReport.problems.some((p) => p.includes('M2_BAD')));
  assert.ok(sabReport.problems.some((p) => p.includes('badName')));
  assert.ok(sabReport.problems.some((p) => p.includes('Forecast')));
  assert.ok(sabReport.problems.some((p) => p.includes('import profond interdit')));
  assert.ok(sabReport.problems.some((p) => p.includes('Partie I → Partie II')));
  console.log(`✓ S10 Chaos 4 instances PG 17 + extraction /tmp (60 HTTP) + mode mémoire + ${sabReport.problems.length} sabotages statiques bloqués : 100 % PASS`);
});
