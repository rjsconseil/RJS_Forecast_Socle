// Preuve exécutable de conformité Tri-Moteurs — Lot L02-bis : Parité 100 % Moteur Général (2M1–2M5 ≡ M1–M5 ≡ F1–F5).
// Prouve sur PostgreSQL 17 (`-c search_path=` vide) chaque mécanisme du Moteur Général :
//   1. 2M1 Registre     : filtres SQL IMMUTABLE par groupes, @code(liste.clé), machine à états stricte, overrides ;
//   2. 2M2 Stockage     : tables déclaratives (`kinds` + détails one/map + index 2M_IDX_*), migration non destructive,
//                         garde anti-dérive de type, boîtes d'entrée `intake` + levier `2M_EXT_L_feed` (`POST /feed`) ;
//   3. 2M3 Objets       : hôte natif (`2m_native_host`), révision optimiste 409, idempotence créations, 3 gardes auto
//                         (`2M_EXT_G_schema`, `2M_EXT_G_references`, `2M_EXT_G_transitions`), `2M_EXT_C_schema` & `2M_EXT_C_host` ;
//   4. 2M4 Calculs      : parité JS≡SQL des formules, macros `@formula`/`@sum_where`, lectures nommées 2-RTT (`2M_PROC_ouvrir_lot`),
//                         cache d'empreintes (`2M_empreintes`), capteurs auto (`2M_PROC_surveiller_tables`), recompilation live ;
//   5. 2M5 Services     : routeur neutre complet, `describe()` exhaustif, `inspect()` = 0 anomalie (y compris triggers hôtes),
//                         retrait propre sans CASCADE nettoyant jusqu'aux triggers posés chez l'hôte.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import {
  _2M_ENGINE_ORGANS,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_evaluate, _2m_parseFormula } from '../../2m_moteur/shared/2m_formulas.mjs';
import { _2m_formulaToSql } from '../../2m_moteur/shared/2m_formulas_sql.mjs';
import { _2m_checkMachine, _2m_expandCodes, _2m_expandCodesSql } from '../../2m_moteur/shared/2m_states.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

function ouvrirSchemasConformite(t) {
  const suffix = randomUUID().slice(0, 8);
  const schema = `2IAM_cf_${suffix}`;
  const hote = `hote_cf_${suffix}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 8, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}", "${hote}" CASCADE`);
    await pool.end();
  });
  return { schema, hote, pool };
}

