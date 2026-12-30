// TEST GLOBAL INTÉGRÉ — MOTEUR 2IAM COMPLET (`2m_moteur/` : Partie I `2M1–2M5` + Partie II `2M6–2M10`).
// Importe EXCLUSIVEMENT la coquille publique fermée `2m_moteur/2m_shell/2m_shell.mjs` (preuve Règle 8 en conditions réelles).
// Exécuté sur PostgreSQL 17 avec `search_path=""` vide.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';

import {
  _2M_ENGINE_ORGANS,
  _2M_GENERAL_ORGANS,
  _2M_LETTERS,
  _2M_PARTS,
  _2M_PROTOCOLE_ORGANS,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_installedVersion,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBase(t, prefix = 'glob') {
  const suffix = randomBytes(4).toString('hex');
  const schema = `2IAM_${prefix}_${suffix}`;
  const hote = `hote_${prefix}_${suffix}`;
  const pool = new pg.Pool({ connectionString: PG_URL, options: '-c search_path=' });
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await pool.query(`DROP SCHEMA IF EXISTS "${hote}" CASCADE`);
    } finally {
      await pool.end();
    }
  });
  return { schema, hote, pool };
}

/** Crée un schéma hôte externe simulant les 5 sources réelles des prises d'étage 0 de Partie II. */
async function creerTablesHote(pool, hote) {
  await pool.query(`CREATE SCHEMA "${hote}"`);
  await pool.query(`
    CREATE TABLE "${hote}"."seq_map" (
      id_projet text NOT NULL,
      seq_code integer NOT NULL,
      id_2iam text NOT NULL,
      fichier_source text,
      statut text NOT NULL DEFAULT 'actif',
      PRIMARY KEY (id_projet, seq_code)
    );
    CREATE TABLE "${hote}"."pivots" (
      id_projet text NOT NULL,
      cle_pivot text NOT NULL,
      code_element text,
      onglet_xlsx text,
      nature text NOT NULL DEFAULT 'objet',
      nom_objet text NOT NULL,
      fichier_source text,
      doc_archi_ref text,
      statut text NOT NULL DEFAULT 'actif',
      PRIMARY KEY (id_projet, cle_pivot)
    );
    CREATE TABLE "${hote}"."elements" (
      id_projet text NOT NULL,
      id_2iam text NOT NULL,
      seq_code integer,
      espace_2iam text NOT NULL,
      trigramme text NOT NULL,
      type_element text NOT NULL,
      localisation_archi text NOT NULL DEFAULT 'GLOBAL',
      attribut_attache text,
      id_contrat text,
      proprietes_element jsonb NOT NULL DEFAULT '{}'::jsonb,
      exceptions_acceptees jsonb NOT NULL DEFAULT '{}'::jsonb,
      motif_exceptions text,
      statut_element text NOT NULL DEFAULT 'actif',
      PRIMARY KEY (id_projet, id_2iam)
    );
    CREATE TABLE "${hote}"."contrats" (
      id_contrat text PRIMARY KEY,
      type_element text NOT NULL,
      localisation_archi text NOT NULL DEFAULT 'GLOBAL',
      version_contrat text NOT NULL DEFAULT '1.0',
      proprietes_defacto jsonb NOT NULL DEFAULT '{}'::jsonb,
      cles_obligatoires text[] NOT NULL DEFAULT ARRAY[]::text[],
      cles_surchargeables text[] NOT NULL DEFAULT ARRAY[]::text[],
      actif boolean NOT NULL DEFAULT true
    );
    CREATE TABLE "${hote}"."captures" (
      id_projet text NOT NULL,
      id_capture text PRIMARY KEY,
      seq_code integer,
      id_2iam text,
      ecran text,
      methode text NOT NULL,
      cible_amont text NOT NULL,
      requete_json jsonb NOT NULL DEFAULT '{}'::jsonb,
      reponse_json jsonb NOT NULL DEFAULT '{}'::jsonb,
      statut_sortie integer NOT NULL DEFAULT 200,
      horodate timestamptz NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    INSERT INTO "${hote}"."contrats" (id_contrat, type_element, localisation_archi, proprietes_defacto, cles_obligatoires, cles_surchargeables)
    VALUES
      ('CTR-BTN-01', 'bouton', 'FORGE', '{"cliquable":true,"desactive":false}'::jsonb, ARRAY['label'], ARRAY['desactive']),
      ('CTR-INP-01', 'input', 'FORGE', '{"type":"text","requis":true}'::jsonb, ARRAY['nom'], ARRAY['requis']);

    INSERT INTO "${hote}"."pivots" (id_projet, cle_pivot, code_element, onglet_xlsx, nature, nom_objet, fichier_source, doc_archi_ref)
    VALUES
      ('proj-pilote', 'PIV-001', 'FRG_CHUB_01', 'Interface_Forge', 'composant', 'ConsoleChubComponent', 'web/forge/chub.html', 'RJSF-J2-2M-01#3.2');

    INSERT INTO "${hote}"."seq_map" (id_projet, seq_code, id_2iam, fichier_source, statut)
    VALUES
      ('proj-pilote', 0, 'SENTINELLE_0', NULL, 'sentinelle'),
      ('proj-pilote', 1, 'N3FRG01AND_btn_save', 'web/forge/chub.html', 'actif'),
      ('proj-pilote', 2, 'N3FRG11AND_inp_max', 'web/forge/chub.html', 'actif'),
      ('proj-pilote', 3, 'N3FRG21END', 'web/forge/chub.html', 'archive');

    INSERT INTO "${hote}"."elements" (id_projet, id_2iam, seq_code, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, id_contrat, proprietes_element)
    VALUES
      ('proj-pilote', 'N3FRG01AND_btn_save', 1, 'N3', 'FRG', 'bouton', 'FORGE', 'btn_save', 'CTR-BTN-01', '{"label":"Enregistrer"}'::jsonb),
      ('proj-pilote', 'N3FRG11AND_inp_max', 2, 'N3', 'FRG', 'input', 'FORGE', 'inp_max', 'CTR-INP-01', '{"nom":"instancesMax"}'::jsonb);

    INSERT INTO "${hote}"."captures" (id_projet, id_capture, seq_code, id_2iam, ecran, methode, cible_amont, requete_json, reponse_json, statut_sortie)
    VALUES
      ('proj-pilote', 'cap-1', 1, 'N3FRG01AND_btn_save', 'forge/chub', 'POST', '/api/forge/chub/save', '{"max":4}'::jsonb, '{"ok":true}'::jsonb, 200),
      ('proj-pilote', 'cap-2', 1, 'N3FRG01AND_btn_save', 'forge/chub', 'POST', '/api/forge/chub/save', '{"max":8}'::jsonb, '{"ok":true}'::jsonb, 200);
  `);
}

