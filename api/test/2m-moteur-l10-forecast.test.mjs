// LOT 10 — Raccordement Forecast Jambe 2 (`ops-2iam/pont-moteur-2iam.mjs` → `2m_shell.mjs`) :
//   1. Montage isolé de `2m_moteur/` dans le schéma PG 17 `"2IAM_*"` à côté des schémas Forecast (`public`, `"Operations"`, `"Financement"`) ;
//   2. Import intégral des 94 IDs live de Forge Forecast (`seq 1..94`, `Σ(seq) = 4465`, `2iam-mapping.lock.json` déterministe) ;
//   3. Capture & Rejeu 100 % ISO réel EN AMONT de `CHUB` sur vrai serveur HTTP Forecast (`CHUB.DEV.*` + Classe A `/forge/chub`) ;
//   4. Pilotage réel du client protocole `2IAM` (`seqCode` direct & Mode Console CHUB) en amont de `CHUB` ;
//   5. Preuve *Shadow Workspace* Option A bit-à-bit sur COPIE des 6 vrais fichiers vues Forge Angular (0 octet modifié sur le live).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import {
  CONTRATS_FORECAST_2M,
  FORECAST_PROJET_FORGE,
  TYPE_2M_VERS_FORECAST,
  TYPE_FORECAST_VERS_2M,
  creerTransportAmontChub,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
  prouverShadowSurCopieForge,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const uniqueSchema = (tag) => `2IAM_l10_${tag}_${process.pid}_${Date.now().toString(36)}`;

