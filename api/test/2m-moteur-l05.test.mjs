// Essais réels PG 17 + Disque — Lot L05 : Modélisation 3D, Ancrage Paragraphes `idClé/Objet` (`2M_DOC_sections_ia`),
// Plan du Site (`2M_sitemap_noeuds`, `2M_sitemap_liens`), Pistons DAG Étage 3 (`2M_EXT_3_graphe_360`, `2M_EXT_3_plan_du_site`),
// Lecture 2-RTT `planDuSite`, Plus court chemin BFS avec prérequis séquentiels (`#2`) & Exports déterministes `sitemap-2iam.json` / `corpus-3d.json`.
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8) · PG 17 avec `-c search_path=` vide.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';

import {
  _2M_CORPUS_3D_SCHEMA,
  _2M_SITEMAP_SCHEMA,
  _2m_assemble,
  _2m_createEngine,
  _2m_findShortestPath,
  _2m_indexMarkdown3d,
  _2m_install,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL05(t, tag = 'l05') {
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

function creerDossierTemp(t, prefix = '2iam-l05-') {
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
// 1. INDEXATION 3D MARKDOWN, GRAPHE 360° (ÉTAGE 3) & EXPORT DÉTERMINISTE `corpus-3d.json`
// =================================================================================================
test('L05 · Indexation 3D Markdown sur disque, chaîne complète Paragraphe → Pivot → .md → Code → id2IAM/numSeq & corpus-3d.json', async (t) => {
  const { schema, pool } = ouvrirBaseL05(t, 'l05_3d');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-l05' };

  const root = creerDossierTemp(t);
  const docDir = join(root, 'archi-3d');
  mkdirSync(join(docDir, 'Plateforme/Passerelle'), { recursive: true });
  mkdirSync(join(docDir, 'Plateforme/Interface'), { recursive: true });

  writeFileSync(
    join(docDir, 'Plateforme/Passerelle/passerelle.md'),
    [
      '# Passerelle Centrale',
      '',
      '## Inventaire des objets',
      '| Clé Pivot | Nature | Objet | Fichier source |',
      '| :--- | :--- | :--- | :--- |',
      '| `PF-PAS-0001` | service | RouteurPasserelle | api/passerelle/routeur.mjs |',
      '',
      '## Règle de routage amont',
      'La passerelle `PF-PAS-0001` reçoit toutes les commandes normalisées et expose `N2PAS01ANDROUTAGE_AMONT`.',
    ].join('\n'),
    'utf8',
  );

  writeFileSync(
    join(docDir, 'Plateforme/Interface/ecrans.md'),
    [
      '# Écrans de pilotage',
      '',
      '| Clé Pivot | Nature | Objet | Fichier source |',
      '| :--- | :--- | :--- | :--- |',
      '| `PF-UI-0001` | composant | ConsolePilotage | web/pilotage/console.html |',
      '',
      '## Bouton de simulation',
      'Dans `PF-UI-0001`, le bouton `N3PLT01ANDBTN_SIMULER` appelle le service `PF-PAS-0001` avant validation.',
    ].join('\n'),
    'utf8',
  );

  // Vérification pure hors-base de l'indexeur 3D.
  const preview = _2m_indexMarkdown3d({ racineDir: docDir });
  assert.equal(preview.nbFichiers, 2);
  assert.equal(preview.pivots.length, 2);
  assert.ok(preview.sections.length >= 4);

  // Création projet, indexation en base PG 17, enregistrement contrat/éléments/séquences/liaisons.
  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-3d', nomProjet: 'Plateforme 3D' });
  const idx = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/cartographie/projets/proj-3d/indexer-3d',
    body: { racineDir: docDir },
  });
  assert.equal(idx.nbFichiers, 2);
  assert.equal(idx.nbPivotsIndexes, 2);
  assert.ok(idx.nbSectionsIndexees >= 4);

  await moteur.mapping.creerContrat(ctx, {
    idContrat: 'CTR_bouton_3D_v1',
    typeElement: 'bouton_action_back',
    localisationArchi: 'GLOBAL',
    proprietesDefacto: { incidence_back: true },
    clesObligatoires: ['label', 'incidence_back'],
    clesSurchargeables: [],
  });
  await moteur.mapping.enregistrerElement(ctx, 'proj-3d', {
    id2iam: 'N3PLT01ANDBTN_SIMULER',
    typeElement: 'bouton_action_back',
    proprietesElement: { label: 'Simuler' },
    allouerSeq: true,
    fichierSource: 'web/pilotage/console.html',
  });
  await moteur.mapping.enregistrerElement(ctx, 'proj-3d', {
    id2iam: 'N2PAS01ANDROUTAGE_AMONT',
    typeElement: 'entree_passerelle',
    allouerSeq: true,
    fichierSource: 'api/passerelle/routeur.mjs',
  });
  await moteur.mapping.lierPivotElement(ctx, 'proj-3d', {
    clePivot: 'PF-UI-0001',
    id2iam: 'N3PLT01ANDBTN_SIMULER',
    ongletXlsx: 'ecrans',
    fichierSource: 'web/pilotage/console.html',
  });
  await moteur.mapping.lierPivotElement(ctx, 'proj-3d', {
    clePivot: 'PF-PAS-0001',
    id2iam: 'N2PAS01ANDROUTAGE_AMONT',
    ongletXlsx: 'passerelle',
    fichierSource: 'api/passerelle/routeur.mjs',
  });

  // Vérification du piston d'étage 3 `"2M_EXT_3_graphe_360"` : chaîne complète Paragraphe ↔ Pivot ↔ Élément ↔ numSeq !
  const g360 = await moteur.cartographie.lireGraphe360(ctx, 'proj-3d', { clePivot: 'PF-UI-0001' });
  assert.equal(g360.length, 1);
  assert.equal(g360[0].id_2iam, 'N3PLT01ANDBTN_SIMULER');
  assert.equal(g360[0].seq_code, 1);
  assert.equal(g360[0].couple_lisible, 'N3PLT01ANDBTN_SIMULER / 1');
  assert.equal(g360[0].est_conforme_contrat, true);
  assert.ok(Array.isArray(g360[0].sections_doc) && g360[0].sections_doc.length >= 2);

  // Export déterministe `corpus-3d.json` (2 exports = même SHA-256 fichier).
  const corpusPath = join(root, 'corpus-3d.json');
  const c1 = await moteur.cartographie.exporterCorpus3d(ctx, 'proj-3d', { cheminFichier: corpusPath });
  const c2 = await moteur.services.handle(ctx, { method: 'GET', path: '/cartographie/projets/proj-3d/corpus-3d' });
  assert.equal(c1.corpus.schema, _2M_CORPUS_3D_SCHEMA);
  assert.equal(c1.sha256Fichier, c2.sha256Fichier);
  assert.equal(existsSync(corpusPath), true);
  assert.equal(c1.corpus.stats.nbPivots, 2);
  assert.equal(c1.corpus.stats.nbElementsLies, 2);
  const secBouton = c1.corpus.sections.find((s) => s.titre === 'Bouton de simulation');
  assert.deepEqual(secBouton.clesPivots, ['PF-PAS-0001', 'PF-UI-0001']);
  assert.deepEqual(secBouton.ids2iam, ['N3PLT01ANDBTN_SIMULER']);
});

// =================================================================================================
// 2. PLAN DU SITE, LECTURE 2-RTT `planDuSite` + CAPTEURS AUTO & EXPORT DÉTERMINISTE `sitemap-2iam.json`
// =================================================================================================
test('L05 · Plan du Site (2M_sitemap_noeuds/liens), lecture 2-RTT planDuSite invalidée par capteurs auto & sitemap-2iam.json', async (t) => {
  const { schema, pool } = ouvrirBaseL05(t, 'l05_map');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-map' };
  const root = creerDossierTemp(t);

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-map', nomProjet: 'Plan du Site' });
  await moteur.mapping.allouerSeq(ctx, 'proj-map', { id2iam: 'N3MAP01END' });
  await moteur.mapping.allouerSeq(ctx, 'proj-map', { id2iam: 'N3MAP11END' });
  await moteur.mapping.allouerSeq(ctx, 'proj-map', { id2iam: 'N3MAP21ANDLIEN_PARAMS' });

  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-map', {
    codeEcran: 'accueil',
    routeEcran: '/accueil',
    libelle: 'Accueil',
    id2iamEcran: 'N3MAP01END',
    estPointEntree: true,
  });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-map', {
    codeEcran: 'parametres',
    routeEcran: '/parametres',
    libelle: 'Paramètres',
    ecranParent: 'accueil',
    id2iamEcran: 'N3MAP11END',
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-map', {
    idLien: 'L-ACC-PAR',
    ecranSource: 'accueil',
    ecranCible: 'parametres',
    libelle: 'Ouvrir les paramètres',
    id2iamDeclencheur: 'N3MAP21ANDLIEN_PARAMS',
    poids: 1,
  });

  // 1. Lecture 2-RTT `GET /cartographie/projets/:id/plan-du-site` peuple `2M_empreintes` !
  const plan1 = await moteur.services.handle(ctx, { method: 'GET', path: '/cartographie/projets/proj-map/plan-du-site' });
  assert.equal(plan1.length, 2);
  assert.equal(plan1[0].code_ecran, 'accueil');
  assert.equal(plan1[0].seq_code_ecran, 1);
  assert.equal(plan1[0].couple_ecran, 'N3MAP01END / 1');
  assert.equal(plan1[0].liens_sortants.length, 1);
  assert.equal(plan1[0].liens_sortants[0].coupleDeclencheur, 'N3MAP21ANDLIEN_PARAMS / 3');

  const { rows: [emp1] } = await pool.query(
    `SELECT fingerprint, rows FROM "${schema}"."2M_empreintes" WHERE procedure = '2M_PROC_planDuSite' AND scope_id = 'proj-map'`,
  );
  assert.equal(emp1.rows, 2);

  // 2. Ajout d'un nouvel écran + lien : les capteurs automatiques `2M_PROC_surveiller_tables` invalident `2M_empreintes` !
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-map', {
    codeEcran: 'audit',
    routeEcran: '/audit',
    libelle: 'Audit',
    ecranParent: 'accueil',
  });
  const plan2 = await moteur.services.handle(ctx, { method: 'GET', path: '/cartographie/projets/proj-map/plan-du-site' });
  assert.equal(plan2.length, 3);

  const { rows: [emp2] } = await pool.query(
    `SELECT fingerprint FROM "${schema}"."2M_empreintes" WHERE procedure = '2M_PROC_planDuSite' AND scope_id = 'proj-map'`,
  );
  assert.notEqual(emp2.fingerprint, emp1.fingerprint);

  // 3. Export déterministe `sitemap-2iam.json` (2 exports = même SHA-256).
  const sitemapPath = join(root, 'sitemap-2iam.json');
  const s1 = await moteur.cartographie.exporterSitemap(ctx, 'proj-map', { cheminFichier: sitemapPath });
  const s2 = await moteur.services.handle(ctx, { method: 'GET', path: '/cartographie/projets/proj-map/sitemap' });
  assert.equal(s1.sitemap.schema, _2M_SITEMAP_SCHEMA);
  assert.equal(s1.sha256Fichier, s2.sha256Fichier);
  assert.equal(JSON.parse(readFileSync(sitemapPath, 'utf8')).stats.nbNoeuds, 3);
});

