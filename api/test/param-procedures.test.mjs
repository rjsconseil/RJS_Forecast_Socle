import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { duneApplication } from './helpers/applications.mjs';

/** Procédures ouvertes aux contrôles et aux requêtes d'administration, qu'aucun écran ne lit. */
const SANS_LECTURE = [
  'PROC_CL_cycles', 'PROC_MB_parts', 'PROC_MP_demandes', 'PROC_MP_dossiers', 'PROC_MP_livrables', 'PROC_MP_qualite',
  'PROC_MQ_calendrier', 'PROC_PT_objectifs',
];

test('M_procedures · catalogue exhaustif des 60 procédures du socle (29 à résultat gardé, 31 lectures simples), 17 traitements @formule (+ 11 pistons F_ dans Financement), ceux des applications et dépendances O(1) M_versions', async () => {
  const essai = await ouvrirBaseEssai();
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    const { rows: traitements } = await c.query('SELECT nom, formules, fichier, "compileLe" FROM "M_traitements" ORDER BY nom');
    assert.equal(traitements.filter((t) => !duneApplication(t)).length, 17);
    assert.ok(traitements.every((t) => t.compileLe !== null && t.formules.length > 0));
    const fSchema = `Financement_${essai.schema}`.slice(0, 63);
    const { rows: fTraitements } = await c.query(`SELECT name, hash FROM "${fSchema}"."F_treatments" ORDER BY name`);
    assert.equal(fTraitements.length, 11);
    assert.ok(fTraitements.every((t) => t.hash !== null));

    const { rows: procs } = await c.query(`
      SELECT nom, section, traitement, ordre, "fonctionCalcul", "tableResultat",
             "colonnesResultat", lecture, "tablesLues", "formulesLues", "reglagesLus", "tablesVersionnees", fichier
      FROM "M_procedures" ORDER BY section, ordre
    `);
    const duSocle = procs.filter((p) => !duneApplication(p));
    assert.equal(duSocle.length, 60);
    assert.equal(duSocle.filter((p) => p.tableResultat).length, 29);

    // Chaque procédure de calcul recensée dans M_objets_sql doit figurer dans M_procedures.
    const { rows: objs } = await c.query(`
      SELECT nom FROM "M_objets_sql"
      WHERE sorte = 'procedure' AND nom ~ '^PROC_[A-Z]+_' AND nom NOT LIKE '%_lot'
      ORDER BY nom
    `);
    assert.deepEqual(
      procs.map((p) => p.nom).sort(),
      objs.map((o) => o.nom).sort(),
    );

    for (const p of procs) {
      assert.ok(p.colonnesResultat.length >= (p.tableResultat ? 4 : 2), `${p.nom} colonnesResultat`);
      assert.ok(p.tablesLues.length >= (p.tableResultat ? 2 : 1), `${p.nom} doit auto-détecter ses tables métier lues`);
      assert.ok(p.tablesVersionnees.length >= p.tablesLues.length, `${p.nom} tablesVersionnees`);
      assert.ok(p.lecture || SANS_LECTURE.includes(p.nom), `${p.nom} doit avoir sa lecture nommée auto-enregistrée`);
    }

    const vieSynth = procs.find((p) => p.nom === 'PROC_MP_vie_synthese');
    assert.ok(vieSynth.formulesLues.includes('financement.sommeDesEnveloppes'));
    assert.ok(vieSynth.tablesVersionnees.includes('M_formules'));
    assert.ok(vieSynth.tablesVersionnees.includes('REG_parameters'));

    const { rows: depRows } = await c.query(`
      SELECT l.nom, l.procedure,
             CASE WHEN l.procedure IS NULL THEN g.tables_lues ELSE p."tablesLues" END AS "tablesLues",
             CASE WHEN l.procedure IS NULL THEN g.formules_lues ELSE p."formulesLues" END AS "formulesLues",
             CASE WHEN l.procedure IS NULL THEN g.reglages_lus ELSE p."reglagesLus" END AS "reglagesLus"
      FROM "M_lectures" l
      LEFT JOIN "M_procedures" p ON p.nom = l.procedure
      LEFT JOIN LATERAL "M_FUNC_graphe_sql"(l.texte) g ON l.procedure IS NULL
      ORDER BY l.nom COLLATE "C"
    `);
    const graphe = Object.fromEntries(depRows.map((r) => [r.nom, r]));
    assert.equal(Object.keys(graphe).length, 52 + procs.filter((p) => duneApplication(p) && p.lecture).length);
    assert.deepEqual(Object.values(graphe).flatMap((d) => d.procedure ?? []).sort(), procs.filter((p) => p.lecture).map((p) => p.nom).sort());
    assert.deepEqual(graphe.tasks.tablesLues, ['MP_core_projects', 'MP_tasks']);
    assert.ok(graphe.cloture.reglagesLus.includes('bpm.chargesIndispensables'));
    assert.ok(!graphe.cloture.formulesLues.includes('budget.centresStandards'));
  } finally {
    await c.end();
    await essai.supprimer();
  }
});