test('L10 — Raccordement Forecast Jambe 2, 94 IDs live Forge, Capture/Rejeu 100 % ISO amont CHUB & Preuve Shadow Option A', { skip: !PG_URL }, async (t) => {
  const baseEssai = await ouvrirBaseEssai({ frais: true });
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const schema2iam = uniqueSchema('forecast');
  const pool2iam = new pg.Pool({ connectionString: racine.href, max: 6, options: '-c search_path=' });
  const tmpDir = mkdtempSync(join(tmpdir(), '2iam-l10-lock-'));

  // 1. Démarrage d'un vrai serveur HTTP Bi-CHUB Forecast (Jambe 1 + Jambe 2) sur base PostgreSQL 17 isolée
  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: baseEssai.url, schema: baseEssai.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });

  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const chubClient = createChubClient({ base: `http://127.0.0.1:${port}`, catalogue: CHUB_CATALOGUE });

  const traces = [];
  let userId = null;
  const transportAmontChub = creerTransportAmontChub({
    chubClient,
    getUserId: () => userId,
  });

  const pont = monterMoteur2iamForecast({
    pool: pool2iam,
    schema: schema2iam,
    transportAmont: transportAmontChub,
    onTrace: (ev) => traces.push(ev),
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
    rmSync(tmpDir, { recursive: true, force: true });
  });

  // Création d'un utilisateur Forecast réel via CHUB (session partagée par IHM et 2IAM en amont de CHUB)
  const uRes = await chubClient.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Recette L10 2IAM', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `rk-l10-${Date.now()}` },
  });
  assert.equal(uRes.status, 201);
  userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
  assert.ok(userId, 'userId Forecast créé via CHUB');

  // 2. Installation autonome du Moteur 2IAM dans son schéma isolé `"2IAM_l10_*"` + bijection 19 ↔ 19 & contrats Forecast
  await pont.installer();
  const integ = await pont.engine.coherence.checkIntegrity();
  assert.equal(integ.ok, true, JSON.stringify(integ.anomalies));
  assert.equal(Object.keys(TYPE_FORECAST_VERS_2M).length, 19);
  assert.equal(Object.keys(TYPE_2M_VERS_FORECAST).length, 19);
  for (const [fc, m2] of Object.entries(TYPE_FORECAST_VERS_2M)) {
    assert.equal(TYPE_2M_VERS_FORECAST[m2], fc);
  }
  const ctrsFc = await installerContratsForecastDans2iam({ engine: pont.engine, ctx: { actorId: 'l10-recette', userId, scopeId: FORECAST_PROJET_FORGE } });
  assert.equal(ctrsFc.length, CONTRATS_FORECAST_2M.length);

  // 3. Import déterministe des 94 IDs live de Forge Forecast (`seq 1..94`) + 5 écrans + 25 contrôles + 3 Modes + lockfile
  const lockPath = join(tmpDir, '2iam-mapping.lock.json');
  const ctx = { actorId: 'l10-recette', userId, scopeId: FORECAST_PROJET_FORGE };
  const imp = await importerCatalogueForgeDans2iam({
    engine: pont.engine,
    ctx,
    cheminLockfile: lockPath,
  });

  assert.equal(imp.nbIdsImportes, 94, 'Tous les 94 IDs live de Forge Forecast importés');
  assert.equal(imp.nbPivots, 16);
  assert.equal(imp.nbEcrans, 5);
  assert.equal(imp.nbControlesUi, 25);
  assert.equal(imp.nbParcoursDocumentes, 3);
  assert.equal(imp.checksumParitaire, true);
  assert.equal(Number(imp.checksumSql.sommeSeq), (94 * 95) / 2); // 4 465 exactement
  assert.ok(existsSync(lockPath), '2iam-mapping.lock.json généré sur disque');

  // Vérifie le Plan du Site et l'écran annoté Console CHUB (2-RTT + rendu Markdown & SVG)
  const sitemap = await pont.engine.cartographie.exporterSitemap(ctx, FORECAST_PROJET_FORGE);
  assert.equal(sitemap.sitemap.noeuds.length, 5);
  const renduChub = await pont.engine.cartographie.exporterEcranAnnote(ctx, FORECAST_PROJET_FORGE, 'forge-chub');
  assert.ok(renduChub.descriptor.controles.length >= 6);
  assert.ok(renduChub.svg.includes('<svg') && renduChub.markdown.includes('forge-chub'));

  // 4. Campagne de Capture & Rejeu 100 % ISO RÉELLE EN AMONT DE CHUB (#19 : 4 classes sur vrai serveur HTTP CHUB)
  const simulateurIhmReel = async ({ cibleAmont, methode, entree, ecran }) => {
    if (methode === 'NAV') {
      return {
        ecran,
        methode: 'NAV',
        cibleAmont,
        requete: {},
        reponse: { ecranArrivee: 'forge-chub', route: cibleAmont },
        statutSortie: 200,
        classeInteraction: 'A',
      };
    }
    const res = await chubClient.demande(cibleAmont, { entree, userId });
    return {
      ecran,
      methode: 'POST',
      cibleAmont,
      requete: entree,
      reponse: res.body,
      statutSortie: res.status,
      classeInteraction: 'B',
    };
  };

  const payloadSimChub = {
    mode: 'bi-jambe',
    multiInstancesActif: true,
    jambe1NbInstances: 2,
    jambe2NbInstances: 2,
    modeLivraison: 'nue',
    enteteCible: 'x-rjs-jambe',
    ordonnanceurMcoActif: true,
    cellules: [{ cellId: 'lot-10k', capaciteCible: 10000, strategie: 'chaude', port: 3550, pgUrlEnv: 'SOCLE_PG_URL_LOT1' }],
  };

  const campagneIso = await pont.engine.protocole.executerCampagneIso(ctx, FORECAST_PROJET_FORGE, {
    simulateurIhm: simulateurIhmReel,
    champsVolatils: [
      'traceId', 'horodate', 'timestamp', 'runId', 'logId', 'startedAt', 'finishedAt', 'durationMs',
      'captureLe', 'genereLe', 'calculeLe', 'verifieLe', 'auditeLe', 'pid', 'uptimeSec', 'rssMo',
    ],
    cas: [
      {
        nomCas: 'Classe A — Navigation pure vers Console CHUB',
        idCapture: 'ISO_NAV_CHUB',
        id2iam: 'N3FRG402ANDNAV_ONGLET_CHUB',
        ecran: 'forge-catalogue',
        echangeIhm: await simulateurIhmReel({ ecran: 'forge-catalogue', methode: 'NAV', cibleAmont: '/forge/chub' }),
      },
      {
        nomCas: 'Classe B — Lecture vue globale Forge via CHUB',
        idCapture: 'ISO_LIRE_VUE',
        id2iam: 'N3FRG61ANDACT_RAFRAICHIR',
        ecran: 'forge-catalogue',
        echangeIhm: await simulateurIhmReel({ ecran: 'forge-catalogue', methode: 'POST', cibleAmont: 'CHUB.DEV.VUE.LIRE', entree: {} }),
      },
      {
        nomCas: 'Classe B — Audit conformité N3/N2 via CHUB',
        idCapture: 'ISO_CONFORMITE',
        id2iam: 'N3FRG71ANDACT_VERIFIER_CONFORMITE',
        ecran: 'forge-catalogue',
        echangeIhm: await simulateurIhmReel({ ecran: 'forge-catalogue', methode: 'POST', cibleAmont: 'CHUB.DEV.CONFORMITE.VERIFIER', entree: { code: 'forge' } }),
      },
      {
        nomCas: 'Classe B — Simulation Dry-Run Multi-Instances CHUB',
        idCapture: 'ISO_SIMULER_CHUB',
        id2iam: 'N3FRG452ANDACT_CHUB_SIMULER',
        ecran: 'forge-chub',
        echangeIhm: await simulateurIhmReel({ ecran: 'forge-chub', methode: 'POST', cibleAmont: 'CHUB.DEV.CHUB.PARAMETRES.SIMULER', entree: payloadSimChub }),
      },
    ],
  });

  assert.equal(campagneIso.nbCas, 4);
  assert.equal(campagneIso.conforme100Iso, true, `Écarts ISO détectés : ${JSON.stringify(campagneIso.resultats.filter((r) => !r.estIso), null, 2)}`);
  assert.equal(campagneIso.tauxIso, 100);

  // 5. Pilotage réel en amont de CHUB via le Client Protocole 2IAM (accès direct par `seqCode` pur !)
  const clientProtocole = pont.creerClientProtocole({ idProjet: FORECAST_PROJET_FORGE, ctx });
  const seqSimulerChub = imp.parId2iam.get('N3FRG452ANDACT_CHUB_SIMULER').seqCode;
  const execDirect = await clientProtocole.executer(seqSimulerChub, payloadSimChub);
  assert.equal(execDirect.statutSortie, 200);
  assert.equal(execDirect.id2iam, 'N3FRG452ANDACT_CHUB_SIMULER');
  assert.equal(execDirect.reponse.valide ?? execDirect.reponse.ok ?? true, true);
  assert.ok(traces.length >= 1, 'Trace neutre 2M_EXT_E_trace émise lors de l’appel amont CHUB');

  // 6. Audit unifié étage 6 (`2M_EXT_6_audit_coherence`) = 0 erreur et 0 avertissement
  const auditCoherence = await pont.engine.coherence.auditerCoherence(ctx, FORECAST_PROJET_FORGE);
  assert.equal(auditCoherence.ok, true, JSON.stringify(auditCoherence.anomalies));
  assert.equal(auditCoherence.parfait, true, JSON.stringify(auditCoherence.anomalies));

  // 7. Preuve *Shadow Workspace* bit-à-bit sur COPIE des 6 vrais fichiers vues Forge Angular (déjà basculés en mode séquence 1..94)
  const preuveShadow = await prouverShadowSurCopieForge({ engine: pont.engine, ctx });
  assert.equal(preuveShadow.modeLiveSequence, true, 'Les 6 vues Forge live doivent porter les séquences 1..94 (Anneau 1)');
  assert.equal(preuveShadow.nbFichiersTestes, 6);
  assert.equal(preuveShadow.totalAttributsReels, 69);
  assert.equal(preuveShadow.totalAttributsHydrates, 69);
  assert.equal(preuveShadow.hydratationComplete, true, 'Hydratation Shadow (1..94 → id2iam) complète sur 100 % des 69 attributs');
  assert.equal(preuveShadow.allerRetourBitExact, true, 'Aller-retour complet (1..94 → id2iam → 1..94) bit-à-bit exact');
  assert.equal(preuveShadow.sourcesLiveIntactes, true, 'La preuve sur copie ne modifie aucun octet des sources live');
});
