// LOT 7B — Greffe Anneau 1 pur sur BPM `mon-projet-de-vie` (Jambe 1) & Preuve Bi-CHUB Cross-Leg 100 % ISO :
//   1. Multi-projet SSOT `"2IAM"` : coexistence `forecast-forge` (94 séq., Σ=4 465) + `forecast-bpm` (51 séq., Σ=1 326),
//      lockfile `api/data/2iam/2iam-mapping-bpm.lock.json` et zéro anomalie de cohérence/intégrité ;
//   2. Shadow Workspace bit-à-bit sur copie des 10 fichiers Angular BPM réellement greffés (`51/51` attributs séquence pure,
//      `0` ID long en source, hydratation → réplication 10/10 SHA-256 bit-à-bit, dépôt live intact) ;
//   3. Chaîne live Bi-CHUB réelle (`CHUB #1 Jambe 1` + `CHUB #2 Jambe 2` derrière `dispatcheur-bi-chub.mjs` en `authMode: 'required'` + SSO HMAC) :
//      - `401 AUTH_REQUIRED` sans session ;
//      - SSO unique sans double connexion (inscription CHUB #1 → même cookie accepté sur CHUB #2 → propagé retour vers CHUB #1) ;
//      - Campagne `100 % ISO` sur les 4 classes réelles BPM Jambe 1 (NAV Classe A, Lectures Classe B, Simulation aperçu Classe B, Écriture ACID Classe B `CHUB.OBJECTIFS.CREER`) ;
//      - Activation verrou production `protocole.iso_strict = true` sur `forecast-bpm` :
//          * contrôle Classe B non certifié (`seq 50`) bloqué en `422 FORBIDDEN_BY_RULE` avant d'atteindre Jambe 1 ;
//          * contrôles Classe B certifiés (`seq 23`, `seq 38`, `seq 37`) exécutés en direct cross-leg `:gw → :j2 → :gw → :j1` ;
//          * persistance réelle vérifiée sur Jambe 1 (`CHUB.OBJECTIFS.LISTER` retrouve l'objectif créé via 2IAM) ;
//      - Parcours guidé à la volée multi-écrans BPM (`etapes[]`, sans aucun Mode stocké) ;
//      - Double garde anti-boucle (`x-rjs-2iam-hop: 1` → `422` et `CHUB.2IAM.PROTOCOLE.*` → `422`).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe, verifierMoteur2iam } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { demarrerServeurJambe1 } from '../../scripts/serveur-jambe1.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { chargerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import {
  CHEMIN_LOCKFILE_BPM_DEFAUT,
  FORECAST_PROJET_BPM,
  FORECAST_PROJET_FORGE,
  creerClientChubAmontHttp,
  creerTransportAmontChub,
  importerCatalogueBpmDans2iam,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
  prouverShadowSurCopieBpm,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;