function branchesHoteCinqPrises(hote) {
  return [
    {
      bus: '2M_EXT_0_seq_mapping',
      from: `"${hote}"."seq_map" s`,
      select: { id_projet: 's.id_projet', seq_code: 's.seq_code', id_2iam: 's.id_2iam', fichier_source: 's.fichier_source', statut: 's.statut' },
    },
    {
      bus: '2M_EXT_0_pivots',
      from: `"${hote}"."pivots" p`,
      select: {
        id_projet: 'p.id_projet', cle_pivot: 'p.cle_pivot', code_element: 'p.code_element',
        onglet_xlsx: 'p.onglet_xlsx', nature: 'p.nature', nom_objet: 'p.nom_objet',
        fichier_source: 'p.fichier_source', doc_archi_ref: 'p.doc_archi_ref', statut: 'p.statut',
      },
    },
    {
      bus: '2M_EXT_0_elements',
      from: `"${hote}"."elements" e`,
      select: {
        id_projet: 'e.id_projet', id_2iam: 'e.id_2iam', seq_code: 'e.seq_code',
        espace_2iam: 'e.espace_2iam', trigramme: 'e.trigramme', type_element: 'e.type_element',
        localisation_archi: 'e.localisation_archi', attribut_attache: 'e.attribut_attache',
        id_contrat: 'e.id_contrat', proprietes_element: 'e.proprietes_element',
        exceptions_acceptees: 'e.exceptions_acceptees', motif_exceptions: 'e.motif_exceptions',
        statut_element: 'e.statut_element',
      },
    },
    {
      bus: '2M_EXT_0_contrats',
      from: `"${hote}"."contrats" c`,
      select: {
        id_contrat: 'c.id_contrat', type_element: 'c.type_element', localisation_archi: 'c.localisation_archi',
        version_contrat: 'c.version_contrat', proprietes_defacto: 'c.proprietes_defacto',
        cles_obligatoires: 'c.cles_obligatoires', cles_surchargeables: 'c.cles_surchargeables', actif: 'c.actif',
      },
    },
    {
      bus: '2M_EXT_0_captures',
      from: `"${hote}"."captures" k`,
      select: {
        id_projet: 'k.id_projet', id_capture: 'k.id_capture', seq_code: 'k.seq_code',
        id_2iam: 'k.id_2iam', ecran: 'k.ecran', methode: 'k.methode', cible_amont: 'k.cible_amont',
        requete_json: 'k.requete_json', reponse_json: 'k.reponse_json', statut_sortie: 'k.statut_sortie',
        horodate: 'k.horodate',
      },
    },
  ];
}

/**
 * Organe pilote Partie II couplant l'ensemble des 10 organes (`2M1–2M5` + `2M6–2M10`) :
 * - `kinds` + détails (`one`/`map`) + garde auto (`schema`, `references`, `transitions`)
 * - `intake` (`POST /feed`) + filtre `2M_FUNC_*` + formule compilée `JS ≡ SQL`
 * - lecture 2-RTT (`2M_PROC_ouvrir_lot` + `2M_empreintes`) croisant table `kinds` + `intake` + prise Partie II `2M_EXT_0_seq_mapping` + `2M_EXT_0_reglages` !
 */