test('M_procedures · cadre unique M_PROC_executer_traitement : modes entrees, total, enregistrer, deja_enregistre et invalidation O(1) via M_versions', async () => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    const bundle = await socle.modules.users.createUser({
      requestKey: 'param-proc-u1',
      label: 'Test ParamProc',
      userType: 'individuel',
      openingStock: 5000,
      anchorDay: 1,
      cycleStartDate: '2026-10-01',
    });
    const uid = bundle.userId;
    const jour = '2026-11-15';

    // 1. Mode invalide refusé
    await assert.rejects(
      c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'invalide', NULL, NULL, NULL)`, [uid, jour]),
      /Mode de lancement inconnu/,
    );

    // 2. Mode 'entrees' : renvoie les versions O(1) / formules / réglages suivis par la procédure
    await c.query('BEGIN');
    const rEnt = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'entrees', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rEnt.rows[0].issue, 'entrees');
    const curEnt = String(rEnt.rows[0].resultat).replace(/"/g, '""');
    const entRows = await c.query(`FETCH ALL FROM "${curEnt}"`);
    await c.query(`CLOSE "${curEnt}"`);
    assert.ok(entRows.rowCount >= 2);
    await c.query('COMMIT');

    // 3. Mode 'total' à froid → 'recalcule'
    await c.query('BEGIN READ ONLY');
    const rFroid = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'total', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rFroid.rows[0].issue, 'recalcule');
    const curFroid = String(rFroid.rows[0].resultat).replace(/"/g, '""');
    const froidRows = await c.query(`FETCH ALL FROM "${curFroid}"`);
    await c.query(`CLOSE "${curFroid}"`);
    assert.ok(froidRows.rowCount >= 2);
    await c.query('COMMIT');

    // 4. Mode 'enregistrer' → 'enregistre', puis second appel → 'deja_enregistre'
    await c.query('BEGIN');
    const rEnr1 = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'enregistrer', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rEnr1.rows[0].issue, 'enregistre');
    await c.query(`CLOSE "${String(rEnr1.rows[0].resultat).replace(/"/g, '""')}"`);
    const rEnr2 = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'enregistrer', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rEnr2.rows[0].issue, 'deja_enregistre');
    await c.query(`CLOSE "${String(rEnr2.rows[0].resultat).replace(/"/g, '""')}"`);
    await c.query('COMMIT');

    // 5. Mode 'total' à chaud → 'reutilise', mêmes lignes exactes
    await c.query('BEGIN READ ONLY');
    const rChaud = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'total', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rChaud.rows[0].issue, 'reutilise');
    const curChaud = String(rChaud.rows[0].resultat).replace(/"/g, '""');
    const chaudRows = await c.query(`FETCH ALL FROM "${curChaud}"`);
    await c.query(`CLOSE "${curChaud}"`);
    assert.deepEqual(chaudRows.rows, froidRows.rows);
    await c.query('COMMIT');

    // 6. Exécution des 4 lots complets via M_PROC_executer_lot
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    for (const lot of ['PROC_CL_lot', 'PROC_FN_lot', 'PROC_MB_lot', 'PROC_MP_lot']) {
      await c.query(`CALL "${lot}"($1::text, $2::date, 'enregistrer')`, [uid, jour]);
    }
    await c.query('COMMIT');
    const { rows: [cnt] } = await c.query('SELECT count(*)::int AS n FROM "M_empreintes" WHERE user_id = $1', [uid]);
    assert.equal(cnt.n, 29);
  } finally {
    await c.end();
    await socle.close();
    await essai.supprimer();
  }
});