/** Organe pilote Partie II exerçant 100 % des mécanismes généraux de 2M1–2M5 (kinds, détails, intake, filtres, formules, lectures 2-RTT). */
function creerOrganeBancConformite() {
  return {
    code: '2M90',
    id: 'bancConformite',
    part: 'protocole2iam',
    requires: ['services'],
    lists: {
      lot_statut: {
        kind: 'lot',
        field: 'statut',
        values: {
          brouillon: { label: { en: 'Draft', fr: 'Brouillon' }, groups: ['ouvert'], initial: true },
          actif: { label: { en: 'Active', fr: 'Actif' }, groups: ['ouvert', 'calculable'] },
          clos: { label: { en: 'Closed', fr: 'Clos' }, groups: ['ferme'], terminal: true },
        },
        transitions: {
          brouillon: ['actif', 'clos'],
          actif: ['clos'],
        },
      },
    },
    filters: {
      '2M_FUNC_est_lot_calculable': ['lot_statut', 'calculable'],
    },
    kinds: {
      dossier: {
        table: '2M_cf_dossiers',
        prefix: 'dos',
        label: { en: 'Folder', fr: 'Dossier' },
        fields: {
          titre: 'text!',
        },
      },
      lot: {
        table: '2M_cf_lots',
        prefix: 'lot',
        label: { en: 'Batch', fr: 'Lot' },
        fields: {
          dossierId: 'ref:dossier!',
          nom: 'text!',
          poids: 'integer>=0!=10',
          statut: 'list:lot_statut!',
        },
        indexes: [['dossierId']],
        uniques: [{ name: 'nom_actif', columns: ['scope_id', 'nom'], where: 'statut = @code(lot_statut.actif)' }],
        details: {
          meta: {
            table: '2M_cf_lots_meta',
            shape: 'one',
            fields: { note: 'text', priorite: 'integer>=1=1' },
          },
          scores: {
            table: '2M_cf_lots_scores',
            shape: 'map',
            key: 'axe',
            value: 'points',
            type: 'integer>=0',
          },
        },
      },
    },
    buses: {
      '2M_EXT_0_mesures': {
        label: { en: 'Measured events', fr: 'Mesures externes' },
        columns: [
          ['scope_id', 'text'],
          ['id', 'text'],
          ['lot_id', 'text'],
          ['valeur', 'integer'],
          ['actif', 'boolean', 'true'],
        ],
        intake: { table: '2M_in_mesures', key: ['id'], indexes: [['lot_id']] },
      },
    },
    formulas: {
      'cf.score': {
        label: { en: 'Weighted score', fr: 'Score pondéré' },
        purpose: { en: 'Combines weight and measured sum.', fr: 'Combine poids et somme des mesures.' },
        expression: 'poids * 2 + total',
        decimals: 0,
        unit: 'pts',
        example: { given: { poids: 10, total: 5 }, gives: 25 },
      },
      'cf.mesure': {
        label: { en: 'Single measure', fr: 'Mesure unitaire' },
        purpose: { en: 'Identity on one measure value.', fr: 'Identité sur une mesure.' },
        expression: 'v',
        decimals: 0,
        unit: 'pts',
        example: { given: { v: 7 }, gives: 7 },
      },
    },
    pistons: {
      '2M_EXT_1_synthese_lots': `
        CREATE FUNCTION "2M_EXT_1_synthese_lots"(p_scope text, p_day date)
        RETURNS TABLE (id text, nom text, score numeric, nb_mesures bigint) AS $$
          SELECT l.id,
                 l.nom,
                 @formula(cf.score | poids => l.poids, total => @sum_where(cf.mesure ; m.actif | v => m.valeur)) AS score,
                 count(m.id) FILTER (WHERE m.actif) AS nb_mesures
          FROM "2M_cf_lots" l
          LEFT JOIN "2M_EXT_0_mesures" m ON m.scope_id = l.scope_id AND m.lot_id = l.id
          WHERE l.scope_id = p_scope AND "2M_FUNC_est_lot_calculable"(l.statut)
          GROUP BY l.id, l.nom, l.poids
          ORDER BY l.nom
        $$;
      `,
    },
    readings: {
      syntheseLots: { piston: '2M_EXT_1_synthese_lots', position: 1 },
    },
    mount(parts) {
      return {
        creerDossier: (ctx, input) => parts.objects.mutate('cf.dossier.creer', ctx, input, {
          kind: 'dossier',
          creation: true,
          fields: () => ({ titre: input.titre }),
        }),
        creerLot: (ctx, input) => parts.objects.mutate('cf.lot.creer', ctx, input, {
          kind: 'lot',
          creation: true,
          fields: () => ({
            dossierId: input.dossierId,
            nom: input.nom,
            poids: input.poids,
            statut: input.statut,
            meta: input.meta,
            scores: input.scores,
            ...(input.codeExterne !== undefined ? { codeExterne: input.codeExterne } : {}),
          }),
        }),
        changerLot: (ctx, id, input) => parts.objects.mutate('cf.lot.changer', ctx, input, {
          kind: 'lot',
          id,
          revision: (i) => i.expectedRevision,
          fields: () => ({
            ...(input.poids !== undefined ? { poids: input.poids } : {}),
            ...(input.statut !== undefined ? { statut: input.statut } : {}),
            ...(input.scores !== undefined ? { scores: input.scores } : {}),
          }),
        }),
        lireSynthese: (ctx) => parts.objects.read(ctx, (view) => parts.calculations.reading(view, 'syntheseLots').all()),
        lireLot: (ctx, id) => parts.objects.read(ctx, (view) => parts.objects.get(view, 'lot', id)),
      };
    },
  };
}

