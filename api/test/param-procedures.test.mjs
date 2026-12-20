import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { dependancesLectures } from '../../base-de-donnees/scripts/dependances-lectures.mjs';
import { DEPENDANCES_LECTURES, lecturesAffectees } from '../../shared/dependances-lectures.mjs';
import { ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

test('PARAM_procedures · catalogue exhaustif des 27 procédures, 12 familles et dépendances auto-calculées', async () => {
  const essai = await ouvrirBaseEssai();
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    const { rows: fams } = await c.query('SELECT famille, "tablesLues", "formulesLues", fichier FROM "PARAM_familles_entrees" ORDER BY famille');
    assert.equal(fams.length, 12);
    const famMap = new Map(fams.map((f) => [f.famille, f]));
    assert.ok(famMap.get('financement_fn')?.tablesLues.includes('FN_envelopes'));
    assert.ok(famMap.get('periodes')?.tablesLues.includes('CL_cycle_links'));
    assert.ok(famMap.get('bilans')?.tablesLues.includes('CL_closures'));

    const { rows: procs } = await c.query(`
      SELECT nom, section, traitement, ordre, familles, "fonctionEntrees", "fonctionCalcul",
             "tableEntrees", "tableResultat", "colonnesEntrees", "colonnesResultat",
             "tablesLues", "formulesLues", fichier
      FROM "PARAM_procedures" ORDER BY section, ordre
    `);
    assert.equal(procs.length, 27);

    // Chaque procédure de calcul recensée dans PARAM_objets_sql doit figurer dans PARAM_procedures.
    const { rows: objs } = await c.query(`
      SELECT nom FROM "PARAM_objets_sql"
      WHERE sorte = 'procedure' AND nom ~ '^PROC_[A-Z]+_' AND nom NOT LIKE '%_lot'
      ORDER BY nom
    `);
    assert.deepEqual(
      procs.map((p) => p.nom).sort(),
      objs.map((o) => o.nom).sort(),
    );

    // Vérifier toutes les familles référencées et les dépendances auto-extraites.
    for (const p of procs) {
      assert.ok(p.familles.length >= 1, `${p.nom} doit référencer au moins une famille`);
      for (const f of p.familles) assert.ok(famMap.has(f), `${p.nom} référence une famille inconnue : ${f}`);
      assert.ok(p.colonnesEntrees.length >= 3, `${p.nom} colonnesEntrees`);
      assert.ok(p.colonnesResultat.length >= 4, `${p.nom} colonnesResultat`);
      assert.ok(p.tablesLues.length >= 2, `${p.nom} doit auto-détecter ses tables métier lues`);
    }

    const vieSynth = procs.find((p) => p.nom === 'PROC_MP_vie_synthese');
    assert.deepEqual(vieSynth.familles, ['financement_fn', 'sommes', 'vie_projets']);
    assert.ok(vieSynth.formulesLues.includes('financement.sommeDesEnveloppes'));

    const graphe = await dependancesLectures(c);
    assert.deepEqual(DEPENDANCES_LECTURES, graphe, 'Régénérer avec node base-de-donnees/scripts/dependances-lectures.mjs --maj');
    assert.deepEqual(Object.values(graphe).flatMap((d) => d.procedure ?? []).sort(), procs.map((p) => p.nom).sort());
    assert.deepEqual(graphe.tasks.tablesLues, ['MP_core_projects', 'MP_tasks']);
    assert.ok(graphe.cloture.reglagesLus.includes('bpm.chargesIndispensables'));
    assert.ok(!graphe.cloture.formulesLues.includes('budget.centresStandards'));
    for (const table of new Set(Object.values(graphe).flatMap((d) => d.tablesLues))) {
      const attendues = Object.keys(graphe).filter((nom) => graphe[nom].tablesLues.includes(table)).sort();
      assert.deepEqual(lecturesAffectees([table, table]), attendues);
    }
    assert.deepEqual(lecturesAffectees('PARAM_lancements'), []);
  } finally {
    await c.end();
    await essai.supprimer();
  }
});

