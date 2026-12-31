// LOT 11 — Banc des 3 Montages PG 17 (calque strict de `f-moteur-autonome.test.mjs`) :
//   • Montage #1 : Moteur `2m_moteur/` NU sur base vierge `"2IAM_*"` (8 prises étage 0 vides, 0 dépendance hôte) ;
//   • Montage #2 : Mini-App Externe HORS-FORECAST (HTTP pur Node + HTML vanilla ne portant QUE `data-2iam="1..6"`,
//                  zéro Forecast, zéro Angular, zéro CHUB) prouvant l'autonomie absolue du protocole 2IAM ;
//   • Montage #3 : Forecast Jambe 2 COMPLET sur les Deux Versants (Apprentissage 3D + Exécution Amont Bi-CHUB O(1) +
//                  Parcours à la volée + Couverture ISO 2-RTT + Audit étage 6 = 0 + Projection O(1) 2-RTT).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  _2m_assemble,
  _2m_checksumSeq,
  _2m_createEngine,
  _2m_createProtocolClient,
  _2m_install,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import {
  FORECAST_PROJET_FORGE,
  creerTransportAmontChub,
  importerCatalogueForgeDans2iam,
  monterMoteur2iamForecast,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const uniqueSchema = (tag) => `2IAM_l11_${tag}_${process.pid}_${Date.now().toString(36)}`;
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

function createPool(url = PG_URL) {
  return new pg.Pool({ connectionString: url, max: 6, options: '-c search_path=' });
}

// ===================================================================================================================
// MONTAGE #1 — MOTEUR 2IAM NU SUR BASE VIERGE (ZÉRO HÔTE)
// ===================================================================================================================
test('L11 · Montage #1 (Nu) : 2m_moteur/ autonome sur schéma vierge, 10 organes, 8 prises étage 0 vides & 0 anomalie', { skip: !PG_URL }, async (t) => {
  const pool = createPool();
  const schema = uniqueSchema('nu');
  const assembly = _2m_assemble();
  const engine = _2m_createEngine({ assembly, pool, schema });

  t.after(async () => {
    const c = await pool.connect().catch(() => null);
    if (c) {
      await _2m_uninstall(c, { schema, data: true }).catch(() => {});
      await c.query(`DROP SCHEMA IF EXISTS "${schema}"`).catch(() => {});
      c.release();
    }
    await pool.end().catch(() => {});
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }

  const desc = engine.services.describe();
  assert.equal(desc.organs.length, 10);
  assert.equal(desc.organs.flatMap((o) => o.buses ?? []).length, 8);

  const inspect = await engine.services.inspect({ scopeId: 'nu' });
  assert.equal(inspect.ok, true);
  assert.equal(inspect.checks.length, 1);

  const integ = await engine.coherence.checkIntegrity();
  assert.equal(integ.ok, true, JSON.stringify(integ.anomalies));
  assert.equal(integ.anomalies.length, 0);

  // Vérifie que les 5 prises Partie II sont toutes interrogeables à nu (`2M_EXT_0_contrats` porte les 19 contrats neutres GLOBAL v0.1).
  for (const bus of ['2M_EXT_0_seq_mapping', '2M_EXT_0_pivots', '2M_EXT_0_elements', '2M_EXT_0_contrats', '2M_EXT_0_captures']) {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM "${schema}"."${bus}"`);
    const attendu = bus === '2M_EXT_0_contrats' ? 19 : 0;
    assert.equal(rows[0].n, attendu, `Prise ${bus} doit exposer ${attendu} ligne(s) à nu`);
  }
});

// ===================================================================================================================
// MONTAGE #2 — MINI-APP EXTERNE HORS-FORECAST (HTTP VANILLA + HTML PUR `data-2iam="1..6"`, ZÉRO FORECAST/CHUB/ANGULAR)
// ===================================================================================================================
test('L11 · Montage #2 (Mini-App Externe Hors-Forecast) : HTML pur data-2iam=1..6, HTTP réel, Shadow, ISO & Parcours à la volée', { skip: !PG_URL }, async (t) => {
  const pool = createPool();
  const schema = uniqueSchema('externe');
  const workDir = mkdtempSync(join(tmpdir(), '2iam-l11-miniapp-'));
  const appDir = join(workDir, 'mini-app-stock');
  const docsDir = join(workDir, 'docs-3d');
  const shadowDir = join(workDir, 'shadow');
  mkdirSync(appDir, { recursive: true });
  mkdirSync(docsDir, { recursive: true });

  // 1. Vraie mini-app HTML/JS externe : SON CODE NE PORTE QUE `data-2iam="1..6"` (Anneau 1 strict !)
  const htmlOriginal = `<!doctype html>
<html lang="fr">
<body>
  <main data-2iam="1">
    <h1>Gestion Stock Atelier</h1>
    <button data-2iam="2">Lister articles</button>
    <input data-2iam="3" name="sku" />
    <input data-2iam="4" name="qte" type="number" />
    <button data-2iam="5">Réapprovisionner</button>
    <input data-2iam="6" type="checkbox" disabled />
  </main>
</body>
</html>
`;
  const htmlRel = 'index.html';
  writeFileSync(join(appDir, htmlRel), htmlOriginal, 'utf8');
  const shaHtmlAvant = sha256(htmlOriginal);

  // Documentation 3D Markdown externe ancrée par Clé Pivot `ST-UI-001`
  writeFileSync(
    join(docsDir, '01_Ecran_Stock.md'),
    `# Écran Stock Atelier\n\n## Actions de réapprovisionnement [ST-UI-001]\n\nL'opérateur consulte le stock puis soumet un réapprovisionnement unitaire (plafond 50).\n`,
    'utf8',
  );

  // 2. Vrai serveur HTTP autonome de la mini-app externe (ZERO Forecast, ZERO CHUB)
  const stock = { VIS_M6: 10, ECROU_M6: 25 };
  const externalServer = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
    res.setHeader('content-type', 'application/json');

    if (req.method === 'GET' && req.url === '/api/articles') {
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, articles: stock }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/reappro') {
      const sku = String(body.sku ?? 'VIS_M6');
      const qte = Number(body.qte ?? 0);
      if (qte > 50) {
        res.writeHead(200);
        res.end(JSON.stringify({ ok: false, raison: 'plafond_50', maxAutorise: 50 }));
        return;
      }
      stock[sku] = (stock[sku] ?? 0) + qte;
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, sku, nouveauStock: stock[sku] }));
      return;
    }
    res.writeHead(404);
    res.end(JSON.stringify({ ok: false }));
  });
  await new Promise((resolve) => externalServer.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${externalServer.address().port}`;

  // Traducteur amont purement HTTP (2M_EXT_T_host)
  const httpTransport = async (demande) => {
    const method = demande.methode ?? 'GET';
    const resp = await fetch(`${baseUrl}${demande.cibleAmont}`, {
      method,
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      ...(method === 'GET' ? {} : { body: JSON.stringify(demande.requete ?? {}) }),
    });
    const json = await resp.json();
    return { methode: method, cibleAmont: demande.cibleAmont, statutSortie: resp.status, reponse: json };
  };

  const assembly = _2m_assemble({
    providers: [{ id: 'mini-app-stock-http', '2M_EXT_T_host': httpTransport }],
  });
  const engine = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' });

  t.after(async () => {
    await new Promise((resolve) => externalServer.close(resolve)).catch(() => {});
    const c = await pool.connect().catch(() => null);
    if (c) {
      await _2m_uninstall(c, { schema, data: true }).catch(() => {});
      await c.query(`DROP SCHEMA IF EXISTS "${schema}"`).catch(() => {});
      c.release();
    }
    await pool.end().catch(() => {});
    rmSync(workDir, { recursive: true, force: true });
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }

  const ctx = { actorId: 'ia-externe', scopeId: 'stock-atelier' };
  const idProjet = 'stock-atelier';
  await engine.mapping.creerProjet(ctx, { idProjet, nomProjet: 'Mini-App Stock Externe' });

  const defs = [
    ['N3STK11END', 'ecran', ''],
    ['N3STK21ANDBTN_LISTER', 'bouton_action_back', 'BTN_LISTER'],
    ['N3STK31ANDINP_SKU', 'champ_saisie', 'INP_SKU'],
    ['N3STK41ANDINP_QTE', 'champ_saisie', 'INP_QTE'],
    ['N3STK51ANDBTN_REAPPRO', 'bouton_action_back', 'BTN_REAPPRO'],
    ['N3STK61ANDCHK_VERROU', 'case_a_cocher', 'CHK_VERROU'],
  ];
  for (let i = 0; i < defs.length; i += 1) {
    const [id2iam, typeElement, attributAttache] = defs[i];
    const alloc = await engine.mapping.allouerSeq(ctx, idProjet, { id2iam, fichierSource: htmlRel, seqImpose: i + 1 });
    assert.equal(alloc.seqCode, i + 1);
    await engine.mapping.enregistrerElement(ctx, idProjet, { id2iam, typeElement, localisationArchi: 'WEB', attributAttache });
  }

  // Indexation 3D Markdown + Pivot + Plan du Site + Écran annoté
  await engine.mapping.enregistrerPivot(ctx, idProjet, {
    clePivot: 'ST-UI-001', codeElement: 'STK', ongletXlsx: '01_Stock', nature: 'Ecran',
    nomObjet: 'EcranStock', fichierSource: htmlRel, docArchiRef: '01_Ecran_Stock.md',
  });
  await engine.mapping.lierPivotElement(ctx, idProjet, {
    clePivot: 'ST-UI-001', id2iam: 'N3STK51ANDBTN_REAPPRO', ongletXlsx: '01_Stock', fichierSource: htmlRel,
  });
  await engine.cartographie.indexerArchitecture3d(ctx, idProjet, { racineDir: docsDir });
  const corpus3d = await engine.cartographie.exporterCorpus3d(ctx, idProjet);
  assert.ok(corpus3d.corpus.sections.length >= 1);

  await engine.cartographie.enregistrerNoeudSitemap(ctx, idProjet, {
    codeEcran: 'stock', routeEcran: '/', libelle: 'Gestion Stock Atelier', id2iamEcran: 'N3STK11END', estPointEntree: true,
  });
  await engine.protocole.enregistrerCapture(ctx, idProjet, {
    idCapture: 'CAP_LISTER', seqCode: 2, id2iam: 'N3STK21ANDBTN_LISTER', ecran: 'stock',
    methode: 'GET', cibleAmont: '/api/articles', requete: {}, reponse: { ok: true, articles: { VIS_M6: 10, ECROU_M6: 25 } },
    statutSortie: 200, classeInteraction: 'B', estReference: true, isoVerifie: false,
  });
  await engine.protocole.enregistrerCapture(ctx, idProjet, {
    idCapture: 'CAP_REAPPRO', seqCode: 5, id2iam: 'N3STK51ANDBTN_REAPPRO', ecran: 'stock',
    methode: 'POST', cibleAmont: '/api/reappro', requete: { sku: 'VIS_M6', qte: 5 },
    reponse: { ok: true, sku: 'VIS_M6', nouveauStock: 15 }, statutSortie: 200, classeInteraction: 'B', estReference: false, isoVerifie: false,
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'stock', {
    id2iam: 'N3STK21ANDBTN_LISTER', typeControle: 'bouton', libelle: 'Lister articles', incidenceBack: true, idCaptureReference: 'CAP_LISTER',
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'stock', {
    id2iam: 'N3STK51ANDBTN_REAPPRO', typeControle: 'bouton', libelle: 'Réapprovisionner', incidenceBack: true, idCaptureReference: 'CAP_REAPPRO',
  });
  await engine.cartographie.enregistrerElementEcran(ctx, idProjet, 'stock', {
    id2iam: 'N3STK61ANDCHK_VERROU', typeControle: 'checkbox', libelle: 'Verrou inventaire', estActif: false, etatInitial: { coche: false },
  });

  // Vérification ISO HTTP réelle sur `/api/articles`
  const verifIso = await engine.protocole.verifierIso(ctx, idProjet, 'CAP_LISTER');
  assert.equal(verifIso.estIso, true);

  // Aller-retour Shadow Workspace sur le vrai `index.html` (`1..6 → id2iam → 1..6` bit-à-bit exact + Σ(seq) = 21)
  await engine.reconciliation.hydraterEspace(ctx, idProjet, { sourceDir: appDir, shadowDir, files: [htmlRel] });
  const hydrate = readFileSync(join(shadowDir, htmlRel), 'utf8');
  assert.ok(hydrate.includes('data-2iam="N3STK51ANDBTN_REAPPRO"'));
  await engine.reconciliation.repliquerVersCode(ctx, idProjet, { sourceDir: appDir, shadowDir });
  assert.equal(sha256(readFileSync(join(appDir, htmlRel), 'utf8')), shaHtmlAvant);
  assert.equal(_2m_checksumSeq([1, 2, 3, 4, 5, 6]).sommeSeq, 21);

  // Lockfile déterministe
  const lockPath = join(workDir, '2iam-mapping.lock.json');
  await engine.reconciliation.exporterLockfile(ctx, idProjet, { cheminFichier: lockPath });
  assert.ok(existsSync(lockPath));

  // Parcours guidé à la volée avec branche de reprise (tente 80 > plafond 50, bascule sur la branche plafonnée à 50 !)
  const client = _2m_createProtocolClient(engine, { idProjet, ctx, depart: 'stock' });
  const execFlow = await client.executerParcours({
    idParcours: 'reappro_securise',
    etapes: [
      {
        idEtape: 'tenter',
        cible: 5,
        payload: { sku: 'VIS_M6', qte: 80 },
        branches: [{ quand: { champReponse: 'ok', egal: false }, allerA: 'plafonner' }],
      },
      {
        idEtape: 'plafonner',
        cible: 5,
        payload: { sku: 'VIS_M6', qte: '$etapes.tenter.maxAutorise' },
      },
    ],
  });
  assert.equal(execFlow.ok, true);
  assert.equal(stock.VIS_M6, 60); // 10 initial + 50 réapprovisionnés par la branche de reprise !

  // Refus 422 sur case inactive (#6)
  await assert.rejects(() => client.executer(6, {}), (err) => err.status === 422);

  // Audit étage 6 = 0 anomalie
  const audit = await engine.coherence.auditerCoherence(ctx, idProjet);
  assert.equal(audit.ok, true, JSON.stringify(audit.anomalies));
  assert.equal(audit.parfait, true, JSON.stringify(audit.anomalies));
});

// ===================================================================================================================
// MONTAGE #3 — FORECAST JAMBE 2 COMPLET (DEUX VERSANTS BOUT-EN-BOUT : 3D + AMONT CHUB O(1) + COUVERTURE ISO 2-RTT)
// ===================================================================================================================
test('L11 · Montage #3 (Forecast Jambe 2) : Deux Versants complets (3D + Amont CHUB O(1) + Parcours à la volée + Couverture ISO + Projection O(1))', { skip: !PG_URL }, async (t) => {
  const baseEssai = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const schema2iam = uniqueSchema('forecast_v2');
  const pool2iam = createPool(racine.href);

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: baseEssai.url, schema: baseEssai.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const chubClient = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });

  let userId = null;
  const pont = monterMoteur2iamForecast({
    pool: pool2iam,
    schema: schema2iam,
    transportAmont: creerTransportAmontChub({ chubClient, getUserId: () => userId }),
    today: () => '2026-12-30',
  });

  t.after(async () => {
    await pont.desinstaller({ data: true }).catch(() => {});
    await pool2iam.query(`DROP SCHEMA IF EXISTS "${schema2iam}"`).catch(() => {});
    await pool2iam.end().catch(() => {});
    await handler.close?.().catch(() => {});
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve)).catch(() => {});
    await expSocle.close?.().catch(() => {});
    await socle.close?.().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
  });

  const uRes = await chubClient.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'IA Autonome L11', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `rk-l11-${Date.now()}` },
  });
  assert.equal(uRes.status, 201);
  userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

  await pont.installer();
  const ctx = { actorId: 'ia-autonome-l11', userId, scopeId: FORECAST_PROJET_FORGE };

  // Versant 1 : Chargement complet de la Modélisation 3D Forge (94 IDs, 5 écrans, 25 contrôles, 3 Modes, Plan du Site)
  const imp = await importerCatalogueForgeDans2iam({ engine: pont.engine, ctx });
  assert.equal(imp.nbIdsImportes, 94);

  const clientIa = pont.creerClientProtocole({ idProjet: FORECAST_PROJET_FORGE, ctx, depart: 'forge-catalogue' });
  const ecranChub = await clientIa.lireEcran('forge-chub');
  assert.ok(ecranChub.descriptor.controles.length >= 6);
  const navChub = await clientIa.allerVers('forge-chub');
  assert.equal(navChub.ok, true);

  // Versant 2 : Exécution d'un parcours guidé à la volée amont CHUB (audit vue + audit conformité N3/N2)
  const seqVue = imp.parId2iam.get('N3FRG61ANDACT_RAFRAICHIR').seqCode;
  const seqConf = imp.parId2iam.get('N3FRG71ANDACT_VERIFIER_CONFORMITE').seqCode;
  const flowRes = await clientIa.executerParcours({
    idParcours: 'forge-audit-rapide',
    etapes: [
      { idEtape: 'vue', cible: seqVue, payload: {} },
      { idEtape: 'conformite', cible: seqConf, payload: { code: 'forge' } },
    ],
  });
  assert.equal(flowRes.ok, true);
  assert.equal(flowRes.nbEtapesExecutees, 2);

  // Mesure de la couverture ISO (2-RTT étage 5)
  const couv = await clientIa.couvertureIso();
  assert.equal(couv.politiqueIsoStrict, false);
  assert.equal(couv.ecrans.nbEcrans, 5);
  assert.ok(couv.controles.nbAvecContratAmont >= 10);

  // Audit étage 6 = 0 anomalie + Projection O(1) consolidée étage 6 (2-RTT)
  const audit = await pont.engine.coherence.auditerCoherence(ctx, FORECAST_PROJET_FORGE);
  assert.equal(audit.ok, true, JSON.stringify(audit.anomalies));
  assert.equal(audit.parfait, true, JSON.stringify(audit.anomalies));

  const projO1 = await pont.engine.coherence.lireProjectionO1(ctx, FORECAST_PROJET_FORGE);
  assert.equal(projO1.nbActifs, 94);
  assert.equal(projO1.checksumSeq, 4465);
  assert.equal(projO1.nbAnomaliesStructurelles, 0);
  assert.equal(projO1.couvertureIso.nbEcrans, 5);
});