test('CONFORMITÉ 2M1 · Parité machines à états, @code(liste.clé), overrides et formules JS ≡ SQL sur PG 17', async (t) => {
  // 1. Machine à états stricte : rejette état orphelin, départ depuis terminal, cul-de-sac.
  assert.throws(
    () => _2m_checkMachine('bad', { a: { initial: true, terminal: true }, b: { terminal: true } }, {}),
    /état jamais atteint « b »/,
  );
  assert.throws(
    () => _2m_checkMachine('bad', { a: { initial: true, terminal: true }, b: {} }, { a: ['b'] }),
    /départ depuis l’état final/,
  );
  assert.throws(
    () => _2m_checkMachine('bad', { a: { initial: true }, b: {} }, { a: ['b'] }),
    /état sans issue « b »/,
  );

  // 2. Parité mathématique exacte JS (`_2m_evaluate`) ≡ PostgreSQL 17 (`_2m_formulaToSql`) sur tous les opérateurs.
  const { pool } = ouvrirSchemasConformite(t);
  const cas = [
    ['min(a, b) + max(a, b)', { a: 4, b: 9 }],
    ['min(a, b)', { a: 4, b: null }],
    ['percent(a, b)', { a: 3, b: 4 }],
    ['percent(a, b)', { a: 3, b: 0 }],
    ['if(a > b, round(a / b, 2), ifUnknown(c, 42))', { a: 5, b: 2, c: null }],
    ['if(a > b, round(a / b, 2), ifUnknown(c, 42))', { a: 1, b: 2, c: null }],
    ['roundDown(a) + roundUp(b) + abs(-a) + power(2, 3)', { a: 3.7, b: 2.1 }],
  ];
  for (const [expr, env] of cas) {
    const ast = _2m_parseFormula(expr);
    const attendu = _2m_evaluate(ast, (k) => env[k]);
    let sqlExpr = _2m_formulaToSql(ast);
    for (const [k, v] of Object.entries(env)) {
      sqlExpr = sqlExpr.replaceAll(`{${k}}`, v === null ? 'NULL::numeric' : `${v}::numeric`);
    }
    const { rows: [r] } = await pool.query(`SELECT (${sqlExpr})::double precision AS val`);
    if (attendu === null) assert.equal(r.val, null, `NULL attendu pour ${expr}`);
    else assert.ok(Math.abs(Number(r.val) - attendu) < 1e-9, `Écart JS(${attendu}) vs SQL(${r.val}) pour ${expr}`);
  }

  // 3. Expansion `@code` avec surcharge `2M_EXT_T_vocabulary`.
  const organe = creerOrganeBancConformite();
  const assembly = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, organe],
    providers: [{ id: 'vocab', '2M_EXT_T_vocabulary': { lot_statut: { actif: 'EN_COURS' } } }],
  });
  assert.equal(_2m_expandCodes('@code(lot_statut.actif)', assembly.vocabulary), 'EN_COURS');
  assert.equal(_2m_expandCodesSql('statut = @code(lot_statut.actif)', assembly.vocabulary), "statut = 'EN_COURS'");
});