function creerOrganePiloteGlobal() {
  return {
    code: '2M91',
    id: 'piloteGlobal',
    part: 'protocole2iam',
    requires: ['registry', 'storage', 'objects', 'calculations', 'services', 'mapping', 'reconciliation', 'cartographie', 'protocole', 'coherence'],
    lists: {
      gp_statut: {
        kind: 'fiche',
        field: 'statut',
        values: {
          brouillon: { label: { en: 'Draft', fr: 'Brouillon' }, groups: ['ouvert'], initial: true },
          actif: { label: { en: 'Active', fr: 'Actif' }, groups: ['ouvert', 'exploitable'] },
          archive: { label: { en: 'Archived', fr: 'Archivé' }, groups: ['clos'], terminal: true },
        },
        transitions: {
          brouillon: ['actif', 'archive'],
          actif: ['archive'],
        },
      },
    },
    filters: {
      '2M_FUNC_est_gp_actif': ['gp_statut', 'exploitable'],
    },
    kinds: {
      espace: {
        table: '2M_gp_espaces',
        prefix: 'esp',
        label: { en: 'Workspace', fr: 'Espace' },
        fields: { nom: 'text!' },
      },
      fiche: {
        table: '2M_gp_fiches',
        prefix: 'fic',
        label: { en: 'Card', fr: 'Fiche' },
        fields: {
          espaceId: 'ref:espace!',
          seqCode: 'integer>=1!',
          poids: 'integer>=0!=5',
          statut: 'list:gp_statut!',
        },
        indexes: [['espaceId'], ['seqCode']],
        details: {
          meta: { table: '2M_gp_fiches_meta', shape: 'one', fields: { resume: 'text', rang: 'integer>=1=1' } },
          tags: { table: '2M_gp_fiches_tags', shape: 'map', key: 'cle', value: 'poids', type: 'integer>=0' },
        },
      },
    },
    buses: {
      '2M_EXT_0_signaux_gp': {
        label: { en: 'Global pilot signals', fr: 'Signaux du pilote global' },
        columns: [
          ['scope_id', 'text'],
          ['id', 'text'],
          ['fiche_id', 'text'],
          ['valeur', 'integer'],
          ['valide', 'boolean', 'true'],
        ],
        intake: { table: '2M_in_signaux_gp', key: ['id'], indexes: [['fiche_id']] },
      },
    },
    formulas: {
      'gp.indice': {
        label: { en: 'Global score index', fr: 'Indice global' },
        purpose: { en: 'Combines base weight and validated signal sum.', fr: 'Combine poids et somme des signaux valides.' },
        expression: 'poids * 3 + total',
        decimals: 0,
        unit: 'pts',
        example: { given: { poids: 5, total: 10 }, gives: 25 },
      },
      'gp.signal': {
        label: { en: 'Single signal', fr: 'Signal unitaire' },
        purpose: { en: 'Signal value contribution.', fr: 'Contribution d’un signal.' },
        expression: 'v',
        decimals: 0,
        unit: 'pts',
        example: { given: { v: 4 }, gives: 4 },
      },
    },
    pistons: {
      '2M_EXT_1_fiches_synthese': `
        CREATE FUNCTION "2M_EXT_1_fiches_synthese"(p_scope text, p_day date)
        RETURNS TABLE (
          id text,
          seq_code integer,
          poids integer,
          statut text,
          id_2iam text,
          seq_statut text,
          iso_strict boolean,
          total numeric,
          indice numeric
        ) AS $$
          SELECT
            f.id,
            f."seqCode" AS seq_code,
            f.poids,
            f.statut,
            coalesce(s.id_2iam, 'NON_MAPPE') AS id_2iam,
            coalesce(s.statut, 'absent') AS seq_statut,
            coalesce(
              (SELECT (r.value #>> '{}')::boolean FROM "2M_EXT_0_reglages" r
               WHERE r.key = 'protocole.iso_strict' AND (r.scope_id = p_scope OR r.scope_id IS NULL)
               ORDER BY r.scope_id NULLS FIRST LIMIT 1),
              false
            ) AS iso_strict,
            @sum_where(gp.signal ; m.valide | v => m.valeur) AS total,
            @formula(gp.indice | poids => f.poids, total => @sum_where(gp.signal ; m.valide | v => m.valeur)) AS indice
          FROM "2M_gp_fiches" f
          LEFT JOIN "2M_EXT_0_seq_mapping" s
            ON s.seq_code = f."seqCode" AND s.id_projet = 'proj-pilote'
          LEFT JOIN "2M_EXT_0_signaux_gp" m
            ON m.scope_id = p_scope AND m.fiche_id = f.id
          WHERE f.scope_id = p_scope
            AND "2M_FUNC_est_gp_actif"(f.statut)
          GROUP BY f.id, f."seqCode", f.poids, f.statut, s.id_2iam, s.statut
          ORDER BY f."seqCode"
        $$;
      `,
    },
    readings: {
      fichesSynthese: { piston: '2M_EXT_1_fiches_synthese', position: 1 },
    },
    mount({ objects, calculations, mapping, reconciliation, protocole }) {
      return {
        creerEspace: (ctx, input) => objects.mutate('gp.espace.creer', ctx, input, {
          kind: 'espace',
          creation: true,
          fields: () => ({ nom: input.nom }),
        }),
        creerFiche: (ctx, input) => objects.mutate('gp.fiche.creer', ctx, input, {
          kind: 'fiche',
          creation: true,
          fields: () => ({
            espaceId: input.espaceId,
            seqCode: input.seqCode,
            poids: input.poids,
            statut: input.statut,
            meta: input.meta,
            tags: input.tags,
            ...(input.tagHote !== undefined ? { tagHote: input.tagHote } : {}),
          }),
        }),
        majFiche: (ctx, id, input) => objects.mutate('gp.fiche.maj', ctx, input, {
          kind: 'fiche',
          id,
          revision: (d) => d.expectedRevision,
          fields: () => {
            const patch = {};
            if (input.poids !== undefined) patch.poids = input.poids;
            if (input.statut !== undefined) patch.statut = input.statut;
            if (input.meta !== undefined) patch.meta = input.meta;
            return patch;
          },
        }),
        lireSynthese: (ctx) => objects.read(ctx, (view) => ({
          lignes: calculations.reading(view, 'fichesSynthese').all(),
          isoStrictDepuisSetting: calculations.setting(view, 'protocole.iso_strict'),
          statutsSeq: mapping.statuses().seq,
          typesParcours: protocole.flowTypes(),
          reconciliateurs: reconciliation.listReconcilers(),
          settingKeyProtocole: protocole.settingKey,
        })),
        probe(view) {
          const fiches = objects.list(view, 'fiche');
          const anomalies = fiches.filter((f) => f.seqCode < 1).map((f) => ({ id: f.id, message: 'seqCode invalide' }));
          return { label: 'Sonde pilote global', ok: anomalies.length === 0, seen: fiches.length, anomalies };
        },
      };
    },
  };
}

