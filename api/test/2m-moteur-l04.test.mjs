// Essais réels PG 17 + Disque — Lot L04 : Réconciliation Code Hôte ↔ `2M_*` (Parseur d'attributs configurable,
// Shadow Workspace + verrou SHA-256 anti-édition concurrente, Preuve Aller-Retour bit-à-bit,
// Lockfile déterministe `2iam-mapping.lock.json` & Projection RAM contiguë `entries[0..N]` en O(1) < 0,001 ms).
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8) · PG 17 avec `-c search_path=` vide.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import pg from 'pg';

import {
  _2M_LOCKFILE_SCHEMA,
  _2M_SHADOW_MANIFEST_FILE,
  _2m_assemble,
  _2m_checksumSeq,
  _2m_createEngine,
  _2m_formatId2iam,
  _2m_install,
  _2m_parseAttributes,
  _2m_parseLockfile,
  _2m_projectionFromLockfile,
  _2m_rewriteAttributes,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL04(t, tag = 'l04') {
  const schema = `2IAM_${tag}_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 8, options: '-c search_path=' });
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await pool.end();
    }
  });
  return { schema, pool };
}

function creerDossierTemp(t, prefix = '2iam-l04-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

async function installerMoteur(pool, schema) {
  const assembly = _2m_assemble({ locale: 'fr' });
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }
  return { assembly, moteur: _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' }) };
}

// =================================================================================================
// 1. PARSEUR D'ATTRIBUTS CONFIGURABLE & PRÉSERVATION BIT-À-BIT (CRLF, GUILLEMETS, SENTINELLE 0)
// =================================================================================================
test('L04 · Parseur d’attributs (data-2iam, [rjs2iam], @2iam, object-prop), préservation CRLF & détection sentinelle 0 / invalides', () => {
  const source = [
    '<section data-2iam="1" my-data-2iam="999">',
    '  <button [rjs2iam]="2" [rjs2iam]=\'3\' [rjs2iam]="\'4\'">Sauver</button>',
    '  <!-- @2iam(5) et @2iam("N3FRG01END") -->',
    '  <span data-2iam="0" data-2iam="N3FRG012END">Anomalies</span>',
    '</section>',
  ].join('\r\n'); // fins de ligne CRLF volontaires !

  const tokens = _2m_parseAttributes(source, { bindAttributes: ['rjs2iam'] });
  assert.equal(tokens.length, 8);
  assert.deepEqual(tokens.map((t) => [t.syntax, t.kind, t.value]), [
    ['html-data', 'sequence', '1'],
    ['bracket-attr', 'sequence', '2'],
    ['bracket-attr', 'sequence', '3'],
    ['bracket-attr', 'sequence', '4'],
    ['annotation', 'sequence', '5'],
    ['annotation', 'id_2iam', 'N3FRG01END'],
    ['html-data', 'sentinel_interdite', '0'],
    ['html-data', 'invalide', 'N3FRG012END'],
  ]);
  // Vérifie que `my-data-2iam="999"` n'a généré AUCUN faux positif !
  assert.equal(tokens.some((t) => t.value === '999'), false);

  // Aller-retour pur avec `_2m_rewriteAttributes` préservant CRLF et styles de guillemets exacts.
  const mapSeqToId = new Map([
    [1, 'N3FRG01END'],
    [2, 'N3FRG11ANDBTN_A'],
    [3, 'N3FRG21ANDBTN_B'],
    [4, 'N3FRG31ANDBTN_C'],
    [5, 'N2FAP01ANDBACK_SAVE'],
  ]);
  const mapIdToSeq = new Map([...mapSeqToId.entries()].map(([s, id]) => [id, s]));

  const cleanSource = source.replace(' data-2iam="0" data-2iam="N3FRG012END"', '').replace(' et @2iam("N3FRG01END")', '');
  const t1 = _2m_parseAttributes(cleanSource, { bindAttributes: ['rjs2iam'] });
  const { content: hydrated, replacements: r1 } = _2m_rewriteAttributes(cleanSource, t1, (tok) => mapSeqToId.get(tok.seqCode));
  assert.equal(r1, 5);
  assert.ok(hydrated.includes('[rjs2iam]="\'N3FRG31ANDBTN_C\'"'));
  assert.ok(hydrated.includes('data-2iam="N3FRG01END"'));
  assert.ok(hydrated.includes('@2iam(N2FAP01ANDBACK_SAVE)'));

  const t2 = _2m_parseAttributes(hydrated, { bindAttributes: ['rjs2iam'] });
  const { content: back, replacements: r2 } = _2m_rewriteAttributes(hydrated, t2, (tok) => mapIdToSeq.get(tok.id2iam));
  assert.equal(r2, 5);
  assert.equal(back, cleanSource); // Égalité BIT-À-BIT stricte (CRLF, espaces, guillemets simples/doubles) !
});

// =================================================================================================
// 2. SHADOW WORKSPACE SUR DISQUE : HYDRATATION, PREUVE ALLER-RETOUR & AUTO-ALLOCATION NOUVEAUX IDS
// =================================================================================================
test('L04 · Shadow Workspace sur disque : hydratation 1..N → id_2iam, preuve aller-retour & réplication avec auto-allocation nouveaux IDs', async (t) => {
  const { schema, pool } = ouvrirBaseL04(t, 'l04_shadow');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-l04' };
  const root = creerDossierTemp(t);
  const sourceDir = join(root, 'src');
  const shadowDir = join(root, 'shadow');
  mkdirSync(join(sourceDir, 'web'), { recursive: true });
  mkdirSync(join(sourceDir, 'api'), { recursive: true });

  await moteur.mapping.creerProjet(ctx, { idProjet: 'app-forge', nomProjet: 'Application Pilote' });
  await moteur.mapping.allouerSeq(ctx, 'app-forge', { id2iam: 'N3FRG01END', fichierSource: 'web/page.html' });
  await moteur.mapping.allouerSeq(ctx, 'app-forge', { id2iam: 'N3FRG11ANDBTN_SAUVER', fichierSource: 'web/page.html' });
  await moteur.mapping.allouerSeq(ctx, 'app-forge', { id2iam: 'N2FAP01ANDBACK_SAUVER', fichierSource: 'api/service.mjs' });

  const pageInitiale = '<main data-2iam="1">\n  <button [rjs2iam]="\'2\'">Enregistrer</button>\n</main>\n';
  const serviceInitial = '// @2iam(3)\nexport function sauver() { return true; }\n';
  writeFileSync(join(sourceDir, 'web/page.html'), pageInitiale, 'utf8');
  writeFileSync(join(sourceDir, 'api/service.mjs'), serviceInitial, 'utf8');

  // 1. Hydratation vers `shadowDir` via le levier `POST /reconciliation/projets/:id/hydrater`.
  const hyd = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/reconciliation/projets/app-forge/hydrater',
    body: { sourceDir, shadowDir, parseurOptions: { bindAttributes: ['rjs2iam'] } },
  });
  assert.equal(hyd.stats.nbFichiers, 2);
  assert.equal(hyd.stats.nbRemplacements, 3);
  assert.equal(existsSync(join(shadowDir, _2M_SHADOW_MANIFEST_FILE)), true);
  // Les sources d'origine sont STRICTEMENT intactes !
  assert.equal(readFileSync(join(sourceDir, 'web/page.html'), 'utf8'), pageInitiale);
  // Le Shadow Workspace contient bien les IDs 2IAM complets !
  assert.equal(
    readFileSync(join(shadowDir, 'web/page.html'), 'utf8'),
    '<main data-2iam="N3FRG01END">\n  <button [rjs2iam]="\'N3FRG11ANDBTN_SAUVER\'">Enregistrer</button>\n</main>\n',
  );
  assert.equal(
    readFileSync(join(shadowDir, 'api/service.mjs'), 'utf8'),
    '// @2iam(N2FAP01ANDBACK_SAUVER)\nexport function sauver() { return true; }\n',
  );

  // 2. Preuve aller-retour pure (`dehydrater(hydrater(f)) === f` + invariance Σ(seq)).
  const preuve1 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/reconciliation/projets/app-forge/prouver',
    body: { sourceDir, parseurOptions: { bindAttributes: ['rjs2iam'] } },
  });
  assert.equal(preuve1.ok, true);
  assert.equal(preuve1.invarianceSeq, true);
  assert.deepEqual(preuve1.differences, []);
  assert.equal(preuve1.checksumAvant.checksumSha256, preuve1.checksumBase.checksumSha256);

  // 3. L'IA édite dans `shadowDir` et introduit 2 NOUVEAUX éléments avec de vrais IDs 2IAM complets !
  writeFileSync(
    join(shadowDir, 'web/page.html'),
    '<main data-2iam="N3FRG01END">\n  <button [rjs2iam]="\'N3FRG11ANDBTN_SAUVER\'">Enregistrer</button>\n  <button [rjs2iam]="\'N3FRG21ANDBTN_EXPORTER\'">Exporter</button>\n</main>\n',
    'utf8',
  );
  writeFileSync(
    join(shadowDir, 'api/service.mjs'),
    '// @2iam(N2FAP01ANDBACK_SAUVER)\nexport function sauver() { return true; }\n// @2iam(N2FAP11ANDBACK_EXPORTER)\nexport function exporter() { return []; }\n',
    'utf8',
  );

  // 4. Réplication vers `sourceDir` : auto-alloue `seqCode = 4` et `5`, et réécrit `sourceDir` en séquences `1..5` !
  const rep = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/reconciliation/projets/app-forge/repliquer',
    body: { sourceDir, shadowDir },
  });
  assert.equal(rep.preuveOk, true);
  assert.equal(rep.stats.nbNouvellesAllocations, 2);
  assert.deepEqual(rep.nouvellesAllocations.map((a) => a.seqCode).sort((a, b) => a - b), [4, 5]);
  assert.equal(rep.checksumApres.nbActifs, 5);
  assert.equal(rep.checksumApres.sommeSeq, 15); // 1+2+3+4+5

  // Le code source ne porte STRICTEMENT que des séquences `1..5` !
  const pageFinale = readFileSync(join(sourceDir, 'web/page.html'), 'utf8');
  const serviceFinal = readFileSync(join(sourceDir, 'api/service.mjs'), 'utf8');
  assert.equal(pageFinale.includes('N3FRG'), false);
  assert.equal(serviceFinal.includes('N2FAP'), false);
  assert.ok(pageFinale.includes('data-2iam="1"'));
  assert.ok(pageFinale.includes('[rjs2iam]="\'2\'"'));
  assert.ok(pageFinale.includes('[rjs2iam]="\'5\'"') || pageFinale.includes('[rjs2iam]="\'4\'"'));

  // Une nouvelle preuve aller-retour sur le code source enrichi passe à 100 % !
  const preuve2 = await moteur.reconciliation.prouverAllerRetour(ctx, 'app-forge', {
    sourceDir,
    parseurOptions: { bindAttributes: ['rjs2iam'] },
  });
  assert.equal(preuve2.ok, true);
  assert.equal(preuve2.checksumAvant.checksumSha256, rep.checksumApres.checksumSha256);
});

// =================================================================================================
// 3. VERROU SHA-256 ANTI-ÉDITION CONCURRENTE (409), ATOMICITÉ, TOMBSTONE & GARDE `2M_EXT_G`
// =================================================================================================
test('L04 · Verrou SHA-256 anti-édition humaine concurrente (409 STALE_VERSION), atomicité totale, rejet tombstone/sentinelle & garde 2M_EXT_G', async (t) => {
  const { schema, pool } = ouvrirBaseL04(t, 'l04_lock');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-lock' };
  const root = creerDossierTemp(t);
  const sourceDir = join(root, 'src');
  const shadowDir = join(root, 'shadow');
  mkdirSync(sourceDir, { recursive: true });

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-sec', nomProjet: 'Sécurité Réplication' });
  await moteur.mapping.allouerSeq(ctx, 'proj-sec', { id2iam: 'N3SEC01END', fichierSource: 'a.html' });
  await moteur.mapping.allouerSeq(ctx, 'proj-sec', { id2iam: 'N3SEC11END', fichierSource: 'b.html' });
  await moteur.mapping.allouerSeq(ctx, 'proj-sec', { id2iam: 'N3SEC21END', fichierSource: 'c.html' });
  await moteur.mapping.archiverSeq(ctx, 'proj-sec', 3); // seq 3 = tombstone !

  writeFileSync(join(sourceDir, 'a.html'), '<div data-2iam="1">A</div>\n', 'utf8');
  writeFileSync(join(sourceDir, 'b.html'), '<div data-2iam="2">B</div>\n', 'utf8');

  await moteur.reconciliation.hydraterEspace(ctx, 'proj-sec', { sourceDir, shadowDir });

  // Shadow modifie `a.html`, mais un humain modifie `b.html` en parallèle dans `sourceDir` !
  writeFileSync(join(shadowDir, 'a.html'), '<div data-2iam="N3SEC01END">A modifié par IA</div>\n', 'utf8');
  writeFileSync(join(sourceDir, 'b.html'), '<div data-2iam="2">B modifié par humain</div>\n', 'utf8');

  // La réplication doit bloquer avec 409 STALE_VERSION et laisser `a.html` intact (atomicité totale !).
  await assert.rejects(
    () => moteur.reconciliation.repliquerVersCode(ctx, 'proj-sec', { sourceDir, shadowDir }),
    (e) => e.code === 'STALE_VERSION' && e.status === 409 && e.details.fichier === 'b.html',
  );
  assert.equal(readFileSync(join(sourceDir, 'a.html'), 'utf8'), '<div data-2iam="1">A</div>\n');

  // Avec `forcerEcrasement: true`, la réplication passe explicitement.
  const forced = await moteur.reconciliation.repliquerVersCode(ctx, 'proj-sec', { sourceDir, shadowDir, forcerEcrasement: true });
  assert.equal(forced.preuveOk, true);
  assert.equal(readFileSync(join(sourceDir, 'a.html'), 'utf8'), '<div data-2iam="1">A modifié par IA</div>\n');

  // Rejet sentinelle 0 dans le code source.
  await assert.rejects(
    () => moteur.reconciliation.hydraterEspace(ctx, 'proj-sec', { fichiers: { 'bad.html': '<i data-2iam="0"></i>' } }),
    (e) => e.code === 'VALIDATION' && e.status === 400,
  );

  // Rejet séquence archivée (tombstone 3) encore référencée dans le code source.
  await assert.rejects(
    () => moteur.reconciliation.hydraterEspace(ctx, 'proj-sec', { fichiers: { 'old.html': '<i data-2iam="3"></i>' } }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422,
  );

  // Rejet nouvel ID inconnu quand `autoAllouer: false`.
  const hydMem = await moteur.reconciliation.hydraterEspace(ctx, 'proj-sec', {
    fichiers: { 'a.html': '<div data-2iam="1"></div>' },
  });
  await assert.rejects(
    () => moteur.reconciliation.repliquerVersCode(ctx, 'proj-sec', {
      manifest: hydMem.manifest,
      fichiersSourceActuels: { 'a.html': '<div data-2iam="1"></div>' },
      fichiersShadow: { 'a.html': '<div data-2iam="N3SEC01END"></div><span data-2iam="N3SEC91END"></span>' },
      autoAllouer: false,
    }),
    (e) => e.code === 'NOT_FOUND' && e.status === 404,
  );

  // Vérification de la garde déclarée `2M_EXT_G_preuveAllerRetour` via `objects.mutate` (mode léger).
  const seqs = await moteur.mapping.listerSequences(ctx, 'proj-sec', { inclureSentinelle: false });
  await moteur.objects.mutate({
    kind: 'reconciliation_lot',
    mode: 'verify',
    fields: { fichiers: { 'ok.html': '<div data-2iam="1"></div>' }, sequences: seqs },
    save: () => ({ ok: true }),
  });
  await assert.rejects(
    () => moteur.objects.mutate({
      kind: 'reconciliation_lot',
      mode: 'verify',
      fields: { fichiers: { 'ko.html': '<div data-2iam="999"></div>' }, sequences: seqs },
      save: () => ({ ok: true }),
    }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422,
  );
});

// =================================================================================================
// 4. LOCKFILE DÉTERMINISTE `2iam-mapping.lock.json` : EXPORT REPRODUCTIBLE & RECONSTRUCTION BASE VIERGE
// =================================================================================================
test('L04 · Lockfile déterministe 2iam-mapping.lock.json : export bit-à-bit, rejet falsification & reconstruction intégrale en base vierge', async (t) => {
  const base1 = ouvrirBaseL04(t, 'l04_lk1');
  const base2 = ouvrirBaseL04(t, 'l04_lk2');
  const [{ moteur: m1 }, { moteur: m2 }] = await Promise.all([
    installerMoteur(base1.pool, base1.schema),
    installerMoteur(base2.pool, base2.schema),
  ]);
  const ctx = { scopeId: 'ops-lockfile' };
  const dir = creerDossierTemp(t);
  const lockPath = join(dir, '2iam-mapping.lock.json');

  await m1.mapping.creerProjet(ctx, { idProjet: 'proj-lock', nomProjet: 'Projet Reconstructible' });
  await m1.mapping.allouerSeq(ctx, 'proj-lock', { id2iam: 'N3LCK01END', fichierSource: 'web/home.html' });
  await m1.mapping.allouerSeq(ctx, 'proj-lock', { id2iam: 'N3LCK11ANDBTN_OLD', fichierSource: 'web/old.html' });
  await m1.mapping.allouerSeq(ctx, 'proj-lock', { id2iam: 'N3LCK21ANDBTN_GO', fichierSource: 'web/home.html' });
  await m1.mapping.archiverSeq(ctx, 'proj-lock', 2); // tombstone préservée dans le lockfile !
  await m1.mapping.allouerSeq(ctx, 'proj-lock', { id2iam: 'N2LCK91ANDBACK_RUN', fichierSource: 'api/run.mjs', seqImpose: 10 });

  // Export déterministe (2 exports successifs = même SHA-256 fichier !).
  const exp1 = await m1.reconciliation.exporterLockfile(ctx, 'proj-lock', { cheminFichier: lockPath });
  const exp2 = await m1.services.handle(ctx, { method: 'GET', path: '/reconciliation/projets/proj-lock/lockfile' });
  assert.equal(exp1.lock.schema, _2M_LOCKFILE_SCHEMA);
  assert.equal(exp1.sha256Fichier, exp2.sha256Fichier);
  assert.equal(exp1.json, exp2.json);
  assert.equal(existsSync(lockPath), true);

  // Rejet d'un lockfile falsifié (1 chiffre altéré dans `entries` ou `checksum`).
  const falsifie = structuredClone(exp1.lock);
  falsifie.entries[1].seqCode = 99;
  assert.throws(() => _2m_parseLockfile(falsifie), /empreinte Σ\(seq\) corrompue/);
  await assert.rejects(
    () => m2.services.handle(ctx, { method: 'POST', path: '/reconciliation/lockfile/restaurer', body: { lockfile: falsifie } }),
    (e) => e.code === 'VALIDATION' && e.status === 400,
  );

  // Reconstruction complète sur le 2e schéma PG 17 totalement VIERGE depuis le fichier disque !
  const rest1 = await m2.services.handle(ctx, {
    method: 'POST',
    path: '/reconciliation/lockfile/restaurer',
    body: { cheminFichier: lockPath },
  });
  assert.equal(rest1.conforme, true);
  assert.equal(rest1.nbCrees, 4);
  assert.equal(rest1.nbArchives, 1);

  const [chk1, chk2, proj2] = await Promise.all([
    m1.mapping.checksumSeq(ctx, 'proj-lock'),
    m2.mapping.checksumSeq(ctx, 'proj-lock'),
    m2.mapping.getProjet(ctx, 'proj-lock'),
  ]);
  assert.deepEqual(chk2, chk1);
  assert.equal(proj2.prochainSeq, 11); // Prêt pour la suite sans jamais réutiliser <= 10 !

  // Idempotence stricte d'une seconde restauration sur le même schéma.
  const rest2 = await m2.reconciliation.restaurerLockfile(ctx, { cheminFichier: lockPath });
  assert.equal(rest2.nbCrees, 0);
  assert.equal(rest2.nbExistants, 4);
  assert.equal(rest2.conforme, true);
});

// =================================================================================================
// 5. PROJECTION RAM CONTIGUË `entries[0..N]` EN O(1) (< 0,001 ms) + AUTO-INVALIDATION + HORS-BASE
// =================================================================================================
test('L04 · Projection RAM contiguë entries[0..N] en O(1) (< 0,001 ms), invalidation auto par 2M_versions & construction hors-base depuis lockfile', async (t) => {
  const { schema, pool } = ouvrirBaseL04(t, 'l04_proj');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-proj' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-perf', nomProjet: 'Bench Projection O(1)' });

  // Peuple 100 séquences + 1 détail pour tester la densité contiguë `0..100`.
  const ids = Array.from({ length: 100 }, (_, i) => _2m_formatId2iam({ espace: 'N3', trigramme: 'PRF', sequence: i, attribut: `CTRL_${i}` }));
  await Promise.all(ids.map((id2iam, i) => moteur.mapping.allouerSeq(ctx, 'proj-perf', {
    id2iam,
    fichierSource: i % 2 === 0 ? 'web/pair.html' : 'web/impair.html',
  })));
  await moteur.mapping.enregistrerElement(ctx, 'proj-perf', {
    id2iam: ids[0],
    typeElement: 'bouton_navigation',
    localisationArchi: 'GLOBAL',
    proprietesElement: { cible: '/accueil' },
  });

  // 1. Construction via `GET /mapping/projets/:id/projection` + cache RAM O(1).
  const p1 = await moteur.mapping.construireProjection(ctx, 'proj-perf', { avecDetails: true });
  const p2 = await moteur.mapping.construireProjection(ctx, 'proj-perf', { avecDetails: true });
  assert.equal(p1, p2); // Cache hit exact (même référence objet figée !)
  assert.equal(p1.taille, 101); // 0..100 contigu
  assert.equal(p1.nbActifs, 100);
  assert.equal(p1.bySeq(0).estSentinelle, true);
  assert.equal(p1.byFile('web/pair.html').length, 50);
  assert.equal(p1.byId(ids[0]).detail.typeElement, 'bouton_navigation');
  assert.equal(p1.resolve(42), p1.resolve(p1.bySeq(42).id2iam));

  // 2. Preuve chronométrée de latence `O(1)` strictement < 0,001 ms sur 100 000 lookups !
  const N = 100_000;
  const sampleId = p1.bySeq(77).id2iam;
  let hits = 0;
  const t0 = performance.now();
  for (let i = 0; i < N; i += 1) {
    const e1 = p1.bySeq((i % 100) + 1);
    const e2 = p1.byId(sampleId);
    if (e1 && e2) hits += 2;
  }
  const elapsedMs = performance.now() - t0;
  const msPerLookup = elapsedMs / (N * 2);
  assert.equal(hits, N * 2);
  assert.ok(msPerLookup < 0.001, `Latence O(1) attendue < 0,001 ms, mesurée : ${msPerLookup.toFixed(6)} ms`);

  // 3. Auto-invalidation dès qu'une nouvelle séquence (101) est allouée en base (`2M_versions` incrémenté par capteur) !
  const id101 = _2m_formatId2iam({ espace: 'N3', trigramme: 'PRF', sequence: 100, attribut: 'CTRL_100' });
  await moteur.mapping.allouerSeq(ctx, 'proj-perf', { id2iam: id101, fichierSource: 'web/new.html' });
  const p3 = await moteur.mapping.construireProjection(ctx, 'proj-perf', { avecDetails: true });
  assert.notEqual(p3, p1);
  assert.equal(p3.taille, 102);
  assert.equal(p3.bySeq(101).id2iam, id101);
  assert.equal(p3.checksum.checksumSha256, _2m_checksumSeq(Array.from({ length: 101 }, (_, i) => i + 1)).checksumSha256);

  // 4. Construction hors-base (`0` requête PG !) directement depuis le JSON du lockfile !
  const exported = await moteur.reconciliation.exporterLockfile(ctx, 'proj-perf');
  const pOffline = _2m_projectionFromLockfile(exported.json);
  assert.equal(pOffline.taille, 102);
  assert.equal(pOffline.bySeq(101).id2iam, id101);
  assert.equal(pOffline.checksum.checksumSha256, p3.checksum.checksumSha256);
});