test('LOT 7B-1 · Multi-projet SSOT "2IAM" (Forge + BPM), lockfile BPM (115 séq.) et Shadow Workspace bit-à-bit sur les 27 vues BPM greffées', { skip: !PG_URL }, async (t) => {
  assert.equal(existsSync(CHEMIN_LOCKFILE_BPM_DEFAUT), true, 'Lockfile BPM présent sur disque');
  const lockDisque = JSON.parse(readFileSync(CHEMIN_LOCKFILE_BPM_DEFAUT, 'utf8'));
  assert.equal(lockDisque.idProjet, FORECAST_PROJET_BPM);
  assert.equal(lockDisque.entries.length, 116); // sentinelle 0 + 115 séquences actives
  assert.equal(Number(lockDisque.checksum.nbActifs), 115);
  assert.equal(Number(lockDisque.checksum.sommeSeq), 6670);

  const baseEssai = await ouvrirBaseEssai({ frais: true });
  const schema2iam = schemaMoteur2iamDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const pool = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema2iam}" CASCADE`).catch(() => {});
    await pool.end().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
  });

  const pont = monterMoteur2iamForecast({ pool, schema: schema2iam });
  await pont.installer();
  await installerContratsForecastDans2iam({ engine: pont.engine });

  // Coexistence de deux projets autonomes dans le même schéma SSOT `"2IAM"`
  const impForge = await importerCatalogueForgeDans2iam({ engine: pont.engine });
  const impBpm = await importerCatalogueBpmDans2iam({ engine: pont.engine });

  assert.equal(impForge.nbIdsImportes, 94);
  assert.equal(Number(impForge.checksumSql.sommeSeq), 4465);
  assert.equal(impForge.checksumParitaire, true);

  assert.equal(impBpm.nbIdsImportes, 115);
  assert.equal(impBpm.nbEcrans, 18);
  assert.equal(impBpm.nbPivots, 69);
  assert.equal(Number(impBpm.checksumSql.sommeSeq), 6670);
  assert.equal(impBpm.checksumParitaire, true);

  // Vérification intégrité & cohérence globale sur les 2 projets
  const [auditForge, auditBpm] = await Promise.all([
    pont.engine.coherence.auditerCoherence({ actorId: 'lot7b' }, FORECAST_PROJET_FORGE),
    pont.engine.coherence.auditerCoherence({ actorId: 'lot7b' }, FORECAST_PROJET_BPM),
  ]);
  assert.equal(auditForge.ok, true);
  assert.equal(auditForge.parfait, true);
  assert.equal(auditBpm.ok, true);
  assert.equal(auditBpm.parfait, true);

  const client = await pool.connect();
  try {
    const verif = await verifierMoteur2iam(client, baseEssai.schema);
    assert.equal(verif.projetsActifs, 2);
    assert.equal(verif.sequencesActives, 209);
    assert.equal(verif.anomalies, 0);
  } finally {
    client.release();
  }

  // Preuve Shadow Workspace bit-à-bit sur copie isolée des 27 fichiers BPM greffés (zéro ID long, dépôt live intact)
  const shadow = await prouverShadowSurCopieBpm({ engine: pont.engine });
  assert.equal(shadow.modeLiveSequence, true, 'Les 27 fichiers BPM live sont 100 % en séquence pure (zéro ID long)');
  assert.equal(shadow.nbFichiersTestes, 27);
  assert.equal(shadow.totalAttributsReels, 105);
  assert.equal(shadow.totalAttributsEnSequenceLive, 105);
  assert.equal(shadow.hydratationComplete, true, 'Hydratation Shadow 105/105 complète');
  assert.equal(shadow.allerRetourBitExact, true, 'Réplication Shadow 27/27 bit-à-bit SHA-256 identique');
  assert.equal(shadow.sourcesLiveIntactes, true, 'Aucune altération des 27 fichiers live du dépôt');
});