// =================================================================================================
// 3. PLUS COURT CHEMIN BFS/DIJKSTRA RESPECTANT LES PRÉREQUIS SÉQUENTIELS (`#2`) & CYCLES
// =================================================================================================
test('L05 · Plus court chemin du Plan du Site : respect des prérequis séquentiels (#2), dejaVisites, évitement back & gestion cycles', async (t) => {
  const { schema, pool } = ouvrirBaseL05(t, 'l05_bfs');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-bfs' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-nav', nomProjet: 'Navigation Séquentielle' });
  await moteur.mapping.allouerSeq(ctx, 'proj-nav', { id2iam: 'N3NAV01ANDBTN_PAR' });
  await moteur.mapping.allouerSeq(ctx, 'proj-nav', { id2iam: 'N3NAV11ANDBTN_SIM' });
  await moteur.mapping.allouerSeq(ctx, 'proj-nav', { id2iam: 'N3NAV21ANDBTN_VAL' });
  await moteur.mapping.allouerSeq(ctx, 'proj-nav', { id2iam: 'N3NAV31ANDBTN_RAC' });

  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-nav', { codeEcran: 'accueil', routeEcran: '/', libelle: 'Accueil', estPointEntree: true });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-nav', { codeEcran: 'parametres', routeEcran: '/params', libelle: 'Paramètres' });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-nav', { codeEcran: 'simulation', routeEcran: '/sim', libelle: 'Simulation' });
  // Écran protégé par un prérequis séquentiel obligatoire (`simulation` doit être visité avant !).
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-nav', {
    codeEcran: 'validation',
    routeEcran: '/valid',
    libelle: 'Validation',
    estAccessibleDirect: false,
    prerequisEcrans: ['simulation'],
  });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-nav', {
    codeEcran: 'coffre',
    routeEcran: '/coffre',
    libelle: 'Coffre inaccessible',
    prerequisEcrans: ['cle_introuvable'],
  });

  // Raccourci direct `accueil -> validation` (poids 1), mais bloqué tant que `simulation` n'est pas visité !
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-RACCOURCI', ecranSource: 'accueil', ecranCible: 'validation', id2iamDeclencheur: 'N3NAV31ANDBTN_RAC', poids: 1,
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-1', ecranSource: 'accueil', ecranCible: 'parametres', id2iamDeclencheur: 'N3NAV01ANDBTN_PAR', poids: 1,
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-CYCLE', ecranSource: 'parametres', ecranCible: 'accueil', typeLien: 'retour', poids: 1,
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-2', ecranSource: 'parametres', ecranCible: 'simulation', id2iamDeclencheur: 'N3NAV11ANDBTN_SIM', incidenceBack: true, poids: 2,
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-3', ecranSource: 'simulation', ecranCible: 'validation', id2iamDeclencheur: 'N3NAV21ANDBTN_VAL', incidenceBack: true, poids: 1,
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-nav', {
    idLien: 'L-COFFRE', ecranSource: 'accueil', ecranCible: 'coffre', poids: 1,
  });

  // 1. Sans `dejaVisites` : refuse le raccourci direct `L-RACCOURCI`, passe obligatoirement par `parametres → simulation → validation` !
  const cOblig = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/cartographie/projets/proj-nav/plan-du-site/chemin',
    body: { depart: 'accueil', arrivee: 'validation' },
  });
  assert.equal(cOblig.trouve, true);
  assert.deepEqual(cOblig.ecransTraverses, ['accueil', 'parametres', 'simulation', 'validation']);
  assert.equal(cOblig.nbEtapes, 3);
  assert.equal(cOblig.coutTotal, 4);
  assert.deepEqual(cOblig.etapes.map((e) => e.seqCodeDeclencheur), [1, 2, 3]);

  // 2. Avec `dejaVisites: ['simulation']` : le raccourci direct (1 étape, coût 1) devient légal !
  const cDirect = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/cartographie/projets/proj-nav/plan-du-site/chemin',
    body: { depart: 'accueil', arrivee: 'validation', dejaVisites: ['simulation'] },
  });
  assert.equal(cDirect.trouve, true);
  assert.deepEqual(cDirect.ecransTraverses, ['accueil', 'validation']);
  assert.equal(cDirect.nbEtapes, 1);
  assert.equal(cDirect.etapes[0].seqCodeDeclencheur, 4);

  // 3. `eviterIncidenceBack: true` bloque l'accès via `L-2` (action back) et signale proprement l'inaccessibilité.
  const cSansBack = await moteur.cartographie.trouverChemin(ctx, 'proj-nav', {
    depart: 'accueil',
    arrivee: 'validation',
    eviterIncidenceBack: true,
  });
  assert.equal(cSansBack.trouve, false);
  assert.deepEqual(cSansBack.prerequisManquants, ['simulation']);

  // 4. Écran à prérequis impossible + cycle présent → termine proprement sans boucle infinie.
  const cImpossible = await moteur.cartographie.trouverChemin(ctx, 'proj-nav', {
    depart: 'accueil',
    arrivee: 'coffre',
  });
  assert.equal(cImpossible.trouve, false);
  assert.deepEqual(cImpossible.prerequisManquants, ['cle_introuvable']);

  // 5. Test pur hors-base `_2m_findShortestPath` : départ === arrivee.
  const surPlace = _2m_findShortestPath({
    noeuds: [{ codeEcran: 'a', routeEcran: '/a', libelle: 'A' }],
    liens: [],
    depart: 'a',
    arrivee: 'a',
  });
  assert.equal(surPlace.trouve, true);
  assert.equal(surPlace.mode, 'deja_sur_ecran');
});