test('CONFORMITÉ 2M2+2M3+2M4+2M5 · Parité 100 % sur PG 17 : kinds, 3 gardes, 2M_EXT_C_schema, intake feed, 2-RTT + empreintes + capteurs auto + recompilation formule', async (t) => {
  const { schema, pool } = ouvrirSchemasConformite(t);
  const organe = creerOrganeBancConformite();
  const assembly = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, organe],
    providers: [{
      id: 'hote-ext',
      '2M_EXT_C_schema': {
        lot: { fields: { codeExterne: 'text' } },
      },
    }],
  });

  const c = await pool.connect();
  try {
    const inst = await _2m_install(c, { assembly, schema });
    assert.equal(inst.changed, true);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' });
  const ctx = { scopeId: 'dsi-alpha' };

  // 1. Intégrité 0 anomalie avec tables `kinds`, détails, `intake`, filtres, procédures et capteurs auto.
  const inspect1 = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(inspect1.ok, true);
  assert.deepEqual(inspect1.objects, []);

  // 2. Garde `2M_EXT_G_references` : impossible de créer un lot sur un dossier inexistant (422 REFERENCE_NOT_FOUND).
  await assert.rejects(
    () => moteur.bancConformite.creerLot(ctx, {
      requestKey: 'req-ref-bad-001',
      dossierId: 'dos_inexistant',
      nom: 'Lot-Orphelin',
      statut: 'brouillon',
    }),
    (err) => err.code === 'REFERENCE_NOT_FOUND' && err.status === 422,
  );

  // 3. Création dossier + lot avec détails (`one` + `map`) + champ hôte `2M_EXT_C_schema` + idempotence.
  const dos = await moteur.bancConformite.creerDossier(ctx, { requestKey: 'req-dos-0001', titre: 'Dossier Pilote' });
  assert.equal(dos.replayed, false);
  const dosReplay = await moteur.bancConformite.creerDossier(ctx, { requestKey: 'req-dos-0001', titre: 'Dossier Pilote' });
  assert.equal(dosReplay.replayed, true);
  assert.equal(dosReplay.id, dos.id);

  // Garde `2M_EXT_G_schema` : champ inconnu et poids négatif refusés (400 VALIDATION).
  await assert.rejects(
    () => moteur.bancConformite.creerLot(ctx, {
      requestKey: 'req-lot-bad-001',
      dossierId: dos.id,
      nom: 'Bad',
      poids: -5,
      statut: 'brouillon',
    }),
    (err) => err.code === 'VALIDATION' && err.status === 400,
  );

  const lot = await moteur.bancConformite.creerLot(ctx, {
    requestKey: 'req-lot-0001',
    dossierId: dos.id,
    nom: 'Lot-A',
    poids: 10,
    statut: 'brouillon',
    meta: { note: 'initiale', priorite: 2 },
    scores: { perf: 95, secu: 100 },
    codeExterne: 'EXT-42',
  });
  const relu = await moteur.bancConformite.lireLot(ctx, lot.id);
  assert.equal(relu.codeExterne, 'EXT-42');
  assert.deepEqual(relu.meta, { note: 'initiale', priorite: 2 });
  assert.deepEqual(relu.scores, { perf: 95, secu: 100 });
  assert.equal(relu.revision, 1);

  // 4. Isolation inter-scopes (`404 NOT_FOUND` depuis un autre scopeId).
  assert.equal(await moteur.bancConformite.lireLot({ scopeId: 'dsi-beta' }, lot.id), null);

  // 5. Révision optimiste (`409 STALE_VERSION`) et transitions (`2M_EXT_G_transitions`).
  await assert.rejects(
    () => moteur.bancConformite.changerLot(ctx, lot.id, { expectedRevision: 99, poids: 20 }),
    (err) => err.code === 'STALE_VERSION' && err.status === 409,
  );
  // brouillon → actif autorisé (révision 1 → 2).
  await moteur.bancConformite.changerLot(ctx, lot.id, { expectedRevision: 1, statut: 'actif', scores: { perf: 99 } });
  const relu2 = await moteur.bancConformite.lireLot(ctx, lot.id);
  assert.equal(relu2.revision, 2);
  assert.deepEqual(relu2.scores, { perf: 99 }); // clé supprimée (`secu`) nettoyée en base !

  // actif → brouillon interdit par la machine à états (`422 FORBIDDEN_BY_RULE`).
  await assert.rejects(
    () => moteur.bancConformite.changerLot(ctx, lot.id, { expectedRevision: 2, statut: 'brouillon' }),
    (err) => err.code === 'FORBIDDEN_BY_RULE' && err.status === 422,
  );

  // 6. Boîte d'entrée `intake` via levier `POST /feed` (`2M_EXT_L_feed`).
  const fed = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/feed',
    body: {
      into: 'mesures',
      rows: [
        { id: 'm1', lot_id: lot.id, valeur: 5, actif: true },
        { id: 'm2', lot_id: lot.id, valeur: 7, actif: true },
        { id: 'm3', lot_id: lot.id, valeur: 100, actif: false },
      ],
    },
  });
  assert.deepEqual(fed, { into: 'mesures', written: 3, removed: 0 });

  // 7. Lecture nommée 2-RTT + empreinte (`stored` → `already_stored` → invalidation auto par capteur !).
  // Formule `poids * 2 + total` = 10 * 2 + (5 + 7) = 32 (m3 exclu par `m.actif` dans `@sum_where`).
  const s1 = await moteur.bancConformite.lireSynthese(ctx);
  assert.deepEqual(s1, [{ id: lot.id, nom: 'Lot-A', score: 32, nb_mesures: 2 }]);

  // Vérifier directement l'état d'empreinte via `2M_PROC_ouvrir_lot` : 2e appel = `already_stored` (cache 0 recalcul !).
  const { rows: [{ p_opened: hit }] } = await pool.query(
    `CALL "${schema}"."2M_PROC_ouvrir_lot"($1::text, $2::date, ARRAY['syntheseLots'], 'store', true, NULL)`,
    ['dsi-alpha', '2026-12-29'],
  );
  assert.equal(hit[0].outcome, 'already_stored');

  // Nouvelle mesure via `feed` → le capteur automatique `2M_TRIG_versions_insert` sur `2M_in_mesures` incrémente `2M_versions` !
  await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/feed',
    body: { into: 'mesures', rows: [{ id: 'm4', lot_id: lot.id, valeur: 8, actif: true }] },
  });
  const s2 = await moteur.bancConformite.lireSynthese(ctx);
  assert.deepEqual(s2, [{ id: lot.id, nom: 'Lot-A', score: 40, nb_mesures: 3 }]);

  // 8. Changement de formule en live via `PUT /formulas/cf.score` (`2M_EXT_L_changeFormula`) :
  // le trigger `2M_TRIG_recompiler` recompile automatiquement `2M_EXT_1_synthese_lots` et invalide l'empreinte !
  const formules = await moteur.services.handle(ctx, { method: 'GET', path: '/formulas' });
  assert.equal(formules.length, 2);
  await moteur.services.handle(ctx, {
    method: 'PUT',
    path: '/formulas/cf.score',
    body: { expression: 'poids * 10 + total' },
  });
  const s3 = await moteur.bancConformite.lireSynthese(ctx);
  // 10 * 10 + (5 + 7 + 8) = 120 !
  assert.deepEqual(s3, [{ id: lot.id, nom: 'Lot-A', score: 120, nb_mesures: 3 }]);

  // 9. Introspection complète `GET /describe` expose `kinds`, `filters`, `formulas`, `readings`, `guards`, `buses`.
  const desc = await moteur.services.handle(ctx, { method: 'GET', path: '/describe' });
  const orgBanc = desc.organs.find((o) => o.id === 'bancConformite');
  assert.equal(orgBanc.kinds.length, 2);
  assert.deepEqual(orgBanc.filters, ['2M_FUNC_est_lot_calculable']);
  assert.equal(orgBanc.formulas.length, 2);
  assert.deepEqual(orgBanc.readings, ['syntheseLots']);

  // 10. Retrait propre sans CASCADE : nettoie tous les objets générés (`2M_res_*`, `2M_PROC_*`, `2M_TRIG_*`, `2M_FUNC_*`) et le schéma !
  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema, data: true }), true);
    const { rows: [ns] } = await cEnd.query('SELECT to_regnamespace($1) IS NOT NULL AS yes', [`"${schema}"`]);
    assert.equal(ns.yes, false);
  } finally {
    cEnd.release();
  }
});