test('LOT 7B-2 · Bi-CHUB Cross-Leg Live (CHUB #2 2IAM → CHUB #1 BPM), Campagne 4 classes 100 % ISO, verrou iso_strict=true, SSO & anti-boucle', { skip: !PG_URL }, async (t) => {
  const secretAvant = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = randomBytes(32).toString('hex');

  const baseEssai = await ouvrirBaseEssai({ frais: true });
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const schema2iam = schemaMoteur2iamDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const poolSetup = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });
  const pontInit = monterMoteur2iamForecast({ pool: poolSetup, schema: schema2iam });
  await pontInit.installer();
  await installerContratsForecastDans2iam({ engine: pontInit.engine });
  await importerCatalogueForgeDans2iam({ engine: pontInit.engine });
  await importerCatalogueBpmDans2iam({ engine: pontInit.engine });

  // Démarrage simultané des 2 vraies instances CHUB (Jambe 1 demo BPM + Jambe 2 2IAM) avec SSO HMAC strict (`authMode: 'required'`)
  const j1 = await demarrerServeurJambe1({
    pgUrl: baseEssai.url,
    schema: baseEssai.schema,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    modeLivraison: 'demo',
    silencieux: true,
  });
  const j2 = await demarrerServeurJambe2({
    pgUrl: racine.href,
    schema: schemaProgram,
    schemaJambe1: baseEssai.schema,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    ssoActif: true,
    silencieux: true,
  });

  const topoTest = structuredClone(chargerTopologie());
  topoTest.mode = 'bi-jambe';
  topoTest.jambe1.actif = true;
  topoTest.jambe1.port = j1.port;
  topoTest.jambe1.url = j1.url;
  topoTest.jambe2.actif = true;
  topoTest.jambe2.port = j2.port;
  topoTest.jambe2.url = j2.url;
  for (const moteur of Object.values(topoTest.moteursAutonomes ?? {})) moteur.actif = false;

  const gw = await demarrerDispatcheurBiChub({ topologie: topoTest, port: 0, host: '127.0.0.1', silencieux: true });
  // Relier le Moteur 2IAM live sur Jambe 2 au Dispatcheur Bi-CHUB de test
  j2.socle.config.moteur2iam.getGatewayUrl = () => gw.url;

  t.after(async () => {
    await gw.close().catch(() => {});
    await j2.close().catch(() => {});
    await j1.close().catch(() => {});
    await poolSetup.query(`DROP SCHEMA IF EXISTS "${schema2iam}" CASCADE`).catch(() => {});
    await poolSetup.end().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
    if (secretAvant === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = secretAvant;
  });

  // 1. Sonde /healthz Bi-CHUB : 2/2 jambes saines
  const hz = await fetch(`${gw.url}/healthz`).then((r) => r.json());
  assert.equal(hz.status, 'ok');
  assert.equal(hz.healthy, 2);

  // 2. Sécurité RBAC stricte : appel non authentifié sur CHUB.2IAM.PROTOCOLE.EXECUTER refusé en 401
  const unauthRes = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url },
    body: JSON.stringify({ demande: 'CHUB.2IAM.PROTOCOLE.EXECUTER', entree: { idProjet: FORECAST_PROJET_BPM, cible: 23 } }),
  });
  assert.equal(unauthRes.status, 401, 'Appel 2IAM sans cookie HMAC refusé en 401');

  // 3. Inscription SSO sur Jambe 1 (BPM initialisé : stock 15 000 €, objectif 80 000 €, cycle mensuel actif du mois courant)
  const aujourdHuiIso = new Date().toLocaleDateString('sv-SE'); // jour local, comme le socle
  const debutMoisCourant = `${aujourdHuiIso.slice(0, 7)}-01`;
  const email = `lot7b-bpm-${Date.now()}@rjs-forecast.local`;
  const regRes = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: {
        label: 'Camille Lot 7B',
        userType: 'individuel',
        openingStock: 15000,
        objective: 80000,
        anchorDay: 1,
        cycleStartDate: debutMoisCourant,
        email,
        password: 'Password-Lot7B-2IAM-2026!',
        requestKey: `reg-l7b-${Date.now()}`,
      },
    }),
  });
  assert.ok(regRes.status === 200 || regRes.status === 201, `Inscription BPM sur CHUB #1 (reçu ${regRes.status})`);
  assert.equal(regRes.headers.get('x-rjs-jambe'), 'jambe1');
  const setCookie = regRes.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('rjs_session='), 'Cookie HMAC émis par CHUB #1');
  const cookie = setCookie.split(';')[0];
  const regJson = await regRes.json();
  const userId = regJson?.donnees?.userId ?? regJson?.userId;
  assert.ok(userId);

  const clientGw = creerClientChubAmontHttp({ gatewayUrl: gw.url });
  const appelerGw = (demande, entree = {}, extraHeaders = {}) =>
    clientGw.demande(demande, { entree, cookie, headers: extraHeaders });

  // Vérification de la lecture 2IAM multi-projet sur CHUB #2 avec le MÊME cookie SSO
  const projBpm = await appelerGw('CHUB.2IAM.PROJECTION.LIRE', { idProjet: FORECAST_PROJET_BPM });
  assert.equal(projBpm.status, 200);
  assert.equal(projBpm.body.nbActifs, 115);
  assert.equal(projBpm.body.checksumSeq, 6670);

  const sitemapBpm = await appelerGw('CHUB.2IAM.SITEMAP.LIRE', {
    idProjet: FORECAST_PROJET_BPM,
    depart: 'mpv-quotidien',
    arrivee: 'mpv-objectifs-dates',
  });
  assert.equal(sitemapBpm.status, 200);
  assert.equal(sitemapBpm.body.sitemap.noeuds.length, 18);
  assert.equal(sitemapBpm.body.plusCourtChemin.trouve, true);

  // Vérification de la découverte autonome des contrats CHUB par une IA (MANUEL.LIRE + IDS.POOL.LIRE + ECRANS.LIRE contratAmont)
  const manuelBpm = await appelerGw('CHUB.2IAM.MANUEL.LIRE', { appCode: 'mon-projet-de-vie' });
  assert.equal(manuelBpm.status, 200);
  assert.equal(manuelBpm.body.validation?.ok, true);
  assert.equal(manuelBpm.body.manuel?.ecrans?.length, 18);
  assert.equal(manuelBpm.body.manuel?.parcours?.length, 8);

  const poolBpm = await appelerGw('CHUB.2IAM.IDS.POOL.LIRE', { cle: 'mon-projet-de-vie' });
  assert.equal(poolBpm.status, 200);
  assert.equal(poolBpm.body.totalIds, 115);

  const ecransObj = await appelerGw('CHUB.2IAM.ECRANS.LIRE', {
    idProjet: FORECAST_PROJET_BPM,
    codeEcran: 'mpv-objectifs-dates',
  });
  assert.equal(ecransObj.status, 200);
  const ctrl37 = ecransObj.body.descriptor?.controles?.find((c) => Number(c.seqCode) === 37);
  assert.ok(ctrl37, 'Contrôle seq 37 présent dans CHUB.2IAM.ECRANS.LIRE');
  assert.equal(ctrl37.clePivot, 'PF-J1A-0112');
  assert.equal(ctrl37.contratAmont?.cibleAmont, 'CHUB.OBJECTIFS.CREER');
  assert.equal(ctrl37.contratAmont?.requeteModele?.targetToday, 25000);
  assert.ok(ctrl37.contratAmont?.schemaEntree?.required?.includes('targetToday'));

  // 4. Campagne 4 classes 100 % ISO sur la VRAIE Jambe 1 BPM via Bi-CHUB (avec le cookie SSO réel)
  const transportIso = creerTransportAmontChub({
    chubClient: clientGw,
    headers: { cookie },
  });
  const ctxIso = { actorId: 'campagne-iso-lot7b', scopeId: FORECAST_PROJET_BPM, cookie };

  // Helper qui capture ce qu'envoie l'IHM Angular BPM directement au Dispatcheur Bi-CHUB
  const capturerIhmChub = async ({ cibleAmont, entree = {} }) => {
    const res = await appelerGw(cibleAmont, entree);
    return {
      methode: 'POST',
      cibleAmont,
      entetes: {},
      requete: entree,
      reponse: res.body ?? {},
      statutSortie: res.status,
      classeInteraction: 'B',
    };
  };

  const aujourdHui = new Date().toLocaleDateString('sv-SE'); // jour local, comme le socle
  const payloadSimuOp = {
    direction: 'charge',
    label: 'Achat vélo cargo simulé 2IAM',
    amount: 450,
    date: aujourdHui,
    cadence: 'once',
    costCenterRef: 'std:divers',
  };
  const rkGoalIsoIhm = `rk-l7b-iso-goal-ihm-${Date.now()}`;
  const rkGoalIso2iam = `rk-l7b-iso-goal-2iam-${Date.now()}`;
  const payloadGoalBase = {
    label: 'Apport résidence principale ISO',
    type: 'achat',
    date: '2030-06-01',
    targetToday: 25000,
  };
  const payloadGoalIsoIhm = { ...payloadGoalBase, requestKey: rkGoalIsoIhm };
  const payloadGoalIso2iam = { ...payloadGoalBase, requestKey: rkGoalIso2iam };

  const campagne = await pontInit.engine.protocole.executerCampagneIso(ctxIso, FORECAST_PROJET_BPM, {
    transportAmont: transportIso,
    cas: [
      // Classe 1 — Navigation pure Classe A (`seq 26` → `mpv-objectif`)
      {
        nomCas: 'C1-NAV-mpv-objectif',
        idCapture: 'CAP_BPM_NAV_MPV_REGLER_OBJECTIF',
        seqCode: 26,
        ecran: 'mpv-previsions',
        classeInteraction: 'A',
        echangeIhm: {
          methode: 'NAV',
          cibleAmont: '/mon-projet-de-vie/objectif',
          requete: {},
          reponse: { ecranArrivee: 'mpv-objectif' },
          statutSortie: 200,
          classeInteraction: 'A',
        },
        transportAmont: null,
      },
      // Classe 2a — Lecture Classe B Jambe 1 : Météo BPM (`seq 23`)
      {
        nomCas: 'C2a-READ-meteo-bpm',
        idCapture: 'CAP_BPM_ZONE_MPV_METEO',
        seqCode: 23,
        ecran: 'mpv-previsions',
        classeInteraction: 'B',
        simulateurIhm: () => capturerIhmChub({ cibleAmont: 'CHUB.PILOTAGE.METEO.LIRE' }),
      },
      // Classe 2b — Lecture Classe B Jambe 1 : Liste Objectifs datés (`seq 38`)
      {
        nomCas: 'C2b-READ-objectifs-bpm',
        idCapture: 'CAP_BPM_ACT_MPV_OBJECTIFS_ACTUALISER',
        seqCode: 38,
        ecran: 'mpv-objectifs-dates',
        classeInteraction: 'B',
        simulateurIhm: () => capturerIhmChub({ cibleAmont: 'CHUB.OBJECTIFS.LISTER' }),
      },
      // Classe 2c — Lecture Classe B Jambe 1 : Stock patrimonial (`seq 35`)
      {
        nomCas: 'C2c-READ-patrimoine-bpm',
        idCapture: 'CAP_BPM_ZONE_MPV_STOCK_PATRIMOINE',
        seqCode: 35,
        ecran: 'mpv-patrimoine',
        classeInteraction: 'B',
        simulateurIhm: () => capturerIhmChub({ cibleAmont: 'CHUB.PATRIMOINE.DETAIL.LIRE' }),
      },
      // Classe 3 — Simulation sans écriture Classe B Jambe 1 : Aperçu opération (`seq 49`)
      {
        nomCas: 'C3-SIMU-apercu-operation-bpm',
        idCapture: 'CAP_BPM_BACK_MPV_SIMULER_OPERATION',
        seqCode: 49,
        ecran: 'mpv-budget',
        classeInteraction: 'B',
        simulateurIhm: () => capturerIhmChub({ cibleAmont: 'CHUB.MOUVEMENTS.APERCU.SIMULER', entree: payloadSimuOp }),
      },
      // Classe 4 — Écriture ACID réelle Classe B Jambe 1 : Création Objectif daté (`seq 37`, 201 Created IHM ≡ 201 Created 2IAM)
      {
        nomCas: 'C4-WRITE-creer-objectif-bpm',
        idCapture: 'CAP_BPM_ACT_MPV_OBJECTIF_PRIMAIRE',
        seqCode: 37,
        ecran: 'mpv-objectifs-dates',
        classeInteraction: 'B',
        simulateurIhm: () => capturerIhmChub({ cibleAmont: 'CHUB.OBJECTIFS.CREER', entree: payloadGoalIsoIhm }),
        demande2iam: {
          seqCode: 37,
          id2iam: 'N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE',
          ecran: 'mpv-objectifs-dates',
          methode: 'POST',
          cibleAmont: 'CHUB.OBJECTIFS.CREER',
          entetes: {},
          requete: payloadGoalIso2iam,
        },
        champsVolatils: ['horodate', 'timestamp', 'traceId', 'requestId', 'dureeMs', 'durationMs', 'date', 'etag', 'id', 'requestKey', 'createdAt', 'updatedAt', 'at'],
      },
    ],
  });

  assert.equal(campagne.nbCas, 6);
  assert.equal(campagne.nbEcarts, 0, `Écarts ISO inattendus : ${JSON.stringify(campagne.resultats.filter((r) => !r.estIso))}`);
  assert.equal(campagne.conforme100Iso, true, 'Campagne 4 classes BPM Jambe 1 100 % ISO');
  for (const r of campagne.resultats) {
    assert.ok(
      r.rejeu2iam.statutSortie === 200 || r.rejeu2iam.statutSortie === 201,
      `Cas ${r.nomCas} doit répondre 200/201 (reçu ${r.rejeu2iam.statutSortie} : ${JSON.stringify(r.rejeu2iam.reponse)})`,
    );
  }

  // Vérification de la lecture 2-RTT `2M_EXT_5_couverture_iso` via CHUB #2
  const couvAvant = await appelerGw('CHUB.2IAM.COUVERTURE_ISO.LIRE', { idProjet: FORECAST_PROJET_BPM });
  assert.equal(couvAvant.status, 200);
  assert.equal(couvAvant.body.ecrans.nbEcrans, 18);
  assert.equal(couvAvant.body.controles.nbProuvesIso, 6);
  assert.equal(couvAvant.body.politiqueIsoStrict, false);

  // 5. Activation du verrou production `protocole.iso_strict = true` sur `forecast-bpm` !
  await pontInit.engine.calculations.changeSetting(ctxIso, 'protocole.iso_strict', {
    value: true,
    scopeId: FORECAST_PROJET_BPM,
  });

  const couvStrict = await appelerGw('CHUB.2IAM.COUVERTURE_ISO.LIRE', { idProjet: FORECAST_PROJET_BPM });
  assert.equal(couvStrict.status, 200);
  assert.equal(couvStrict.body.politiqueIsoStrict, true);

  // 5a. Contrôle Classe B NON certifié (`seq 50` = CHUB.PLAFONDS.APERCU.SIMULER) → BLOQUÉ en 422 avant Jambe 1 !
  const blocageStrict = await appelerGw('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-l7b-strict-block-${Date.now()}`,
    idProjet: FORECAST_PROJET_BPM,
    cible: 50,
    depart: 'mpv-budget',
    autoNaviguer: true,
  });
  assert.equal(blocageStrict.status, 422, `Contrôle non prouvé ISO doit être bloqué en 422 sous iso_strict=true (reçu ${blocageStrict.status})`);

  // 5b. Contrôle Classe B CERTIFIÉ (`seq 23` = CHUB.PILOTAGE.METEO.LIRE) → EXÉCUTÉ en direct cross-leg `:gw → :j2 → :gw → :j1` !
  const execMeteo = await appelerGw('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-l7b-meteo-${Date.now()}`,
    idProjet: FORECAST_PROJET_BPM,
    cible: 23,
    depart: 'mpv-quotidien',
    autoNaviguer: true,
  });
  assert.equal(execMeteo.status, 200, `Exécution cross-leg Météo BPM via 2IAM (reçu ${execMeteo.status}: ${JSON.stringify(execMeteo.body)})`);
  assert.equal(execMeteo.body.modeExecution, 'unitaire');
  assert.equal(execMeteo.body.resultat.statutSortie, 200);
  assert.equal(execMeteo.body.resultat.id2iam, 'N3BPM222ANDZONE_MPV_METEO');
  assert.equal(execMeteo.body._2iamResult.triggerSeq, 23);
  assert.ok(Array.isArray(execMeteo.body.resultat.navigationPrealable));
  assert.ok(execMeteo.body.resultat.ecransVisites.includes('mpv-previsions'), 'Écran cible mpv-previsions enregistré dans ecransVisites');
  assert.ok(execMeteo.body.resultat.reponse && typeof execMeteo.body.resultat.reponse === 'object');

  // 5c. Écriture ACID certifiée (`seq 37` = CHUB.OBJECTIFS.CREER) exécutée en direct cross-leg `:gw → :j2 → :gw → :j1`
  const rkGoalLive = `rk-l7b-live-goal-${Date.now()}`;
  const execCreerObj = await appelerGw('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-l7b-exec-goal-${Date.now()}`,
    idProjet: FORECAST_PROJET_BPM,
    cible: 37,
    depart: 'mpv-quotidien',
    autoNaviguer: true,
    payload: {
      label: 'Études supérieures pilotées par 2IAM',
      type: 'etudes',
      date: '2032-09-01',
      targetToday: 18000,
      requestKey: rkGoalLive,
    },
  });
  assert.equal(execCreerObj.status, 200, `Création objectif BPM via 2IAM cross-leg (reçu ${execCreerObj.status}: ${JSON.stringify(execCreerObj.body)})`);
  assert.ok(execCreerObj.body.resultat.statutSortie === 200 || execCreerObj.body.resultat.statutSortie === 201);
  assert.equal(execCreerObj.body._2iamResult.triggerSeq, 37);

  // Vérification de la persistance réelle sur Jambe 1 via CHUB.OBJECTIFS.LISTER direct (retrouve les 2 objectifs !)
  const listeDirectJ1 = await appelerGw('CHUB.OBJECTIFS.LISTER');
  assert.equal(listeDirectJ1.status, 200);
  const goalsJ1 = Array.isArray(listeDirectJ1.body) ? listeDirectJ1.body : (listeDirectJ1.body?.goals ?? []);
  assert.ok(goalsJ1.some((g) => g.label === 'Apport résidence principale ISO'), 'Objectif ISO persisté sur Jambe 1');
  assert.ok(goalsJ1.some((g) => g.label === 'Études supérieures pilotées par 2IAM'), 'Objectif créé via 2IAM persisté en ACID sur Jambe 1');

  // 6. Parcours guidé à la volée multi-écrans BPM (Classe A + Classe B certifiés, sans Mode stocké) sous `iso_strict = true`
  const execParcours = await appelerGw('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-l7b-flow-${Date.now()}`,
    idProjet: FORECAST_PROJET_BPM,
    depart: 'mpv-previsions',
    etapes: [
      { idEtape: 'e1-meteo', cible: 23 },
      { idEtape: 'e2-nav-obj', cible: 26 },
      { idEtape: 'e3-lister-obj', cible: 38 },
      { idEtape: 'e4-simu-op', cible: 49, payload: payloadSimuOp },
    ],
  });
  assert.equal(execParcours.status, 200, `Parcours guidé BPM sous iso_strict=true (reçu ${execParcours.status}: ${JSON.stringify(execParcours.body)})`);
  assert.equal(execParcours.body.modeExecution, 'parcours');
  assert.equal(execParcours.body.resultat.ok, true, `Détail échec parcours : ${JSON.stringify(execParcours.body.resultat)}`);
  assert.equal(execParcours.body.resultat.nbEtapesExecutees, 4);

  // 7. Double garde anti-boucle en Bi-CHUB cross-leg (`x-rjs-2iam-hop: 1` → 422)
  const antiHop = await appelerGw(
    'CHUB.2IAM.PROTOCOLE.EXECUTER',
    { requestKey: `rk-l7b-hop-${Date.now()}`, idProjet: FORECAST_PROJET_BPM, cible: 23 },
    { 'x-rjs-2iam-hop': '1' },
  );
  assert.equal(antiHop.status, 422, 'En-tête x-rjs-2iam-hop >= 1 bloqué en 422');

  // 8. Audit final de cohérence 2IAM sur les deux projets (`forecast-forge` & `forecast-bpm`) : 0 anomalie
  const cohBpm = await appelerGw('CHUB.2IAM.COHERENCE.AUDITER', { idProjet: FORECAST_PROJET_BPM });
  assert.equal(cohBpm.status, 200);
  assert.equal(cohBpm.body.ok, true);
  assert.equal(cohBpm.body.parfait, true);
  assert.equal(cohBpm.body.integrite.totalAnomalies, 0);
});
