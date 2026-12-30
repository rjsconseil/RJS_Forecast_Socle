// Essais réels PG 17 + Disque — Lot L06 : Modèle d'Écran Annoté (`ecran / id_Sequence_2IAM / id_2IAM`),
// Catalogue des Contrats d'Interaction Amont (`2M_ihm_captures` alimentant nativement `2M_EXT_0_captures`),
// Lecture 2-RTT `ecransAnnotes`, Contrôles inactifs visibles/lisibles, Rendus Markdown & SVG déterministes.
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8) · PG 17 avec `-c search_path=` vide.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';

import {
  _2M_ECRAN_ANNOTE_SCHEMA,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL06(t, tag = 'l06') {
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

function creerDossierTemp(t, prefix = '2iam-l06-') {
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
// 1. ÉCRAN ANNOTÉ COMPLET (8 CONTRÔLES TYPÉS, CASE INACTIVE, CONTRATS AMONT, RENDUS MD & SVG)
// =================================================================================================
test('L06 · Écran annoté complet (console passerelle) : 100 % contrôles typés + id2IAM/numSeq + case inactive + contrats amont + rendus MD & SVG', async (t) => {
  const { schema, pool } = ouvrirBaseL06(t, 'l06_ecran');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-l06' };
  const dir = creerDossierTemp(t);

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-console', nomProjet: 'Console Passerelle' });

  // Allocation de séquences `1..8` (1 écran + 7 contrôles).
  const ids = [
    'N3CON01END',                       // 1 : écran console passerelle
    'N3CON11ANDINP_NB_INSTANCES',       // 2 : input nombre d'instances
    'N3CON21ANDLST_MODE_ROUTAGE',       // 3 : liste mode de routage
    'N3CON31ANDCHK_MULTI_INSTANCES',    // 4 : checkbox inactive (visible & lisible, non éditable)
    'N3CON41ANDBTN_SIMULER',            // 5 : bouton action Classe B (simulation Dry-Run)
    'N3CON51ANDBTN_APPLIQUER',          // 6 : bouton action Classe B (application, prérequis simulation)
    'N3CON61ANDLIEN_RETOUR_ACCUEIL',    // 7 : lien navigation pure Classe A
    'N3CON71ANDSTATUT_CONSOLE',         // 8 : zone statut de retour
  ];
  for (const id2iam of ids) {
    await moteur.mapping.allouerSeq(ctx, 'proj-console', { id2iam, fichierSource: 'web/console/console.html' });
  }

  // Enregistre les écrans dans le Plan du Site.
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-console', {
    codeEcran: 'accueil',
    routeEcran: '/accueil',
    libelle: 'Accueil Atelier',
    estPointEntree: true,
  });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-console', {
    codeEcran: 'console-passerelle',
    routeEcran: '/atelier/passerelle',
    libelle: 'Console de Pilotage Passerelle',
    description: 'Permet de lire, simuler puis appliquer les paramètres techniques et routés.',
    ecranParent: 'accueil',
    id2iamEcran: 'N3CON01END',
    estAccessibleDirect: true,
    prerequisEcrans: ['accueil'],
  });

  // Enregistre les contrats d'interaction amont (alimentent nativement `2M_EXT_0_captures` !).
  const capSim = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/protocole/projets/proj-console/captures',
    body: {
      idCapture: 'CAP-SIM-01',
      id2iam: 'N3CON41ANDBTN_SIMULER',
      ecran: 'console-passerelle',
      methode: 'POST',
      cibleAmont: '/passerelle/params/simuler',
      entetes: { 'x-mode': 'dry-run' },
      requete: { instancesMax: 4, modeRoutage: 'equilibre' },
      reponse: { valide: true, delta: 1 },
      statutSortie: 200,
      classeInteraction: 'B',
      estReference: true,
      isoVerifie: true,
    },
  });
  assert.equal(capSim.id_capture, 'CAP-SIM-01');

  await moteur.protocole.enregistrerCapture(ctx, 'proj-console', {
    idCapture: 'CAP-APP-01',
    id2iam: 'N3CON51ANDBTN_APPLIQUER',
    ecran: 'console-passerelle',
    methode: 'POST',
    cibleAmont: '/passerelle/params/appliquer',
    requete: { instancesMax: 4, confirmation: true },
    reponse: { applique: true, revision: 2 },
    statutSortie: 200,
    classeInteraction: 'B',
    estReference: true,
    isoVerifie: false,
  });

  // Vérifie que la 5e prise étage 0 `"2M_EXT_0_captures"` remonte bien les 2 captures avec `seq_code` résolu !
  const { rows: busCaps } = await pool.query(`SELECT id_capture, seq_code, id_2iam, methode FROM "${schema}"."2M_EXT_0_captures" ORDER BY id_capture`);
  assert.deepEqual(busCaps, [
    { id_capture: 'CAP-APP-01', seq_code: 6, id_2iam: 'N3CON51ANDBTN_APPLIQUER', methode: 'POST' },
    { id_capture: 'CAP-SIM-01', seq_code: 5, id_2iam: 'N3CON41ANDBTN_SIMULER', methode: 'POST' },
  ]);

  // Enregistre les 7 contrôles typés de l'écran via `POST /parcours/projets/:id/ecrans/:ecran/elements`.
  const controlesDef = [
    { id2iam: 'N3CON61ANDLIEN_RETOUR_ACCUEIL', typeControle: 'lien', libelle: 'Retour accueil', zone: 'entete', ligne: 1, colonne: 1, ecranArrivee: 'accueil' },
    { id2iam: 'N3CON11ANDINP_NB_INSTANCES', typeControle: 'input', libelle: 'Nombre d’instances', zone: 'parametres', ligne: 1, colonne: 1, estObligatoire: true, etatInitial: { valeur: 2, min: 1, max: 16 } },
    { id2iam: 'N3CON21ANDLST_MODE_ROUTAGE', typeControle: 'liste', libelle: 'Mode de routage', zone: 'parametres', ligne: 1, colonne: 2, etatInitial: { valeur: 'equilibre', options: ['unique', 'equilibre'] } },
    { id2iam: 'N3CON31ANDCHK_MULTI_INSTANCES', typeControle: 'checkbox', libelle: 'Forcer mode secours', zone: 'parametres', ligne: 2, colonne: 1, estVisible: true, estActif: false, etatInitial: { coche: false, motifInactif: 'Réservé mode maintenance' } },
    { id2iam: 'N3CON41ANDBTN_SIMULER', typeControle: 'bouton', libelle: 'Simuler les changements', zone: 'actions', ligne: 1, colonne: 1, incidenceBack: true, idCaptureReference: 'CAP-SIM-01', idStatutRetour: 'N3CON71ANDSTATUT_CONSOLE' },
    { id2iam: 'N3CON51ANDBTN_APPLIQUER', typeControle: 'bouton', libelle: 'Appliquer en base', zone: 'actions', ligne: 1, colonne: 2, incidenceBack: true, prerequisEcrans: ['console-passerelle'], idCaptureReference: 'CAP-APP-01', idStatutRetour: 'N3CON71ANDSTATUT_CONSOLE' },
    { id2iam: 'N3CON71ANDSTATUT_CONSOLE', typeControle: 'statut_retour', libelle: 'Statut de retour 2IAM', zone: 'retour', ligne: 1, colonne: 1, etatInitial: { etat: 'idle' } },
  ];
  for (const ctrl of controlesDef) {
    await moteur.services.handle(ctx, {
      method: 'POST',
      path: '/cartographie/projets/proj-console/ecrans/console-passerelle/elements',
      body: ctrl,
    });
  }

  // 1. Lecture 2-RTT `GET /parcours/projets/:id/ecrans` + vérification empreinte `2M_empreintes` !
  const ecrans = await moteur.services.handle(ctx, { method: 'GET', path: '/cartographie/projets/proj-console/ecrans' });
  const consoleRow = ecrans.find((e) => e.code_ecran === 'console-passerelle');
  assert.equal(consoleRow.seq_code_ecran, 1);
  assert.equal(consoleRow.couple_ecran, 'N3CON01END / 1');
  assert.equal(consoleRow.nb_controles, 7);
  assert.equal(consoleRow.nb_controles_actifs, 6);
  assert.equal(consoleRow.nb_controles_inactifs, 1);
  assert.equal(consoleRow.nb_contrats_amont, 2);

  const { rows: [emp1] } = await pool.query(
    `SELECT fingerprint, rows FROM "${schema}"."2M_empreintes" WHERE procedure = '2M_PROC_ecransAnnotes' AND scope_id = 'proj-console'`,
  );
  assert.equal(emp1.rows, 2);

  // 2. Export descripteur + Markdown + SVG déterministes (2 appels = SHA-256 strictement identique !).
  const mdPath = join(dir, 'console-passerelle.md');
  const svgPath = join(dir, 'console-passerelle.svg');
  const jsonPath = join(dir, 'console-passerelle.json');
  const r1 = await moteur.cartographie.exporterEcranAnnote(ctx, 'proj-console', 'console-passerelle', {
    cheminMd: mdPath,
    cheminSvg: svgPath,
    cheminJson: jsonPath,
  });
  const r2 = await moteur.services.handle(ctx, {
    method: 'GET',
    path: '/cartographie/projets/proj-console/ecrans/console-passerelle/rendu',
  });

  assert.equal(r1.descriptor.schema, _2M_ECRAN_ANNOTE_SCHEMA);
  assert.equal(r1.sha256, r2.sha256);
  assert.equal(r1.markdown, r2.markdown);
  assert.equal(r1.svg, r2.svg);
  assert.equal(existsSync(mdPath), true);
  assert.equal(existsSync(svgPath), true);
  assert.equal(existsSync(jsonPath), true);

  // Vérifie le contenu Markdown & SVG (couples id2IAM/numSeq, case inactive lisible, contrats amont & ISO).
  assert.ok(r1.markdown.includes('N3CON41ANDBTN_SIMULER / 5'));
  assert.ok(r1.markdown.includes('INACTIF (lecture seule)'));
  assert.ok(r1.markdown.includes('POST /passerelle/params/simuler'));
  assert.ok(r1.markdown.includes('· ISO'));

  const svgText = readFileSync(svgPath, 'utf8');
  assert.ok(svgText.startsWith('<svg '));
  assert.ok(svgText.includes('data-2iam-svg-seq="4"'));
  assert.ok(svgText.includes('[INACTIF]'));
  assert.ok(svgText.includes('stroke-dasharray="4 3"'));
  assert.ok(svgText.includes('POST /passerelle/params/simuler'));
});

