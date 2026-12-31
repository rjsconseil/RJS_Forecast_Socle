// Essais réels PG 17 — Lot L02 : Compilateur DAG SQL (`2M_EXT_{0-9}_*`, loi `j < k`) & 5 Prises d'Admission Étage 0.
// Toutes les connexions PG utilisent `-c search_path=` (vide) : zéro dépendance au schéma par défaut.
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
import { _2m_checkStage } from '../../2m_moteur/base-de-donnees/2m_extensions_sql.mjs';
import { _2m_createScript } from '../../2m_moteur/base-de-donnees/2m_script.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

function ouvrirSchemasL02(t) {
  const suffix = randomUUID().slice(0, 8);
  const schema = `2IAM_l02_${suffix}`;
  const hote = `hote_l02_${suffix}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 6, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}", "${hote}" CASCADE`);
    await pool.end();
  });
  return { schema, hote, pool };
}

test('L02 · PG 17 Montage nu : 5 prises d’admission étage 0 typées, vides, idempotentes et 0 anomalie', async (t) => {
  const { schema, pool } = ouvrirSchemasL02(t);
  const assembly = _2m_assemble({ locale: 'fr' });

  const c = await pool.connect();
  try {
    const inst1 = await _2m_install(c, { assembly, schema });
    assert.equal(inst1.changed, true);
    const inst2 = await _2m_install(c, { assembly, schema });
    assert.equal(inst2.changed, false);
  } finally {
    c.release();
  }

  const attendues = [
    ['2M_EXT_0_seq_mapping', ['id_projet', 'seq_code', 'id_2iam', 'fichier_source', 'statut']],
    ['2M_EXT_0_pivots', ['id_projet', 'cle_pivot', 'code_element', 'onglet_xlsx', 'nature', 'nom_objet', 'fichier_source', 'doc_archi_ref', 'statut']],
    ['2M_EXT_0_elements', ['id_projet', 'id_2iam', 'seq_code', 'espace_2iam', 'trigramme', 'type_element', 'localisation_archi', 'attribut_attache', 'id_contrat', 'proprietes_element', 'exceptions_acceptees', 'motif_exceptions', 'statut_element']],
    ['2M_EXT_0_contrats', ['id_contrat', 'type_element', 'localisation_archi', 'version_contrat', 'proprietes_defacto', 'cles_obligatoires', 'cles_surchargeables', 'actif']],
    ['2M_EXT_0_captures', ['id_projet', 'id_capture', 'seq_code', 'id_2iam', 'ecran', 'methode', 'cible_amont', 'requete_json', 'reponse_json', 'statut_sortie', 'horodate']],
  ];

  for (const [vue, colonnesAttendues] of attendues) {
    const res = await pool.query(`SELECT * FROM "${schema}"."${vue}"`);
    const attendu = vue === '2M_EXT_0_contrats' ? 19 : 0;
    assert.equal(res.rows.length, attendu);
    assert.deepEqual(res.fields.map((f) => f.name), colonnesAttendues);
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });
  const check = await moteur.coherence.checkIntegrity({}, { scope: 'schema' });
  assert.equal(check.ok, true);
  assert.deepEqual(check.anomalies, []);

  const desc = await moteur.services.handle({}, { method: 'GET', path: '/describe' });
  const buses = desc.organs.flatMap((o) => o.buses);
  // 3 prises Partie I (2M4 : versions, reglages, formules) + 5 prises Partie II (2M6/2M7 : seq_mapping, pivots, elements, contrats, captures).
  assert.equal(buses.length, 8);
  assert.equal(buses.every((b) => b.plugged === false), true);
});