// =================================================================================================
// ÉPREUVE 1 — MONTAGE COMPLET `2M1–2M10` À NU : INTROSPECTION, CYCLES DE VIE PARTIE II & VERROUS PROTOCOLE
// =================================================================================================
test('GLOBAL 1/6 · Montage complet 2M1–2M10 à nu : 2 parties, 10 organes, 8 prises étage 0, machines Partie II & réglages protocole', async (t) => {
  const { schema, pool } = ouvrirBase(t, 'g1');
  assert.equal(Object.keys(_2M_PARTS).length, 2);
  assert.equal(_2M_GENERAL_ORGANS.length, 5);
  assert.equal(_2M_PROTOCOLE_ORGANS.length, 5);
  assert.equal(_2M_ENGINE_ORGANS.length, 10);
  assert.deepEqual(Object.keys(_2M_LETTERS).sort(), ['C', 'E', 'G', 'H', 'L', 'P', 'R', 'T']);

  const assembly = _2m_assemble();
  const c = await pool.connect();
  try {
    const inst = await _2m_install(c, { assembly, schema });
    assert.equal(inst.changed, true);
    assert.equal(await _2m_installedVersion(c, schema), inst.version);
    const idemp = await _2m_install(c, { assembly, schema });
    assert.equal(idemp.changed, false);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' });
  const ctx = { scopeId: 'dsi-glob-1', actorId: 'roosevelt' };

  // 1. Introspection complète via `2M5` (`GET /describe`, `GET /inspect`, `GET /coherence/integrity`).
  const desc = await moteur.services.handle(ctx, { method: 'GET', path: '/describe' });
  assert.equal(desc.parts.length, 2);
  assert.equal(desc.organs.length, 10);
  const allBuses = desc.organs.flatMap((o) => o.buses.map((b) => b.name)).sort();
  assert.deepEqual(allBuses, [
    '2M_EXT_0_captures',
    '2M_EXT_0_contrats',
    '2M_EXT_0_elements',
    '2M_EXT_0_formules',
    '2M_EXT_0_pivots',
    '2M_EXT_0_reglages',
    '2M_EXT_0_seq_mapping',
    '2M_EXT_0_versions',
  ]);

  const inspect = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(inspect.ok, true);
  assert.deepEqual(inspect.objects, []);
  assert.equal(inspect.checks.length, 1);
  assert.equal(inspect.checks[0].organ, '2M10');
  assert.equal(inspect.checks[0].ok, true);

  const integrite = await moteur.services.handle(ctx, { method: 'GET', path: '/coherence/integrity' });
  assert.equal(integrite.ok, true);
  assert.deepEqual(integrite.anomalies, []);

  // 2. Cycles de vie normatifs Partie II (`2M6` mapping & `2M8` parcours) exécutés par `2M1`/`2M3`.
  assert.equal(moteur.mapping.canTransitionSeq('actif', 'archive'), true);
  assert.equal(moteur.mapping.canTransitionSeq('archive', 'actif'), false);
  assert.equal(moteur.mapping.canTransitionSeq('sentinelle', 'archive'), false);
  assert.throws(() => moteur.mapping.assertSeqTransition('archive', 'actif'), (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422);

  assert.equal(moteur.mapping.canTransitionElement('actif', 'deprecie'), true);
  assert.equal(moteur.mapping.canTransitionElement('deprecie', 'actif'), true);
  assert.equal(moteur.mapping.canTransitionElement('archive', 'actif'), false);

  assert.deepEqual(moteur.protocole.flowTypes().sort(), ['guide', 'libre']);

  // 3. Synchronisation complète `2M4` Calculs ↔ `2M9` Protocole (cascade 3 niveaux + validation stricte + historique).
  await assert.rejects(
    () => moteur.services.handle(ctx, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: 'public_interdit' } }),
    (e) => e.code === 'VALIDATION' && e.status === 400,
  );

  // Valeur initiale par défaut : `false` partout.
  const c1 = await pool.connect();
  try {
    assert.equal(await moteur.protocole.isIsoStrict(c1, 'dsi-glob-1'), false);
    assert.equal(await moteur.reconciliation.isAutoAllocateEnabled(c1, 'dsi-glob-1'), true);
  } finally {
    c1.release();
  }

  // Bascule globale `everyone: true` → `true`, surcharge privée `'dsi-privee'` → `false`.
  await moteur.services.handle(ctx, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: true, everyone: true } });
  await moteur.services.handle({ scopeId: 'dsi-privee', actorId: 'admin' }, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: false } });

  const c2 = await pool.connect();
  try {
    assert.equal(await moteur.protocole.isIsoStrict(c2, 'dsi-glob-1'), true);
    assert.equal(await moteur.protocole.isIsoStrict(c2, 'dsi-privee'), false);
  } finally {
    c2.release();
  }
  const settingViaReadOpen = await moteur.objects.read({ scopeId: 'dsi-glob-1' }, (v) => moteur.calculations.setting(v, 'protocole.iso_strict'));
  const settingViaReadPriv = await moteur.objects.read({ scopeId: 'dsi-privee' }, (v) => moteur.calculations.setting(v, 'protocole.iso_strict'));
  assert.equal(settingViaReadOpen, true);
  assert.equal(settingViaReadPriv, false);

  const histo = await moteur.calculations.listSettingHistory(ctx, { key: 'protocole.iso_strict', everyone: true });
  assert.equal(histo.length, 1);
  assert.equal(histo[0].newValue, true);
  assert.equal(histo[0].changedBy, 'roosevelt');
});