// =================================================================================================
// 2. INVALIDATION AUTOMATIQUE 2-RTT `ecransAnnotes`, INTÉGRITÉ `2M_VIEW_integrite = 0` & UPGRADE
// =================================================================================================
test('L06 · Invalidation auto 2-RTT sur changement de capture ou d’état actif, intégrité 0 anomalie, upgrade & retrait sans CASCADE', async (t) => {
  const { schema, pool } = ouvrirBaseL06(t, 'l06_life');
  const { assembly, moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops-life' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-l6', nomProjet: 'Cycle L06' });
  await moteur.mapping.allouerSeq(ctx, 'proj-l6', { id2iam: 'N3L6001ANDBTN_OK' });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-l6', {
    codeEcran: 'vue-1',
    routeEcran: '/vue-1',
    libelle: 'Vue 1',
    estPointEntree: true,
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-l6', 'vue-1', {
    id2iam: 'N3L6001ANDBTN_OK',
    typeControle: 'bouton',
    libelle: 'Valider',
    estActif: false,
    incidenceBack: true,
  });

  // Lecture 1 : inactif, sans capture amont.
  const l1 = await moteur.cartographie.listerEcransAnnotes(ctx, 'proj-l6');
  assert.equal(l1[0].nb_controles_inactifs, 1);
  assert.equal(l1[0].controles[0].contratAmont, null);

  // Ajout d'une capture de référence + réactivation du contrôle : capteurs auto invalident `2M_empreintes` !
  await moteur.protocole.enregistrerCapture(ctx, 'proj-l6', {
    idCapture: 'CAP-V1',
    id2iam: 'N3L6001ANDBTN_OK',
    ecran: 'vue-1',
    methode: 'POST',
    cibleAmont: '/api/valider',
    isoVerifie: true,
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-l6', 'vue-1', {
    id2iam: 'N3L6001ANDBTN_OK',
    typeControle: 'bouton',
    libelle: 'Valider',
    estActif: true,
    incidenceBack: true,
  });

  const l2 = await moteur.cartographie.listerEcransAnnotes(ctx, 'proj-l6');
  assert.equal(l2[0].nb_controles_actifs, 1);
  assert.equal(l2[0].controles[0].contratAmont.cibleAmont, '/api/valider');
  assert.equal(l2[0].controles[0].contratAmont.isoVerifie, true);

  // Intégrité `0` anomalie + upgrade forcé préservant captures et écrans + retrait sans `CASCADE` !
  assert.equal((await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' })).ok, true);
  const c = await pool.connect();
  try {
    assert.equal((await _2m_install(c, { assembly, schema, force: true, sensors: true })).changed, true);
  } finally {
    c.release();
  }
  assert.equal((await moteur.protocole.listerCaptures(ctx, 'proj-l6')).length, 1);
  assert.equal((await moteur.cartographie.listerEcransAnnotes(ctx, 'proj-l6'))[0].nb_controles, 1);

  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema, data: true }), true);
    const { rows: [ns] } = await cEnd.query('SELECT to_regnamespace($1) IS NOT NULL AS existe', [`"${schema}"`]);
    assert.equal(ns.existe, false);
  } finally {
    cEnd.release();
  }
});