test('L02 · PG 17 Branchement hôte multi-tables (schéma externe) + chaîne DAG 0 → 7 → 8 → 9 (MATERIALIZED VIEW) & retrait propre', async (t) => {
  const { schema, hote, pool } = ouvrirSchemasL02(t);

  // L'hôte tient ses propres tables dans son propre schéma externe.
  await pool.query(`
    CREATE SCHEMA "${hote}";
    CREATE TABLE "${hote}"."pivots_a" (proj text, cle text, nom text, etat text);
    CREATE TABLE "${hote}"."pivots_b" (proj text, cle text, nom text, nature text);
    INSERT INTO "${hote}"."pivots_a" VALUES
      ('app-ext', 'PF-API-0001', 'RouteurPrincipal', 'actif'),
      ('app-ext', 'PF-API-0002', 'AncienService', 'archive');
    INSERT INTO "${hote}"."pivots_b" VALUES
      ('app-ext', 'PF-UI-0001', 'EcranPilotage', 'ecran'),
      ('app-ext', 'PF-UI-0002', 'BoutonValider', 'ecran');
  `);

  // Les pistons sont volontairement fournis dans le désordre (9, 7, 8) pour prouver le tri topologique.
  const assembly = _2m_assemble({
    providers: [{
      id: 'hote-externe',
      '2M_EXT_sql': [
        {
          bus: '2M_EXT_0_pivots',
          from: `"${hote}"."pivots_a" a`,
          select: { id_projet: 'a.proj', cle_pivot: 'a.cle', nom_objet: 'a.nom', statut: 'a.etat' },
        },
        {
          bus: '2M_EXT_0_pivots',
          from: `"${hote}"."pivots_b" b`,
          select: { id_projet: 'b.proj', cle_pivot: 'b.cle', nom_objet: 'b.nom', nature: 'b.nature' },
        },
        {
          piston: '2M_EXT_9_synthese_mat',
          sql: `
            -- Commentaire citant "2M_EXT_9_synthese_mat" ne doit pas être pris pour un cycle
            CREATE MATERIALIZED VIEW "2M_EXT_9_synthese_mat" AS
            SELECT id_projet, sum(nb)::integer AS total_actifs, count(*)::integer AS nb_natures
            FROM "2M_EXT_8_comptage_natures"
            GROUP BY id_projet
          `,
        },
        {
          piston: '2M_EXT_7_pivots_actifs',
          sql: `
            /* Commentaire bloc mentionnant "2M_EXT_8_comptage_natures" */
            CREATE VIEW "2M_EXT_7_pivots_actifs" AS
            SELECT id_projet, cle_pivot, nature, nom_objet
            FROM "2M_EXT_0_pivots"
            WHERE statut = 'actif'
          `,
        },
        {
          piston: '2M_EXT_8_comptage_natures',
          sql: `
            CREATE VIEW "2M_EXT_8_comptage_natures" AS
            SELECT id_projet, nature, count(*)::integer AS nb
            FROM "2M_EXT_7_pivots_actifs"
            GROUP BY id_projet, nature
          `,
        },
      ],
    }],
  });

  const c = await pool.connect();
  try {
    const inst = await _2m_install(c, { assembly, schema });
    assert.equal(inst.changed, true);

    // Vérification des résultats sur toute la chaîne 0 → 7 → 8 → 9.
    const r0 = await c.query(`SELECT cle_pivot, nature, statut FROM "${schema}"."2M_EXT_0_pivots" ORDER BY cle_pivot`);
    assert.equal(r0.rows.length, 4);
    assert.equal(r0.rows[0].nature, 'objet'); // valeur par défaut appliquée automatiquement !

    const r7 = await c.query(`SELECT cle_pivot FROM "${schema}"."2M_EXT_7_pivots_actifs" ORDER BY cle_pivot`);
    assert.deepEqual(r7.rows.map((r) => r.cle_pivot), ['PF-API-0001', 'PF-UI-0001', 'PF-UI-0002']);

    const r8 = await c.query(`SELECT nature, nb FROM "${schema}"."2M_EXT_8_comptage_natures" ORDER BY nature`);
    assert.deepEqual(r8.rows, [{ nature: 'ecran', nb: 2 }, { nature: 'objet', nb: 1 }]);

    const r9 = await c.query(`SELECT id_projet, total_actifs, nb_natures FROM "${schema}"."2M_EXT_9_synthese_mat"`);
    assert.deepEqual(r9.rows, [{ id_projet: 'app-ext', total_actifs: 3, nb_natures: 2 }]);

    // Réinstallation forcée : détruit et recrée proprement la MATERIALIZED VIEW + la chaîne de VIEW sans CASCADE !
    const reinstall = await _2m_install(c, { assembly, schema, force: true });
    assert.equal(reinstall.changed, true);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });
  const check = await moteur.coherence.checkIntegrity({}, { scope: 'schema' });
  assert.equal(check.ok, true);
  assert.deepEqual(check.anomalies, []);

  const desc = await moteur.services.handle({}, { method: 'GET', path: '/describe' });
  assert.equal(desc.plugged.branches.length, 2);
  assert.deepEqual(desc.plugged.stages.map((s) => s.name), [
    '2M_EXT_7_pivots_actifs',
    '2M_EXT_8_comptage_natures',
    '2M_EXT_9_synthese_mat',
  ]);

  // Désinstallation propre : supprime toute la chaîne 2M_* et le schéma, mais laisse le schéma hôte intact !
  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema, data: true }), true);
    const { rows: [ns2iam] } = await cEnd.query('SELECT to_regnamespace($1) IS NOT NULL AS yes', [`"${schema}"`]);
    const { rows: [nsHote] } = await cEnd.query('SELECT count(*)::int AS n FROM "' + hote + '"."pivots_a"');
    assert.equal(ns2iam.yes, false);
    assert.equal(nsHote.n, 2);
  } finally {
    cEnd.release();
  }
});