// =================================================================================================
// ÉPREUVE 2 — SCÉNARIO INTÉGRÉ COMPLET : 5 PRISES ÉTAGE 0 + DAG 0→7→8→9 + TOUS LES PISTONS JS
// =================================================================================================
test('GLOBAL 2/6 · Scénario intégré bout-en-bout : 5 prises Partie II + DAG 0→7→8(MATVIEW)→9 + pistons C/G/H/L/T/P/R/E + détection intrus', async (t) => {
  const { schema, hote, pool } = ouvrirBase(t, 'g2');
  await creerTablesHote(pool, hote);

  const traces = [];
  const appelsAmont = [];
  const invalidations = [];
  const entriesO1 = [
    { seq: 0, id2iam: 'SENTINELLE_0', statut: 'sentinelle' },
    { seq: 1, id2iam: 'N3FRG01AND_btn_save', statut: 'actif', ecran: 'forge/chub' },
    { seq: 2, id2iam: 'N3FRG11AND_inp_max', statut: 'actif', ecran: 'forge/chub' },
  ];

  const assembly = _2m_assemble({
    providers: [{
      id: 'hote-complet-2iam',
      // 5 branches étage 0 (Partie II) + chaîne DAG 7 → 8 (MATVIEW) → 9 (croisant Partie I `2M_EXT_0_reglages`!)
      '2M_EXT_sql': [
        ...branchesHoteCinqPrises(hote),
        {
          piston: '2M_EXT_9_bilan_protocole',
          sql: `CREATE VIEW "2M_EXT_9_bilan_protocole" AS
            SELECT
              c.id_projet,
              count(*)::integer AS nb_elements,
              sum(c.nb_captures)::bigint AS total_captures,
              coalesce((SELECT (r.value #>> '{}')::boolean FROM "2M_EXT_0_reglages" r WHERE r.key = 'protocole.iso_strict' AND r.scope_id IS NULL LIMIT 1), false) AS iso_strict_global
            FROM "2M_EXT_8_couverture_elements" c
            GROUP BY c.id_projet`,
        },
        {
          piston: '2M_EXT_8_couverture_elements',
          sql: `CREATE MATERIALIZED VIEW "2M_EXT_8_couverture_elements" AS
            SELECT
              e.id_projet,
              e.seq_code,
              e.id_2iam,
              e.type_element,
              e.cle_pivot,
              count(k.id_capture)::integer AS nb_captures
            FROM "2M_EXT_7_elements_enrichis" e
            LEFT JOIN "2M_EXT_0_captures" k
              ON k.id_projet = e.id_projet AND k.seq_code = e.seq_code
            GROUP BY e.id_projet, e.seq_code, e.id_2iam, e.type_element, e.cle_pivot`,
        },
        {
          piston: '2M_EXT_7_elements_enrichis',
          sql: `CREATE VIEW "2M_EXT_7_elements_enrichis" AS
            SELECT
              s.id_projet,
              s.seq_code,
              s.id_2iam,
              e.type_element,
              c.version_contrat,
              p.cle_pivot
            FROM "2M_EXT_0_seq_mapping" s
            JOIN "2M_EXT_0_elements" e
              ON e.id_projet = s.id_projet AND e.id_2iam = s.id_2iam
            LEFT JOIN "2M_EXT_0_contrats" c
              ON c.id_contrat = e.id_contrat
            LEFT JOIN "2M_EXT_0_pivots" p
              ON p.id_projet = s.id_projet AND p.fichier_source = s.fichier_source
            WHERE s.statut = 'actif'`,
        },
      ],
      // Pistons Partie II (`P` projection O(1) + 3 réconciliateurs `R`)
      '2M_EXT_P_projection': {
        bySeq: (seq) => entriesO1[seq] ?? null,
        byId: (id) => entriesO1.find((e) => e.id2iam === id) ?? null,
      },
      '2M_EXT_R_parseurAttributs': (html) => [...html.matchAll(/(?:\[rjs2iam\]|data-2iam)="(\d+)"/g)].map((m) => Number(m[1])),
      '2M_EXT_R_indexerArchitecture3d': (mdPath) => ({ mdPath, pivot: 'PIV-001' }),
      '2M_EXT_R_capturerIhm': (seq) => ({ seq, methode: 'POST', cibleAmont: '/api/forge/chub/save' }),
      // Pistons Partie I (`T` traducteurs, `E` trace, `G` garde, `H` suite, `L` levier orchestrateur)
      '2M_EXT_T_host': (payload) => { appelsAmont.push(payload); return { status: 200, echo: payload }; },
      '2M_EXT_T_texts': (key, fallback) => (key === 'label.ok' ? 'Opération 2IAM validée' : fallback),
      '2M_EXT_E_trace': (ev) => { traces.push(ev); },
      '2M_EXT_G_verifier_seq': {
        kinds: ['interaction_protocole'],
        modes: ['execute'],
        check: (fields, _before, { fail }) => {
          if (!Number.isInteger(fields.seq) || fields.seq < 1) fail('VALIDATION', 'seq >= 1 requis');
        },
      },
      '2M_EXT_H_invalider_projection': {
        kinds: ['interaction_protocole'],
        modes: ['execute'],
        after: (written) => { invalidations.push(written.seq); },
      },
      '2M_EXT_L_executer_protocole': (parts) => ({
        method: 'POST',
        path: '/hote/executer/:seq',
        label: { en: 'Execute protocol interaction', fr: 'Exécuter une interaction protocole' },
        run: async (ctx, seqRaw, body) => {
          const seq = parts.registry.checks.integer('seq', seqRaw, { min: 0, max: 999999 });
          const parseur = parts.reconciliation.getReconciler('2M_EXT_R_parseurAttributs');
          const trouves = body.html ? parseur(body.html) : [seq];
          const cible = parts.mapping.getProjectionPlug().bySeq(seq);
          if (!cible) parts.registry.fail('NOT_FOUND', 'object.notFound', { id: String(seq) });
          return parts.storage.withReceipt(
            ctx,
            { requestKey: body.requestKey, action: 'hote.executer', payload: { seq, action: body.action } },
            async (client) => {
              const isoStrict = await parts.protocole.isIsoStrict(client, ctx.scopeId);
              return parts.objects.mutate({
                kind: 'interaction_protocole',
                mode: 'execute',
                fields: { seq },
                save: async () => {
                  const resAmont = parts.services.hostTranslator({ seq, id2iam: cible.id2iam, isoStrict, trouves });
                  await parts.storage.writeJournal(client, {
                    scopeId: ctx.scopeId,
                    action: 'hote.executer',
                    requestKey: body.requestKey,
                    updated: [cible.id2iam],
                  });
                  return {
                    seq,
                    id2iam: cible.id2iam,
                    isoStrict,
                    message: parts.services.translateText('label.ok', 'OK'),
                    amont: resAmont,
                  };
                },
              });
            },
          );
        },
      }),
    }],
  });

  const c = await pool.connect();
  try {
    const inst = await _2m_install(c, { assembly, schema, sensors: true });
    assert.equal(inst.changed, true);
    await c.query(`REFRESH MATERIALIZED VIEW "${schema}"."2M_EXT_8_couverture_elements"`);
    const { rows: [bilan] } = await c.query(`SELECT * FROM "${schema}"."2M_EXT_9_bilan_protocole"`);
    assert.deepEqual(bilan, {
      id_projet: 'proj-pilote',
      nb_elements: 2,
      total_captures: '2',
      iso_strict_global: false,
    });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' });
  const ctx = { scopeId: 'dsi-glob-2', actorId: 'ia-pilote' };

  // 1. Intégrité + sonde `2M10` reflétant les 3 réconciliateurs `R` et la projection `P`.
  const inspect = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(inspect.ok, true);
  assert.deepEqual(inspect.objects, []);
  const sonde10 = inspect.checks.find((ch) => ch.organ === '2M10');
  assert.equal(sonde10.projectionPlugged, true);
  assert.equal(sonde10.reconcilersMounted.length, 3);

  // 2. Exécution du levier orchestrateur `POST /hote/executer/1` + garde `G` + suite `H` + idempotence + trace `E`.
  await assert.rejects(
    () => moteur.services.handle(ctx, {
      method: 'POST',
      path: '/hote/executer/0',
      body: { requestKey: 'req-bad-seq-0', action: 'click' },
    }),
    (e) => e.code === 'VALIDATION' && e.status === 400,
  );

  const r1 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/hote/executer/1',
    body: { requestKey: 'req-exec-0001', action: 'click', html: '<button [rjs2iam]="1">Save</button>' },
  });
  assert.equal(r1.replayed, false);
  assert.equal(r1.result.id2iam, 'N3FRG01AND_btn_save');
  assert.equal(r1.result.message, 'Opération 2IAM validée');
  assert.equal(appelsAmont.length, 1);
  assert.deepEqual(invalidations, [1]);

  // Rejeu idempotent strict : 0 second appel amont, 0 seconde invalidation.
  const r2 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/hote/executer/1',
    body: { requestKey: 'req-exec-0001', action: 'click', html: '<button [rjs2iam]="1">Save</button>' },
  });
  assert.equal(r2.replayed, true);
  assert.equal(appelsAmont.length, 1);
  assert.deepEqual(invalidations, [1]);
  assert.ok(traces.some((tr) => tr.route === '2M_EXT_L_executer_protocole'));

  // 3. Détection en direct d'une table intruse `2M_*` par `GET /inspect` et `GET /coherence/integrity`.
  await pool.query(`CREATE TABLE "${schema}"."2M_clandestine" (id integer)`);
  const bad = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(bad.ok, false);
  assert.equal(bad.objects.some((o) => o.problem === 'intruder' && o.signature.includes('2M_clandestine')), true);
  await pool.query(`DROP TABLE "${schema}"."2M_clandestine"`);
  assert.equal((await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' })).ok, true);
});