// =================================================================================================
// 4. INTÉGRITÉ `2M_VIEW_integrite = 0`, UPGRADE NON DESTRUCTIF & RETRAIT PROPRE SANS `CASCADE`
// =================================================================================================
test('L05 · Intégrité 0 anomalie (3 tables + 2 pistons étage 3 + lecture 2-RTT), upgrade conservant le Plan du Site & retrait sans CASCADE', async (t) => {
  const { schema, pool } = ouvrirBaseL05(t, 'l05_life');
  const { assembly, moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-life' };

  const insp1 = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(insp1.ok, true);
  assert.deepEqual(insp1.objects, []);

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-life', nomProjet: 'Survie L05' });
  await moteur.cartographie.enregistrerSectionDoc(ctx, 'proj-life', {
    idSection: 'DOC#1',
    docSource: 'guide.md',
    titre: 'Introduction',
    clesPivots: ['PF-UI-0001'],
  });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-life', {
    codeEcran: 'home',
    routeEcran: '/home',
    libelle: 'Home',
    estPointEntree: true,
  });

  // Upgrade forcé : préserve `2M_DOC_sections_ia` et `2M_sitemap_noeuds` (`keeps_data = true`).
  const c = await pool.connect();
  try {
    const up = await _2m_install(c, { assembly, schema, force: true, sensors: true });
    assert.equal(up.changed, true);
  } finally {
    c.release();
  }

  assert.equal((await moteur.cartographie.listerSectionsDoc(ctx, 'proj-life')).length, 1);
  assert.equal((await moteur.cartographie.listerPlanDuSite(ctx, 'proj-life')).length, 1);
  assert.equal((await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' })).ok, true);

  // Retrait complet sans CASCADE : 0 résidu !
  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema, data: true }), true);
    const { rows: [ns] } = await cEnd.query('SELECT to_regnamespace($1) IS NOT NULL AS existe', [`"${schema}"`]);
    assert.equal(ns.existe, false);
  } finally {
    cEnd.release();
  }
});