test('PARAM_procedures · cadre unique outils.PROC_executer_traitement : modes entrees, total, enregistrer, deja_enregistre et rejet mode invalide', async () => {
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

    // 2. Mode 'entrees' : retourne les entrées et les enregistre si transaction RW
    await c.query('BEGIN');
    const rEnt = await c.query(`CALL "PROC_CL_periodes"($1::text, $2::date, 'entrees', NULL, NULL, NULL)`, [uid, jour]);
    assert.equal(rEnt.rows[0].issue, 'entrees');
    const curEnt = String(rEnt.rows[0].resultat).replace(/"/g, '""');
    const entRows = await c.query(`FETCH ALL FROM "${curEnt}"`);
    await c.query(`CLOSE "${curEnt}"`);
    assert.ok(entRows.rowCount >= 1);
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

    // 6. Exécution des 4 lots complets via outils."PROC_executer_lot"
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    for (const lot of ['PROC_CL_lot', 'PROC_FN_lot', 'PROC_MB_lot', 'PROC_MP_lot']) {
      await c.query(`CALL "${lot}"($1::text, $2::date, 'enregistrer')`, [uid, jour]);
    }
    await c.query('COMMIT');
    const { rows: [cnt] } = await c.query('SELECT count(*)::int AS n FROM "PARAM_empreintes" WHERE user_id = $1', [uid]);
    assert.equal(cnt.n, 27);
  } finally {
    await c.end();
    await socle.close();
    await essai.supprimer();
  }
});

test('Le graphe suit les vues imbriquées, les fonctions récursives et leurs surcharges, sans profondeur arbitraire', async () => {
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
      SELECT tables_lues, formules_lues, reglages_lus FROM outils."FUNC_graphe_sql"($1)
    `, [`SELECT "FUNC_ZZ_a"(), outils."FUNC_reglage"('budget.centresStandards'), outils."FUNC_formule_sql"('exemple.future')`]);
    assert.deepEqual(dep.tables_lues.sort(), ['MP_core_projects', 'MP_tasks', 'REG_parameters', 'REG_profile_parameters']);
    assert.deepEqual(dep.formules_lues, ['exemple.future']);
    assert.deepEqual(dep.reglages_lus, ['budget.centresStandards']);
  } finally {
    await c.end();
    await essai.supprimer();
  }
});

test('PARAM_procedures refuse les incohérences à la déclaration et une empreinte amputée à l’exécution', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    const declarer = (familles, tri = 'id') => c.query(`
      CALL outils."PROC_declarer_procedure"('PROC_CL_periodes', 'CL', 'periodes', 10, $1::text[], 'test.sql',
        'f."cycleLinkId" || ''@'' || f."periodKey"', $2::text)`, [familles, tri]);
    await assert.rejects(declarer([]), /vide ou dupliquée/);
    await assert.rejects(declarer(['periodes', 'periodes']), /vide ou dupliquée/);
    await assert.rejects(declarer(['fantome']), /inconnue/);
    await assert.rejects(declarer(['financement_fn']), /empreinte incomplète/);
    await assert.rejects(declarer(['periodes'], 'absent'), /colonne de tri inconnue/);
    await declarer(['periodes'], 'periodKey');
    const { rows: [p] } = await c.query(`SELECT "sqlCalcSelect", "sqlResSelect" FROM "PARAM_procedures" WHERE nom = 'PROC_CL_periodes'`);
    assert.ok(p.sqlCalcSelect.endsWith('ORDER BY "periodKey"'));
    assert.ok(p.sqlResSelect.endsWith('ORDER BY r."periodKey"'));
    await c.query(`DELETE FROM "PARAM_familles_entrees" WHERE famille = 'periodes'`);
    await assert.rejects(c.query(`CALL "PROC_CL_periodes"('p', current_date, 'total', NULL, NULL, NULL)`), /manquante/);
  } finally {
    await c.end();
    await essai.supprimer();
  }
});