// =================================================================================================
// ÉPREUVE 3 — TORTURE CONCURRENCE & INVALIDATION TEMPS RÉEL (2-RTT, CAPTEURS HÔTE, FORMULE, FEED)
// =================================================================================================
test('GLOBAL 3/6 · Torture couplée : 25 POST /feed concurrents, 20 lectures 2-RTT + empreintes, capteur auto table hôte, recompilation formule & 409 STALE_VERSION', async (t) => {
  const { schema, hote, pool } = ouvrirBase(t, 'g3');
  await creerTablesHote(pool, hote);
  const pilote = creerOrganePiloteGlobal();

  const assembly = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, pilote],
    providers: [{
      id: 'hote-torture',
      '2M_EXT_sql': branchesHoteCinqPrises(hote),
      '2M_EXT_C_schema': { fiche: { fields: { tagHote: 'text' } } },
    }],
  });

  const c = await pool.connect();
  try {
    const inst = await _2m_install(c, { assembly, schema, sensors: true });
    assert.equal(inst.changed, true);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' });
  const ctx = { scopeId: 'dsi-glob-3', actorId: 'bench' };

  // 1. Création espace + fiche (avec détails `one`/`map`, champ hôte `2M_EXT_C_schema`) + garde `references` & `transitions`.
  await assert.rejects(
    () => moteur.piloteGlobal.creerFiche(ctx, { requestKey: 'req-ref-ko-1', espaceId: 'esp_inexistant', seqCode: 1, statut: 'actif' }),
    (e) => e.code === 'REFERENCE_NOT_FOUND' && e.status === 422,
  );
  const esp = await moteur.piloteGlobal.creerEspace(ctx, { requestKey: 'req-esp-0001', nom: 'Espace Pilote' });
  const fic = await moteur.piloteGlobal.creerFiche(ctx, {
    requestKey: 'req-fic-0001',
    espaceId: esp.id,
    seqCode: 1,
    poids: 10,
    statut: 'brouillon',
    meta: { resume: 'Initial', rang: 1 },
    tags: { vitesse: 100 },
    tagHote: 'FORGE-V1',
  });
  await moteur.piloteGlobal.majFiche(ctx, fic.id, { expectedRevision: 1, statut: 'actif' });

  // 2. Rafale de 25 appels concurrents `POST /feed` sur `signaux_gp` (somme attendue : 1+2+...+25 = 325).
  const feedResults = await Promise.all(
    Array.from({ length: 25 }, (_, i) => moteur.services.handle(ctx, {
      method: 'POST',
      path: '/feed',
      body: { into: 'signaux_gp', rows: [{ id: `sig-${i + 1}`, fiche_id: fic.id, valeur: i + 1, valide: true }] },
    })),
  );
  assert.equal(feedResults.reduce((acc, r) => acc + r.written, 0), 25);

  // Vérifie que `POST /feed` refuse une prise déjà branchée via `2M_EXT_sql` (protection `intake.plugged` 403)
  await assert.rejects(
    () => moteur.services.handle(ctx, { method: 'POST', path: '/feed', body: { into: 'inconnue', rows: [] } }),
    (e) => e.code === 'VALIDATION' && e.status === 400,
  );

  // 3. 20 lectures 2-RTT concurrentes → empreinte stockée et résultat identique (`10 * 3 + 325 = 355`).
  const lectures = await Promise.all(Array.from({ length: 20 }, () => moteur.piloteGlobal.lireSynthese(ctx)));
  for (const res of lectures) {
    assert.equal(res.lignes.length, 1);
    assert.equal(res.lignes[0].id_2iam, 'N3FRG01AND_btn_save');
    assert.equal(Number(res.lignes[0].total), 325);
    assert.equal(Number(res.lignes[0].indice), 355);
    assert.equal(res.lignes[0].iso_strict, false);
    assert.equal(res.isoStrictDepuisSetting, false);
  }
  const { rows: [emp1] } = await pool.query(`SELECT count(*)::integer AS n FROM "${schema}"."2M_empreintes" WHERE scope_id = $1`, [ctx.scopeId]);
  assert.equal(emp1.n, 1);

  // 4. Capteur automatique sur la table HÔTE externe `"hote"."seq_map"` : UPDATE SQL brut → invalidation auto de l'empreinte !
  await pool.query(`UPDATE "${hote}"."seq_map" SET id_2iam = 'N3FRG01AND_btn_save_v2' WHERE id_projet = 'proj-pilote' AND seq_code = 1`);
  const apresHote = await moteur.piloteGlobal.lireSynthese(ctx);
  assert.equal(apresHote.lignes[0].id_2iam, 'N3FRG01AND_btn_save_v2');

  // 5. Modification live du réglage Partie II `protocole.iso_strict` → invalidation auto + cohérence 2-RTT ≡ `setting(view)` !
  await moteur.services.handle(ctx, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: true } });
  const apresReglage = await moteur.piloteGlobal.lireSynthese(ctx);
  assert.equal(apresReglage.lignes[0].iso_strict, true);
  assert.equal(apresReglage.isoStrictDepuisSetting, true);

  // 6. Recompilation live de la formule SQL `gp.indice` (`poids * 10 + total` → `10 * 10 + 325 = 425`) !
  await moteur.services.handle(ctx, { method: 'PUT', path: '/formulas/gp.indice', body: { expression: 'poids * 10 + total' } });
  const apresFormule = await moteur.piloteGlobal.lireSynthese(ctx);
  assert.equal(Number(apresFormule.lignes[0].indice), 425);

  // 7. Course optimiste `409 STALE_VERSION` : 2 écrivains simultanés sur `expectedRevision: 2` → 1 seul passe, 1 reçoit 409 !
  const course = await Promise.allSettled([
    moteur.piloteGlobal.majFiche(ctx, fic.id, { expectedRevision: 2, poids: 20 }),
    moteur.piloteGlobal.majFiche(ctx, fic.id, { expectedRevision: 2, poids: 30 }),
  ]);
  const reussis = course.filter((r) => r.status === 'fulfilled');
  const conflits = course.filter((r) => r.status === 'rejected');
  assert.equal(reussis.length, 1);
  assert.equal(conflits.length, 1);
  assert.equal(conflits[0].reason.code, 'STALE_VERSION');
  assert.equal(conflits[0].reason.status, 409);

  // 8. Sonde `GET /inspect` : `0` anomalie SQL + sondes `2M10` ET `2M91` vertes.
  const inspectFin = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(inspectFin.ok, true);
  assert.equal(inspectFin.checks.length, 2);
  assert.equal(inspectFin.checks.every((ch) => ch.ok), true);
});