test('Le graphe M_FUNC_graphe_sql suit les vues imbriquées, les fonctions récursives, les surcharges et les traitements @formule', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    await c.query(`
      CREATE VIEW "VIEW_ZZ_interne" AS SELECT id FROM "MP_tasks";
      CREATE VIEW "VIEW_ZZ_externe" AS SELECT id FROM "VIEW_ZZ_interne";
      CREATE FUNCTION "FUNC_ZZ_source"() RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM "VIEW_ZZ_externe" $$;
      CREATE FUNCTION "FUNC_ZZ_source"(n integer) RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM "MP_core_projects" $$;
      CREATE FUNCTION "FUNC_ZZ_rec"(n integer) RETURNS bigint LANGUAGE plpgsql AS $$
        BEGIN
          IF n > 0 THEN RETURN "FUNC_ZZ_rec"(n-1); END IF;
          RETURN "FUNC_ZZ_source"();
        END $$;
      CREATE FUNCTION "FUNC_ZZ_b"() RETURNS bigint LANGUAGE sql AS $$ SELECT "FUNC_ZZ_rec"(1) $$;
      CREATE FUNCTION "FUNC_ZZ_a"() RETURNS bigint LANGUAGE sql AS $$ SELECT "FUNC_ZZ_b"() $$;
    `);
    const { rows: [dep] } = await c.query(`
      SELECT tables_lues, formules_lues, reglages_lus FROM "M_FUNC_graphe_sql"($1)
    `, [`SELECT "FUNC_ZZ_a"(), "M_FUNC_reglage"('budget.centresStandards'), "M_FUNC_formule_sql"('exemple.future')`]);
    assert.deepEqual(dep.tables_lues.sort(), ['MP_core_projects', 'MP_tasks', 'REG_parameters', 'REG_profile_parameters']);
    assert.deepEqual(dep.formules_lues, ['exemple.future']);
    assert.deepEqual(dep.reglages_lus, ['budget.centresStandards']);
  } finally {
    await c.end();
    await essai.supprimer();
  }
});

test('M_procedures refuse les incohérences à la déclaration (fonction absente, colonne de tri inconnue)', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    await assert.rejects(
      c.query(`CALL "M_PROC_declarer_procedure"('CL', 'inexistante', 99, 'test.sql')`),
      /introuvable/,
    );
    await assert.rejects(
      c.query(`CALL "M_PROC_declarer_procedure"('CL', 'periodes', 10, 'test.sql', 'periodes', 'f."cycleLinkId" || ''@'' || f."periodKey"', 'absent')`),
      /colonne de tri inconnue/,
    );
    await c.query(`CALL "M_PROC_declarer_procedure"('CL', 'periodes', 10, 'test.sql', 'periodes', 'f."cycleLinkId" || ''@'' || f."periodKey"', 'periodKey')`);
    const { rows: [p] } = await c.query(`SELECT "sqlCalcSelect", "sqlResSelect" FROM "M_procedures" WHERE nom = 'PROC_CL_periodes'`);
    assert.ok(p.sqlCalcSelect.endsWith('ORDER BY "periodKey"'));
    assert.ok(p.sqlResSelect.endsWith('ORDER BY r."periodKey"'));
  } finally {
    await c.end();
    await essai.supprimer();
  }
});