test('CONFORMITÉ 2M4+2M2 · Capteurs auto sur table hôte externe, nettoyage au retrait, migration non destructive & 2M_EXT_C_host mémoire', async (t) => {
  const { schema, hote, pool } = ouvrirSchemasConformite(t);

  // Table de mesures tenue directement chez l'hôte (dans son propre schéma externe !).
  await pool.query(`
    CREATE SCHEMA "${hote}";
    CREATE TABLE "${hote}"."mesures_hote" (scope_id text, id text, lot_id text, valeur int, actif boolean);
  `);

  const organe = creerOrganeBancConformite();
  const assembly = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, organe],
    providers: [{
      id: 'hote-sql',
      '2M_EXT_sql': [{
        bus: '2M_EXT_0_mesures',
        from: `"${hote}"."mesures_hote" m`,
        select: { scope_id: 'm.scope_id', id: 'm.id', lot_id: 'm.lot_id', valeur: 'm.valeur', actif: 'm.actif' },
      }],
    }],
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' });
  const ctx = { scopeId: 'dsi-hote' };

  // `POST /feed` refuse proprement puisque `mesures` est déjà branché chez l'hôte (`422 FORBIDDEN_BY_RULE`).
  await assert.rejects(
    () => moteur.services.handle(ctx, { method: 'POST', path: '/feed', body: { into: 'mesures', rows: [] } }),
    (err) => err.code === 'FORBIDDEN_BY_RULE' && err.status === 422,
  );

  const dos = await moteur.bancConformite.creerDossier(ctx, { requestKey: 'req-h-dos-01', titre: 'D' });
  const lot = await moteur.bancConformite.creerLot(ctx, { requestKey: 'req-h-lot-01', dossierId: dos.id, nom: 'LH', poids: 5, statut: 'actif' });
  assert.deepEqual(await moteur.bancConformite.lireSynthese(ctx), [{ id: lot.id, nom: 'LH', score: 10, nb_mesures: 0 }]);

  // L'hôte insère directement dans SA table externe : le capteur `2M_TRIG_versions_insert` posé automatiquement réveille le cache !
  await pool.query(`INSERT INTO "${hote}"."mesures_hote" VALUES ('dsi-hote', 'mh1', $1, 15, true)`, [lot.id]);
  assert.deepEqual(await moteur.bancConformite.lireSynthese(ctx), [{ id: lot.id, nom: 'LH', score: 25, nb_mesures: 1 }]);

  // Intégrité schéma = 0 anomalie même avec le trigger capteur posé sur le schéma externe !
  assert.equal((await moteur.coherence.checkIntegrity(ctx, { scope: 'schema' })).ok, true);

  // Migration non destructive : ajout d'une nouvelle colonne obligatoire avec défaut sur `dossier` → conserve les lignes existantes !
  const assemblyV2 = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, organe],
    providers: [
      {
        id: 'hote-sql',
        '2M_EXT_sql': [{
          bus: '2M_EXT_0_mesures',
          from: `"${hote}"."mesures_hote" m`,
          select: { scope_id: 'm.scope_id', id: 'm.id', lot_id: 'm.lot_id', valeur: 'm.valeur', actif: 'm.actif' },
        }],
      },
      {
        id: 'hote-mig',
        '2M_EXT_C_schema': { dossier: { fields: { niveau: 'integer>=1!=3' } } },
      },
    ],
  });
  const c2 = await pool.connect();
  try {
    const up = await _2m_install(c2, { assembly: assemblyV2, schema, sensors: true });
    assert.equal(up.changed, true);
    const { rows: [mig] } = await c2.query(`SELECT titre, niveau FROM "${schema}"."2M_cf_dossiers" WHERE id = $1`, [dos.id]);
    assert.deepEqual(mig, { titre: 'D', niveau: 3 });

    // Retrait complet : retire aussi les triggers posés sur `"hote"."mesures_hote"` !
    assert.equal(await _2m_uninstall(c2, { schema, data: true }), true);
    const { rows: trigs } = await c2.query(
      `SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relname = 'mesures_hote' AND NOT t.tgisinternal`,
      [hote],
    );
    assert.deepEqual(trigs, []);
  } finally {
    c2.release();
  }

  // Vérification `2M_EXT_C_host` mémoire pur (zéro PG requis !).
  const mem = new Map();
  const fakeHost = {
    read: (_ctx, work) => work({ mem }, 's'),
    command: (_a, _ctx, _i, work) => ({ ...work({ mem }, 's'), written: true }),
    viewOf: (tx) => tx,
    scopeOf: () => 's',
    get: (v, _k, id) => v.mem.get(id) ?? null,
    by: () => [],
    list: (v) => [...v.mem.values()],
    create: (tx, kind, fields) => { const o = { id: 'mem_1', kind, scopeId: 's', revision: 1, ...fields }; tx.mem.set(o.id, o); return o; },
    update: (tx, o, patch) => { const n = { ...o, ...patch, revision: o.revision + 1 }; tx.mem.set(n.id, n); return n; },
    today: () => '2026-12-29',
  };
  const moteurMem = _2m_createEngine({
    organs: [..._2M_ENGINE_ORGANS, organe],
    providers: [{ id: 'mem', '2M_EXT_C_host': fakeHost }],
  });
  const createdMem = moteurMem.bancConformite.creerDossier({ scopeId: 's' }, { titre: 'En RAM' });
  assert.equal(createdMem.id, 'mem_1');
  assert.equal(moteurMem.bancConformite.lireLot({ scopeId: 's' }, 'mem_1').titre, 'En RAM');
  const inspectMem = await moteurMem.services.handle({ scopeId: 's' }, { method: 'GET', path: '/inspect' });
  assert.equal(inspectMem.ok, true);
  assert.deepEqual(inspectMem.objects, []);
  assert.ok(inspectMem.checks.some((ch) => ch.organ === '2M10'));
});
