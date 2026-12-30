// Lots B.3 / B.5 / B.6 — Installation modulaire, unification des catalogues en base (PARAM_formules : calculs
// + 39 métriques, PARAM_reglages, PARAM_listes) et pilotage effectif BDD → JS à l'ouverture (runtime.catalogues).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { calcul, calculsDeclares } from '../src/produit/calculs/index.mjs';
import { listeSysteme } from '../../m_moteur/api/m_settings/m_system_lists.mjs';
import { situationsDeclarees } from '../../m_moteur/api/m_services/m_text/m_situations.mjs';
import { estDansGroupe, predicatDeGroupe, transitionPermise } from '../../shared/produit/etats.mjs';
import { evaluerDiagnostic } from '../../shared/produit/diagnostics.mjs';
import { CATALOGUE_LISTES } from '../../shared/produit/listes.mjs';
import { key, makeUser, rejects, sqlEssai, vue } from './helpers.mjs';

const estEnveloppeActive = predicatDeGroupe('M_envelopes', 'status', 'active');

test('B.3 · installation modulaire fichier par fichier : un socle N1+N2 sans application installe tout le cœur SQL et Financement', async (t) => {
  const modules = SOCLE_MODULES.filter((m) => m.level < 3 && m.id !== 'applications');
  const base = await ouvrirBaseEssai({ modules });
  t.after(() => base.supprimer());

  const fichiers = (await sqlEssai(base.url, 'SELECT DISTINCT fichier FROM "M_sql_objects" ORDER BY fichier')).map((r) => r.fichier);
  assert.deepEqual(fichiers, [
    '00-filtres.sql',
    '00-regles.sql',
    '01-relations.sql',
    '06-echeances.sql',
    '10-financement-fn.sql',
    '19-budget-partage.sql',
    'm_cycles.sql',
    'm_envelopes.sql',
    'm_extensions_sql.mjs',
    'm_core.sql',
    'm_caps.sql',
    'm_primitives.sql',
    'm_time.sql',
  ]);
  const lectures = (await sqlEssai(base.url, 'SELECT nom FROM "M_readings" ORDER BY nom')).map((r) => r.nom);
  assert.deepEqual(lectures, [
    'echeances', 'fnAbandon', 'fnEnveloppes', 'fnReglements', 'fnSources', 'fnVentilations',
    'partageAnnees', 'partageCycles', 'partageDetail', 'partageEcheances', 'partageEpargne', 'partageEquilibre', 'partageMembres', 'partageObjectifs', 'partagePostes',
  ]);

  // Les fonctions de la boîte à outils et les filtres PARAM_etats répondent immédiatement sans BPM.
  const [{ ok }] = await sqlEssai(base.url, `SELECT "FUNC_FN_enveloppe_active"('active') AS ok`);
  assert.equal(ok, true);
});