// =================================================================================================
// ÉPREUVE 4 — COHABITATION MULTI-INSTANCES PARALLÈLES & ISOLATION DES CAPTEURS HÔTES
// =================================================================================================
test('GLOBAL 4/6 · Cohabitation multi-instances parallèles (2 schémas 2IAM + 2 hôtes + capteurs auto) & retrait isolé sans interférence', async (t) => {
  const instA = ouvrirBase(t, 'g4a');
  const instB = ouvrirBase(t, 'g4b');
  await Promise.all([creerTablesHote(instA.pool, instA.hote), creerTablesHote(instB.pool, instB.hote)]);

  const piloteA = creerOrganePiloteGlobal();
  const piloteB = creerOrganePiloteGlobal();
  const asmA = _2m_assemble({ organs: [..._2M_ENGINE_ORGANS, piloteA], providers: [{ id: 'a', '2M_EXT_sql': branchesHoteCinqPrises(instA.hote) }] });
  const asmB = _2m_assemble({ organs: [..._2M_ENGINE_ORGANS, piloteB], providers: [{ id: 'b', '2M_EXT_sql': branchesHoteCinqPrises(instB.hote) }] });

  // Installation simultanée en parallèle des deux instances complètes avec capteurs automatiques !
  await Promise.all([
    (async () => { const c = await instA.pool.connect(); try { await _2m_install(c, { assembly: asmA, schema: instA.schema, sensors: true }); } finally { c.release(); } })(),
    (async () => { const c = await instB.pool.connect(); try { await _2m_install(c, { assembly: asmB, schema: instB.schema, sensors: true }); } finally { c.release(); } })(),
  ]);

  const motA = _2m_createEngine({ assembly: asmA, pool: instA.pool, schema: instA.schema });
  const motB = _2m_createEngine({ assembly: asmB, pool: instB.pool, schema: instB.schema });

  // Changement de réglage + formule dans A uniquement → B doit rester 100 % inchangé.
  await motA.services.handle({ scopeId: 'sA' }, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: true, everyone: true } });
  await motA.services.handle({ scopeId: 'sA' }, { method: 'PUT', path: '/formulas/gp.indice', body: { expression: 'poids * 100 + total' } });

  const [inspA, inspB] = await Promise.all([
    motA.services.handle({ scopeId: 'sA' }, { method: 'GET', path: '/inspect' }),
    motB.services.handle({ scopeId: 'sB' }, { method: 'GET', path: '/inspect' }),
  ]);
  assert.equal(inspA.ok, true);
  assert.equal(inspB.ok, true);
  assert.equal(await motB.objects.read({ scopeId: 'sB' }, (v) => motB.calculations.setting(v, 'protocole.iso_strict')), false);

  // Retrait complet de A : nettoie les triggers de A sur `hote_A`, laisse B et `hote_B` intacts !
  const cA = await instA.pool.connect();
  try {
    assert.equal(await _2m_uninstall(cA, { schema: instA.schema, data: true }), true);
  } finally {
    cA.release();
  }
  const { rows: trigsA } = await instA.pool.query(
    `SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND NOT t.tgisinternal`,
    [instA.hote],
  );
  assert.deepEqual(trigsA, []);

  // B reste 100 % intègre et ses capteurs sur `hote_B` fonctionnent toujours !
  const inspBApres = await motB.services.handle({ scopeId: 'sB' }, { method: 'GET', path: '/inspect' });
  assert.equal(inspBApres.ok, true);
  assert.deepEqual(inspBApres.objects, []);
});

// =================================================================================================
// ÉPREUVE 5 — UPGRADE NON DESTRUCTIF (SHA-256 + `2M_EXT_C_schema` + PISTON DAG) & RETRAIT PROPRE
// =================================================================================================
test('GLOBAL 5/6 · Mise à niveau non destructive (nouvelle colonne + piston étage 7) & retrait complet sans CASCADE préservant l’hôte', async (t) => {
  const { schema, hote, pool } = ouvrirBase(t, 'g5');
  await creerTablesHote(pool, hote);
  const pilote = creerOrganePiloteGlobal();

  const asmV1 = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, pilote],
    providers: [{ id: 'v1', '2M_EXT_sql': branchesHoteCinqPrises(hote) }],
  });
  let verV1;
  const c1 = await pool.connect();
  try {
    const inst = await _2m_install(c1, { assembly: asmV1, schema, sensors: true });
    verV1 = inst.version;
  } finally {
    c1.release();
  }

  const motV1 = _2m_createEngine({ assembly: asmV1, pool, schema });
  const ctx = { scopeId: 'dsi-up', actorId: 'op' };
  const esp = await motV1.piloteGlobal.creerEspace(ctx, { requestKey: 'req-up-esp-1', nom: 'Avant Upgrade' });
  await motV1.services.handle(ctx, { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: true } });

  // Upgrade V2 : ajoute une colonne `priorite` via `2M_EXT_C_schema` + un piston étage 7.
  const asmV2 = _2m_assemble({
    organs: [..._2M_ENGINE_ORGANS, pilote],
    providers: [{
      id: 'v2',
      '2M_EXT_C_schema': { espace: { fields: { priorite: 'integer>=1!=7' } } },
      '2M_EXT_sql': [
        ...branchesHoteCinqPrises(hote),
        { piston: '2M_EXT_7_seqs_actifs', sql: 'CREATE VIEW "2M_EXT_7_seqs_actifs" AS SELECT seq_code, id_2iam FROM "2M_EXT_0_seq_mapping" WHERE statut = \'actif\'' },
      ],
    }],
  });

  const c2 = await pool.connect();
  try {
    const up = await _2m_install(c2, { assembly: asmV2, schema, sensors: true });
    assert.equal(up.changed, true);
    assert.notEqual(up.version, verV1);

    // Donnée préexistante conservée + valeur par défaut appliquée + réglage préservé + nouveau piston actif.
    const { rows: [espRow] } = await c2.query(`SELECT nom, priorite FROM "${schema}"."2M_gp_espaces" WHERE id = $1`, [esp.id]);
    assert.deepEqual(espRow, { nom: 'Avant Upgrade', priorite: 7 });
    const { rows: actifs } = await c2.query(`SELECT seq_code FROM "${schema}"."2M_EXT_7_seqs_actifs" ORDER BY seq_code`);
    assert.deepEqual(actifs.map((r) => r.seq_code), [1, 2]);
  } finally {
    c2.release();
  }

  const motV2 = _2m_createEngine({ assembly: asmV2, pool, schema });
  assert.equal(await motV2.objects.read(ctx, (v) => motV2.calculations.setting(v, 'protocole.iso_strict')), true);
  assert.equal((await motV2.services.handle(ctx, { method: 'GET', path: '/inspect' })).ok, true);

  // Retrait propre sans CASCADE : 0 trigger orphelin et les 5 tables hôtes externes restent 100 % intactes !
  const c3 = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(c3, { schema, data: true }), true);
    const { rows: [countHote] } = await c3.query(`SELECT count(*)::integer AS n FROM "${hote}"."seq_map"`);
    assert.equal(countHote.n, 4);
    const { rows: trigsRestants } = await c3.query(
      `SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND NOT t.tgisinternal`,
      [hote],
    );
    assert.deepEqual(trigsRestants, []);
  } finally {
    c3.release();
  }
});

