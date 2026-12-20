import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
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