test('B.5 · l’installateur peuple PARAM_formules (calculs + métriques), PARAM_reglages et PARAM_listes avant toute ouverture Node', async (t) => {
  const base = await ouvrirBaseEssai({ frais: true });
  t.after(() => base.supprimer());

  // Sans avoir jamais appelé createSocle(), les trois catalogues sont déjà complets en PostgreSQL.
  const [counts] = await sqlEssai(base.url, `
    SELECT
      (SELECT count(*)::int FROM \"M_formulas\" WHERE origine AND sorte IN ('formule', 'agregat')) AS calculs,
      (SELECT count(*)::int FROM \"M_formulas\" WHERE origine AND sorte = 'metrique') AS metriques,
      (SELECT count(*)::int FROM \"M_settings\") AS reglages,
      (SELECT count(DISTINCT cle)::int FROM \"M_lists\" WHERE application IS NULL) AS listes_socle,
      (SELECT count(DISTINCT cle)::int FROM \"M_lists\" WHERE application IS NOT NULL) AS listes_apps,
      (SELECT count(DISTINCT cle)::int FROM \"M_lists\" WHERE table_etat IS NOT NULL) AS listes_etats
  `);
  assert.equal(counts.calculs, calculsDeclares().length);
  assert.equal(counts.metriques, 39);
  assert.ok(counts.reglages > 100);
  assert.equal(counts.listes_socle, CATALOGUE_LISTES.length);
  assert.ok(counts.listes_apps >= 0);
  assert.equal(counts.listes_etats, 4);

  // Une métrique de MetricEngine est évaluable directement en SQL via "M_FUNC_calculation".
  const [{ v }] = await sqlEssai(base.url,
    `SELECT "M_FUNC_calculation"('bpm.resultatPeriode', ARRAY['bpm.revenus', 'bpm.charges'], ARRAY[2500, 1800]::numeric[])::text AS v`);
  assert.equal(Number(v), 700);

  // La contrainte FK native sur PARAM_listes refuse tout code hors PARAM_etats pour une liste adossée aux états.
  await assert.rejects(
    sqlEssai(base.url, `INSERT INTO \"M_lists\" (cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat)
      VALUES ('taches.statut', 'Projets et tâches', 'Statuts', 1, 'fantome', 'Fantôme', 99, 'MP_tasks', 'status')`),
    { code: '23503' },
  );

  // L'édition d'une métrique en administration écrit sa traduction SQL dans PARAM_formules et survit à une mise à jour.
  const socle = await createSocle({ pgUrl: base.url, modules: SOCLE_MODULES });
  try {
    await socle.modules.administration.setParameter('metric.bpm.resultatPeriode', {
      value: 'bpm.revenus - bpm.charges + 10',
      expectedRevision: 0,
    });
    const [reglee] = await sqlEssai(base.url,
      `SELECT origine, sorte FROM \"M_formulas\" WHERE cle = 'bpm.resultatPeriode' AND formule = 'bpm.revenus - bpm.charges + 10'`);
    assert.deepEqual(reglee, { origine: false, sorte: 'metrique' });
    const [{ v: v2 }] = await sqlEssai(base.url,
      `SELECT "M_FUNC_calculation"('bpm.resultatPeriode', ARRAY['bpm.revenus', 'bpm.charges'], ARRAY[2500, 1800]::numeric[])::text AS v`);
    assert.equal(Number(v2), 710);
  } finally {
    await socle.close();
  }

  // Réinstallation avec rechargerDepuis : la surcharge de métrique est automatiquement retraduite en base neuve.
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(() => neuve.supprimer());
  await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(base.url, client, plan) });
  const [{ v: v3 }] = await sqlEssai(neuve.url,
    `SELECT "M_FUNC_calculation"('bpm.resultatPeriode', ARRAY['bpm.revenus', 'bpm.charges'], ARRAY[2500, 1800]::numeric[])::text AS v`);
  assert.equal(Number(v3), 710);
  const [{ n: sansMesure }] = await sqlEssai(neuve.url,
    `SELECT count(*)::int AS n FROM pg_class WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' AND reltuples < 0`);
  assert.equal(sansMesure, 0, 'chaque table rechargée a ses statistiques : les plans sont bons dès l’ouverture du site');
});