test('L02 · Loi DAG stricte j < k, protection étages natifs 1..6 et rejets de sécurité sur branches et pistons', () => {
  const known = new Set(['2M_EXT_0_pivots', '2M_EXT_7_a', '2M_EXT_8_b']);

  // 1. Cycle direct (auto-référence dans le corps).
  assert.throws(
    () => _2m_checkStage('2M_EXT_7_a', 'CREATE VIEW "2M_EXT_7_a" AS SELECT * FROM "2M_EXT_7_a"', known),
    /cycle direct interdit/,
  );

  // 2. Lecture même étage (j = k) et étage supérieur (j > k).
  assert.throws(
    () => _2m_checkStage('2M_EXT_7_c', 'CREATE VIEW "2M_EXT_7_c" AS SELECT * FROM "2M_EXT_7_a"', known),
    /loi DAG stricte j < k/,
  );
  assert.throws(
    () => _2m_checkStage('2M_EXT_7_c', 'CREATE VIEW "2M_EXT_7_c" AS SELECT * FROM "2M_EXT_8_b"', known),
    /loi DAG stricte j < k/,
  );

  // 3. Référence vers un étage inexistant dans le DAG.
  assert.throws(
    () => _2m_checkStage('2M_EXT_7_c', 'CREATE VIEW "2M_EXT_7_c" AS SELECT * FROM "2M_EXT_2_fantome"', known),
    /n’existe pas dans le DAG/,
  );

  // 4. Rejet de tout piston hôte tentant d'écrire sur un étage natif 0..6.
  for (const stage of [0, 1, 2, 3, 4, 5, 6]) {
    assert.throws(
      () => _2m_assemble({
        providers: [{
          id: 'hote-intrus',
          '2M_EXT_sql': [{ piston: `2M_EXT_${stage}_hijack`, sql: `CREATE VIEW "2M_EXT_${stage}_hijack" AS SELECT 1` }],
        }],
      }),
      /exclusivement aux étages 7 à 9/,
    );
  }

  // 5. Rejet d'un piston qui ment sur l'objet créé ou glisse un objet clandestin / DROP.
  const aMenteur = _2m_assemble({
    providers: [{
      id: 'hote-menteur',
      '2M_EXT_sql': [{ piston: '2M_EXT_7_innocent', sql: 'CREATE VIEW "2M_EXT_1_vol" AS SELECT 1' }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aMenteur }), /crée « 2M_EXT_1_vol » au lieu de/);

  const aClandestin = _2m_assemble({
    providers: [{
      id: 'hote-clandestin',
      '2M_EXT_sql': [{
        piston: '2M_EXT_7_ok',
        sql: 'CREATE VIEW "2M_EXT_7_ok" AS SELECT * FROM "2M_EXT_0_pivots"; CREATE TABLE "2M_secret" (x int);',
      }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aClandestin }), /objet SQL non déclaré interdite/);

  const aDestructif = _2m_assemble({
    providers: [{
      id: 'hote-drop',
      '2M_EXT_sql': [{
        piston: '2M_EXT_7_ok',
        sql: 'CREATE VIEW "2M_EXT_7_ok" AS SELECT * FROM "2M_EXT_0_pivots"; DROP TABLE "2M_etats";',
      }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aDestructif }), /instruction destructive/);

  // 6. Rejet des branches étage 0 mal formées (colonne inconnue, obligatoire manquante, point-virgule).
  const aColInconnue = _2m_assemble({
    providers: [{
      id: 'h1',
      '2M_EXT_sql': [{ bus: '2M_EXT_0_pivots', from: 't', select: { id_projet: '1', cle_pivot: '2', nom_objet: '3', intrus: '4' } }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aColInconnue }), /colonnes inconnues « intrus »/);

  const aColManquante = _2m_assemble({
    providers: [{
      id: 'h2',
      '2M_EXT_sql': [{ bus: '2M_EXT_0_pivots', from: 't', select: { id_projet: '1' } }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aColManquante }), /colonnes obligatoires manquantes « cle_pivot, nom_objet »/);

  const aInjectionFrom = _2m_assemble({
    providers: [{
      id: 'h3',
      '2M_EXT_sql': [{ bus: '2M_EXT_0_pivots', from: 't; DROP TABLE x', select: { id_projet: '1', cle_pivot: '2', nom_objet: '3' } }],
    }],
  });
  assert.throws(() => _2m_createScript({ assembly: aInjectionFrom }), /point-virgule interdit/);
});

test('L02 · PG 17 Alimentations natives (`feeds` avec et sans `always: true`) combinées aux branches hôtes', async (t) => {
  const { schema, hote, pool } = ouvrirSchemasL02(t);

  await pool.query(`
    CREATE SCHEMA "${hote}";
    CREATE TABLE "${hote}"."captures_ext" (proj text, cid text, meth text, cible text);
    INSERT INTO "${hote}"."captures_ext" VALUES ('p-ext', 'cap-ext-1', 'POST', '/chub/demo');
  `);

  // Organe de test branchant une alimentation native (`always: true`) sur une prise dédiée `2M_EXT_0_captures_demo`.
  const organeFeed = {
    code: '2M99',
    id: 'feedDemo',
    part: 'protocole2iam',
    requires: ['reconciliation'],
    buses: {
      '2M_EXT_0_captures_demo': {
        label: { en: 'Demo captures', fr: 'Captures démo' },
        columns: [
          ['id_projet', 'text'],
          ['id_capture', 'text'],
          ['seq_code', 'integer', 'NULL'],
          ['id_2iam', 'text', 'NULL'],
          ['ecran', 'text', 'NULL'],
          ['methode', 'text'],
          ['cible_amont', 'text'],
          ['requete_json', 'jsonb', "'{}'::jsonb"],
          ['reponse_json', 'jsonb', "'{}'::jsonb"],
          ['statut_sortie', 'integer', '200'],
          ['horodate', 'timestamptz', 'now()'],
        ],
      },
    },
    feeds: {
      '2M_EXT_0_captures_demo': {
        always: true,
        sql: "SELECT 'p-natif'::text AS id_projet, 'cap-natif-1'::text AS id_capture, NULL::integer AS seq_code, NULL::text AS id_2iam, NULL::text AS ecran, 'GET'::text AS methode, '/natif'::text AS cible_amont, '{}'::jsonb AS requete_json, '{}'::jsonb AS reponse_json, 200::integer AS statut_sortie, now() AS horodate",
      },
    },
    mount: () => ({}),
  };

  const assembly = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, organeFeed],
    providers: [{
      id: 'hote-cap',
      '2M_EXT_sql': [{
        bus: '2M_EXT_0_captures_demo',
        from: `"${hote}"."captures_ext" c`,
        select: { id_projet: 'c.proj', id_capture: 'c.cid', methode: 'c.meth', cible_amont: 'c.cible' },
      }],
    }],
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
    const { rows } = await c.query(`SELECT id_projet, id_capture, methode, cible_amont FROM "${schema}"."2M_EXT_0_captures_demo" ORDER BY id_capture`);
    assert.deepEqual(rows, [
      { id_projet: 'p-ext', id_capture: 'cap-ext-1', methode: 'POST', cible_amont: '/chub/demo' },
      { id_projet: 'p-natif', id_capture: 'cap-natif-1', methode: 'GET', cible_amont: '/natif' },
    ]);
  } finally {
    c.release();
  }
});

test('L02 · PG 17 Imbrication VIEW (8) → MATERIALIZED VIEW (7) → VIEW (0) + littéral texte 2M_EXT_8 sans faux positif', async (t) => {
  const { schema, pool } = ouvrirSchemasL02(t);
  const assembly = _2m_assemble({
    providers: [{
      id: 'hote-mixte',
      '2M_EXT_sql': [
        {
          piston: '2M_EXT_7_mat_pivots',
          sql: `
            CREATE MATERIALIZED VIEW "2M_EXT_7_mat_pivots" AS
            SELECT id_projet, cle_pivot, '2M_EXT_8_etiquette_texte'::text AS libelle
            FROM "2M_EXT_0_pivots"
          `,
        },
        {
          piston: '2M_EXT_8_vue_sur_mat',
          sql: `
            CREATE VIEW "2M_EXT_8_vue_sur_mat" AS
            SELECT id_projet, count(*)::integer AS total
            FROM "2M_EXT_7_mat_pivots"
            GROUP BY id_projet
          `,
        },
      ],
    }],
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
    // Réinstallation forcée puis retrait complet SANS CASCADE malgré VIEW (8) dépendant de MATERIALIZED VIEW (7) !
    await _2m_install(c, { assembly, schema, force: true });
    assert.equal(await _2m_uninstall(c, { schema, data: true }), true);
    const { rows: [ns] } = await c.query('SELECT to_regnamespace($1) IS NOT NULL AS yes', [`"${schema}"`]);
    assert.equal(ns.yes, false);
  } finally {
    c.release();
  }
});