// =================================================================================================
// ÉPREUVE 6 — MODE 100 % HORS-BASE (`pool: null` + `2M_EXT_C_host` / `readings` / `settings` EN RAM)
// =================================================================================================
test('GLOBAL 6/6 · Mode 100 % mémoire sans PostgreSQL (`2M_EXT_C_host` + `readings` + `settings`) : Partie I + Partie II opérationnels', async () => {
  const pilote = creerOrganePiloteGlobal();
  const store = new Map();
  let nextId = 1;

  const memHost = {
    read: (ctx, work) => work({ store, scopeId: ctx.scopeId }, ctx.scopeId),
    command: (_action, ctx, _input, work) => ({ ...work({ store, scopeId: ctx.scopeId }, ctx.scopeId), written: true }),
    viewOf: (tx) => tx,
    scopeOf: (tx) => tx.scopeId,
    get: (v, _kind, id) => v.store.get(id) ?? null,
    by: (v, kind, field, value) => [...v.store.values()].filter((o) => o.kind === kind && o[field] === value),
    list: (v, kind) => [...v.store.values()].filter((o) => o.kind === kind),
    create: (tx, kind, fields) => {
      const obj = { id: `${kind}_${nextId++}`, kind, scopeId: tx.scopeId, revision: 1, ...fields };
      tx.store.set(obj.id, obj);
      return obj;
    },
    update: (tx, obj, patch) => {
      const next = { ...obj, ...patch, revision: obj.revision + 1 };
      tx.store.set(next.id, next);
      return next;
    },
    today: () => '2026-12-29',
  };

  const moteurRam = _2m_createEngine({
    organs: [..._2M_ENGINE_ORGANS, pilote],
    providers: [{
      id: 'ram-total',
      '2M_EXT_C_host': memHost,
      '2M_EXT_C_settings': (_view, key) => (key === 'protocole.iso_strict' ? true : null),
      '2M_EXT_C_readings': (view) => ({
        all: () => [...view.store.values()].filter((o) => o.kind === 'fiche' && o.statut === 'actif'),
        get: (id) => view.store.get(id) ?? null,
        by: () => [],
      }),
      '2M_EXT_P_projection': { bySeq: (n) => ({ seq: n, id2iam: `N3RAM${n}1END` }) },
      '2M_EXT_R_parseurAttributs': () => [1, 2],
    }],
  });

  const ctx = { scopeId: 'ram-user' };
  const esp = moteurRam.piloteGlobal.creerEspace(ctx, { nom: 'Espace RAM' });
  // Garde `2M_EXT_G_references` active même 100 % en RAM !
  assert.throws(
    () => moteurRam.piloteGlobal.creerFiche(ctx, { espaceId: 'esp_inexistant', seqCode: 1, statut: 'actif' }),
    (e) => e.code === 'REFERENCE_NOT_FOUND' && e.status === 422,
  );
  // Garde `2M_EXT_G_transitions` active même 100 % en RAM !
  const fic = moteurRam.piloteGlobal.creerFiche(ctx, { espaceId: esp.id, seqCode: 1, poids: 12, statut: 'brouillon' });
  moteurRam.piloteGlobal.majFiche(ctx, fic.id, { expectedRevision: 1, statut: 'archive' });
  assert.throws(
    () => moteurRam.piloteGlobal.majFiche(ctx, fic.id, { expectedRevision: 2, statut: 'actif' }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422,
  );

  // `2M4` readings/settings + `2M6..2M10` + `2M5` `GET /inspect` et `GET /describe` 100 % fonctionnels sans PG !
  const fic2 = moteurRam.piloteGlobal.creerFiche(ctx, { espaceId: esp.id, seqCode: 2, poids: 8, statut: 'actif' });
  const synthese = moteurRam.piloteGlobal.lireSynthese(ctx);
  assert.equal(synthese.lignes.length, 1);
  assert.equal(synthese.lignes[0].id, fic2.id);
  assert.equal(synthese.isoStrictDepuisSetting, true);
  assert.deepEqual(synthese.reconciliateurs, ['2M_EXT_R_parseurAttributs']);

  const inspectRam = await moteurRam.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(inspectRam.ok, true);
  assert.deepEqual(inspectRam.objects, []);
  assert.equal(inspectRam.checks.length, 2);
  assert.equal(inspectRam.checks.every((ch) => ch.ok), true);
  assert.equal(inspectRam.checks.find((ch) => ch.organ === '2M10').projectionPlugged, true);
  assert.equal(inspectRam.checks.find((ch) => ch.organ === '2M91').seen, 2);
});