test('B.6 · PostgreSQL pilote le runtime JS : modifier PARAM_* en base change directement le comportement à l’ouverture', async (t) => {
  const base = await ouvrirBaseEssai({ frais: true });
  t.after(() => base.supprimer());

  // 1. Modifier les 6 catalogues PARAM_* directement en base (avant ouverture du socle).
  const c = new pg.Client({ connectionString: base.url });
  await c.connect();
  try {
    await c.query(`UPDATE \"M_states\" SET groupes = array_append(groupes, 'active') WHERE "table" = 'M_envelopes' AND champ = 'status' AND code = 'abandoned'`);
    await c.query(`DELETE FROM \"M_transitions\" WHERE "table" = 'M_envelopes' AND champ = 'status' AND depuis = 'active' AND vers = 'abandoned'`);
    await c.query(`UPDATE \"M_diagnostics\" SET ton = 'alert' WHERE cle = 'sante.projets.sansBudget'`);
    await c.query(`UPDATE \"M_formulas\" SET formule = 'plafond - paye', "sql" = '({plafond}::numeric - {paye}::numeric)' WHERE cle = 'budget.marge' AND origine`);
    await c.query(`UPDATE \"M_formulas\" SET formule = 'bpm.revenus - bpm.charges + 42', "sql" = '(({bpm.revenus}::numeric - {bpm.charges}::numeric) + 42::numeric)' WHERE cle = 'bpm.resultatPeriode' AND origine`);
    await c.query(`UPDATE \"M_settings\" SET origine = '420'::jsonb WHERE cle = 'seuil.horizon.engage'`);
    await c.query(`UPDATE \"M_lists\" SET libelle = 'Priorité critique DB' WHERE cle = 'projets.priorite' AND code = 'high'`);
  } finally {
    await c.end();
  }

  // 2. Ouvrir le socle sur cette base : tout le JS doit refléter les catalogues PostgreSQL.
  const socle = await createSocle({ pgUrl: base.url, modules: SOCLE_MODULES });
  try {
    // Graphe vivant des lectures chargé depuis PostgreSQL.
    assert.ok(socle.store.engine.catalogues?.dependancesLectures);
    assert.equal(Object.keys(socle.store.engine.catalogues.dependancesLectures.graphe).length, socle.lectures.size);

    // PARAM_etats (y compris prédicat compilé au chargement du module) et PARAM_transitions.
    socle.withRuntime(() => {
      assert.equal(estDansGroupe('M_envelopes', 'status', 'abandoned', 'active'), true);
      assert.equal(estEnveloppeActive('abandoned'), true);
      assert.equal(transitionPermise('M_envelopes', 'status', 'active', 'abandoned'), false);

      // PARAM_diagnostics : ton modifié en base lu par evaluerDiagnostic et situationsDeclarees.
      const diag = evaluerDiagnostic('sante.projets', [{ cle: 'sante.projets.sansBudget', si: true }]);
      assert.equal(diag.ton, 'alert');
      const sit = situationsDeclarees((k) => k).find((s) => s.cle === 'sante.projets');
      assert.equal(sit.cas.find((x) => x.cle === 'message.sante.projets.sansBudget').ton, 'alert');

      // PARAM_formules : calcul() et MetricEngine lisent la formule d'origine depuis la base.
      assert.equal(calcul('budget.marge', { plafond: 1000, paye: 300, aPayer: 200 }), 700);
      assert.equal(listeSysteme('projets.priorite').high, 'Priorité critique DB');
    });

    await vue(socle);
    socle.withRuntime(() => {
      const state = socle.state;
      // PARAM_reglages : valeur d'origine lue depuis la base.
      assert.equal(socle.parameters.value(state, 'seuil.horizon.engage'), 420);
      assert.equal(socle.parameters.effective(state, 'metric.bpm.resultatPeriode').value, 'bpm.revenus - bpm.charges + 42');
      assert.equal(listeSysteme('projets.priorite').high, 'Priorité critique DB');
    });

    // ObjectManager applique la table PARAM_transitions modifiée (refuse active → abandoned).
    const { ctx } = await makeUser(socle, { label: 'Test B6', openingStock: 5000, anchorDay: 1, cycleStartDate: '2026-10-01' });
    const created = await socle.modules.financement.createEnvelope(ctx, {
      requestKey: key('b6-env'),
      targetType: 'coreProject',
      amount: 500,
      allocationDate: '2026-11-01',
      fundingSource: 'cycle',
    });
    await rejects(
      socle.om.command('testB6Transition', ctx, { requestKey: key('b6-tr') }, (tx) => {
        const env = socle.om.owned(tx.draft, 'envelope', created.envelope.id, tx.userId);
        socle.om.update(tx, env, { status: 'abandoned' });
        return {};
      }),
      'FORBIDDEN_BY_RULE',
    );
  } finally {
    await socle.close();
  }
});
