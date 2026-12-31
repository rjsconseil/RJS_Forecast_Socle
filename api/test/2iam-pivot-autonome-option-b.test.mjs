// OPTION B — Preuve complète du Pivot Moteur Autonome (`rjs-moteur-autonome-v1`) et de l'Agnostisme de Jambe du Moteur 2IAM :
//   1. Réutilisabilité du Pivot sur un AUTRE moteur indépendant (`demo-pivot` branché en ~20 lignes sans rien modifier au Pivot ni au Dispatcheur) ;
//   2. Agnostisme total Jambe 2 ÉTEINTE (`jambe2.actif = false`) : Service 2IAM autonome + CHUB #1 seul → pilotage BPM (SITEMAP, ECRANS+contratAmont, MANUEL, Météo #23, Création objectif ACID #37) ;
//   3. Agnostisme total Jambe 1 ÉTEINTE (`jambe1.actif = false`) : Service 2IAM autonome + CHUB #2 seul → pilotage Forge (PROJECTION 94, ECRANS, Exécution #7) ;
//   4. Mode complet 3 upstreams (`J1 + J2 + Moteur Autonome 2IAM`) : `/healthz` 3/3 healthy, `x-rjs-moteur: 2iam`, `401` sans session, anti-boucle `422` et `_2iamResult.triggerUiId` exact.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import {
  FORECAST_PROJET_BPM,
  FORECAST_PROJET_FORGE,
  creerClientChubAmontHttp,
  importerCatalogueBpmDans2iam,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { demarrerServiceMoteurAutonome } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';
import { SCHEMA_PIVOT_MOTEUR } from '../../shared/moteurs-autonomes/contrat-pivot.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { demarrerServeur2iam } from '../../scripts/serveur-2iam.mjs';
import { demarrerServeurJambe1 } from '../../scripts/serveur-jambe1.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;

test('OPTION B-1 · Pivot HTTP générique réutilisable pour un AUTRE moteur (branchement en 20 lignes + routage dynamique Dispatcheur)', async (t) => {
  const secretTest = randomBytes(32).toString('hex');
  const sessions = createSessions({ secret: secretTest });
  const token = sessions.issue('usr_pivot_demo');
  const cookie = `rjs_session=${token}`;

  // Second moteur autonome factice prouvant que le Pivot et le Dispatcheur sont 100 % génériques (0 code spécifique 2IAM)
  const descripteurDemo = {
    id: 'demo-pivot',
    moteurId: 'moteur-demo-pivot',
    nom: 'Moteur Autonome de Démonstration Pivot',
    version: '1.0.0',
    schemaDefaut: null,
    portDefaut: 3499,
    domaine: 'demo-pivot',
    demandes: {
      'CHUB.DEMO_PIVOT.PING': { effet: 'lecture', publique: true },
      'CHUB.DEMO_PIVOT.DOUBLER': { effet: 'lecture' },
    },
    async monter() {
      return {
        version: '1.0.0',
        schema: null,
        async verifierSante() { return { ok: true, anomalies: 0 }; },
        async executerDemande(demande, entree, ctx) {
          if (demande === 'CHUB.DEMO_PIVOT.PING') return { donnees: { pong: true, moteur: 'demo-pivot' } };
          if (demande === 'CHUB.DEMO_PIVOT.DOUBLER') {
            return { donnees: { valeur: Number(entree.n ?? 0) * 2, userId: ctx.userId } };
          }
          throw new Error('Inconnue');
        },
        async fermer() {},
      };
    },
  };

  const srvDemo = await demarrerServiceMoteurAutonome({
    descripteur: descripteurDemo,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    secret: secretTest,
    silencieux: true,
  });

  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'jambe1-seule',
    jambe1: { actif: true, port: 3491, url: 'http://127.0.0.1:3491' },
    jambe2: { actif: false, port: 3492, url: 'http://127.0.0.1:3492' },
    moteursAutonomes: {
      '2iam': { actif: false },
      'demo-pivot': {
        actif: true,
        nom: descripteurDemo.nom,
        port: srvDemo.port,
        url: srvDemo.url,
        moteurId: descripteurDemo.moteurId,
        demandes: Object.keys(descripteurDemo.demandes),
        prefixesRoutes: ['/api/moteurs/demo-pivot'],
      },
    },
  });
  assert.equal(ok, true, `Validation topologie moteur générique : ${erreurs.join(', ')}`);

  const gw = await demarrerDispatcheurBiChub({ topologie, port: 0, host: '127.0.0.1', silencieux: true });
  t.after(async () => {
    await gw.close().catch(() => {});
    await srvDemo.close().catch(() => {});
  });

  // 1. Demande publique sur le 2ᵉ moteur → 200 OK avec en-têtes Pivot
  const ping = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url },
    body: JSON.stringify({ demande: 'CHUB.DEMO_PIVOT.PING', entree: {} }),
  });
  assert.equal(ping.status, 200);
  assert.equal(ping.headers.get('x-rjs-moteur'), 'demo-pivot');
  assert.equal(ping.headers.get('x-rjs-moteur-pivot'), SCHEMA_PIVOT_MOTEUR);
  const pingBody = await ping.json();
  assert.equal(pingBody.donnees.pong, true);

  // 2. Demande privée sans cookie → 401 AUTH_REQUIRED
  const unauth = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url },
    body: JSON.stringify({ demande: 'CHUB.DEMO_PIVOT.DOUBLER', entree: { n: 21 } }),
  });
  assert.equal(unauth.status, 401);

  // 3. Demande privée avec cookie HMAC partagé → 200 OK sans aucune jambe allumée !
  const doubled = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({ demande: 'CHUB.DEMO_PIVOT.DOUBLER', entree: { n: 21 } }),
  });
  assert.equal(doubled.status, 200);
  const doubledBody = await doubled.json();
  assert.equal(doubledBody.donnees.valeur, 42);
  assert.equal(doubledBody.donnees.userId, 'usr_pivot_demo');
});

test('OPTION B-2 · Moteur 2IAM 100 % agnostique des jambes : J1 seule sans J2 (BPM), J2 seule sans J1 (Forge) & Bi-Jambe 3/3', { skip: !PG_URL }, async (t) => {
  const secretAvant = process.env.SOCLE_AUTH_SECRET;
  const secretTest = randomBytes(32).toString('hex');
  process.env.SOCLE_AUTH_SECRET = secretTest;

  const baseEssai = await ouvrirBaseEssai({ frais: true });
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const schema2iam = schemaMoteur2iamDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const pool2iam = new pg.Pool({ connectionString: racine.href, max: 6, options: '-c search_path=' });
  const pontInit = monterMoteur2iamForecast({ pool: pool2iam, schema: schema2iam });
  await pontInit.installer();
  await installerContratsForecastDans2iam({ engine: pontInit.engine });
  await importerCatalogueForgeDans2iam({ engine: pontInit.engine });
  await importerCatalogueBpmDans2iam({ engine: pontInit.engine });

  // Démarrage du Service Autonome 2IAM hors-jambe (`serveur-2iam.mjs`)
  const srv2iam = await demarrerServeur2iam({
    pool: pool2iam,
    schema: schema2iam,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    secret: secretTest,
    silencieux: true,
  });

  // ── PHASE A : JAMBE 1 SEULE (JAMBE 2 COMPLETEMENT ÉTEINTE !) ──
  const j1 = await demarrerServeurJambe1({
    pgUrl: baseEssai.url,
    schema: baseEssai.schema,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    modeLivraison: 'demo',
    silencieux: true,
  });

  const { ok: okJ1, topologie: topoJ1Seule } = validerTopologie({
    mode: 'jambe1-seule',
    jambe1: { actif: true, port: j1.port, url: j1.url, schema: baseEssai.schema, modeLivraison: 'demo' },
    jambe2: { actif: false, port: 3498, url: 'http://127.0.0.1:3498' },
    moteursAutonomes: {
      '2iam': { actif: true, port: srv2iam.port, url: srv2iam.url, schema: schema2iam },
    },
  });
  assert.equal(okJ1, true);

  const gwJ1 = await demarrerDispatcheurBiChub({ topologie: topoJ1Seule, port: 0, host: '127.0.0.1', silencieux: true });
  srv2iam.setGatewayUrl(gwJ1.url);

  let j2 = null;
  let gwJ2 = null;
  let gwFull = null;

  t.after(async () => {
    await gwFull?.close().catch(() => {});
    await gwJ2?.close().catch(() => {});
    await gwJ1?.close().catch(() => {});
    await j2?.close().catch(() => {});
    await j1?.close().catch(() => {});
    await srv2iam?.close().catch(() => {});
    await pool2iam.query(`DROP SCHEMA IF EXISTS "${schema2iam}" CASCADE`).catch(() => {});
    await pool2iam.end().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
    if (secretAvant === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = secretAvant;
  });

  // A1. Healthz : J1 + 2IAM = 2/2 healthy alors que J2 est ÉTEINTE !
  const hzJ1 = await fetch(`${gwJ1.url}/healthz`).then((r) => r.json());
  assert.equal(hzJ1.status, 'ok');
  assert.equal(hzJ1.upstreams, 2);
  assert.equal(hzJ1.healthy, 2);
  assert.equal(hzJ1.jambe1.ok, true);
  assert.equal(hzJ1.jambe2.actif, false);
  assert.equal(hzJ1.moteursAutonomes['2iam'].ok, true);

  // A2. Inscription BPM sur J1 et pilotage complet par 2IAM SANS Jambe 2
  const debutMois = `${new Date().toISOString().slice(0, 7)}-01`;
  const reg = await fetch(`${gwJ1.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gwJ1.url },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: {
        label: 'Alice Option B',
        userType: 'individuel',
        openingStock: 10000,
        objective: 90000,
        anchorDay: 1,
        cycleStartDate: debutMois,
        email: `optb-${Date.now()}@rjs.local`,
        password: 'Password-OptB-2026!',
        requestKey: `rk-optb-reg-${Date.now()}`,
      },
    }),
  });
  assert.ok(reg.status === 200 || reg.status === 201);
  const cookie = reg.headers.get('set-cookie').split(';')[0];

  const clientJ1 = creerClientChubAmontHttp({ gatewayUrl: gwJ1.url });
  const appelerJ1 = (demande, entree = {}, headers = {}) => clientJ1.demande(demande, { entree, cookie, headers });

  // Sitemap + Écrans (contratAmont) + Manuel RAM servis hors Jambe 2 !
  const sm = await appelerJ1('CHUB.2IAM.SITEMAP.LIRE', { idProjet: FORECAST_PROJET_BPM });
  assert.equal(sm.status, 200);
  assert.equal(sm.body.source, 'moteur-2iam-autonome');
  assert.equal(sm.body.sitemap.noeuds.length, 18);

  const ecr = await appelerJ1('CHUB.2IAM.ECRANS.LIRE', { idProjet: FORECAST_PROJET_BPM, codeEcran: 'mpv-objectifs-dates' });
  assert.equal(ecr.status, 200);
  const ctrl37 = ecr.body.descriptor?.controles?.find((c) => Number(c.seqCode) === 37);
  assert.equal(ctrl37?.clePivot, 'PF-J1A-0112');
  assert.equal(ctrl37?.contratAmont?.cibleAmont, 'CHUB.OBJECTIFS.CREER');

  const man = await appelerJ1('CHUB.2IAM.MANUEL.LIRE', { appCode: 'mon-projet-de-vie' });
  assert.equal(man.status, 200);
  assert.equal(man.body.validation?.ok, true);

  // Exécution réelle Météo (#23) + Création objectif ACID (#37) sur Jambe 1 SANS Jambe 2 !
  const rawMeteo = await fetch(`${gwJ1.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gwJ1.url, cookie },
    body: JSON.stringify({
      demande: 'CHUB.2IAM.PROTOCOLE.EXECUTER',
      entree: { requestKey: `rk-optb-m-${Date.now()}`, idProjet: FORECAST_PROJET_BPM, cible: 23 },
    }),
  });
  assert.equal(rawMeteo.status, 200);
  assert.equal(rawMeteo.headers.get('x-rjs-moteur'), '2iam');
  const meteoEnv = await rawMeteo.json();
  assert.equal(meteoEnv.donnees.resultat.ok, true);
  assert.equal(meteoEnv.donnees.resultat.statutSortie, 200);
  assert.equal(meteoEnv.donnees._2iamResult.triggerUiId, 'N3BPM222ANDZONE_MPV_METEO', 'triggerUiId exact (zéro reliquat Forge)');

  const creerObj = await appelerJ1('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-optb-obj-${Date.now()}`,
    idProjet: FORECAST_PROJET_BPM,
    cible: 37,
    payload: {
      label: 'Objectif créé sans Jambe 2',
      type: 'achat',
      date: '2031-01-01',
      targetToday: 30000,
      requestKey: `rk-bpm-optb-${Date.now()}`,
    },
  });
  assert.equal(creerObj.status, 200);
  assert.equal(creerObj.body.resultat.statutSortie, 201);

  const listeObj = await appelerJ1('CHUB.OBJECTIFS.LISTER');
  const goals = Array.isArray(listeObj.body) ? listeObj.body : (listeObj.body?.goals ?? []);
  assert.ok(goals.some((g) => g.label === 'Objectif créé sans Jambe 2'), 'Persistance ACID en Jambe 1 confirmée sans Jambe 2');

  // Garde anti-boucle `422` en mode autonome
  const hopRes = await appelerJ1(
    'CHUB.2IAM.PROTOCOLE.EXECUTER',
    { requestKey: `rk-optb-hop-${Date.now()}`, idProjet: FORECAST_PROJET_BPM, cible: 23 },
    { 'x-rjs-2iam-hop': '1' },
  );
  assert.equal(hopRes.status, 422);

  // ── PHASE B : JAMBE 2 SEULE (JAMBE 1 COMPLETEMENT ÉTEINTE !) ──
  j2 = await demarrerServeurJambe2({
    pgUrl: racine.href,
    schema: schemaProgram,
    schemaJambe1: baseEssai.schema,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    ssoActif: true,
    silencieux: true,
  });

  const { ok: okJ2, topologie: topoJ2Seule } = validerTopologie({
    mode: 'jambe2-seule',
    jambe1: { actif: false, port: 3497, url: 'http://127.0.0.1:3497' },
    jambe2: { actif: true, port: j2.port, url: j2.url, schemaProgram, schemaOperations: 'Operations' },
    moteursAutonomes: {
      '2iam': { actif: true, port: srv2iam.port, url: srv2iam.url, schema: schema2iam },
    },
  });
  assert.equal(okJ2, true);

  gwJ2 = await demarrerDispatcheurBiChub({ topologie: topoJ2Seule, port: 0, host: '127.0.0.1', silencieux: true });
  srv2iam.setGatewayUrl(gwJ2.url);

  const clientJ2 = creerClientChubAmontHttp({ gatewayUrl: gwJ2.url });
  const projForge = await clientJ2.demande('CHUB.2IAM.PROJECTION.LIRE', {
    entree: { idProjet: FORECAST_PROJET_FORGE },
    cookie,
  });
  assert.equal(projForge.status, 200);
  assert.equal(projForge.body.source, 'moteur-2iam-autonome');
  assert.equal(projForge.body.nbActifs, 94);
  assert.equal(projForge.body.checksumSeq, 4465);

  const execForge = await clientJ2.demande('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    entree: { requestKey: `rk-optb-forge-${Date.now()}`, idProjet: FORECAST_PROJET_FORGE, cible: 7 },
    cookie,
  });
  assert.equal(execForge.status, 200);
  assert.equal(execForge.body.resultat.ok, true);
  assert.equal(execForge.body.resultat.statutSortie, 200);

  // ── PHASE C : BI-JAMBE COMPLET + MOTEUR AUTONOME 2IAM = 3/3 HEALTHY ──
  const { ok: okFull, topologie: topoFull } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: j1.port, url: j1.url, schema: baseEssai.schema, modeLivraison: 'demo' },
    jambe2: { actif: true, port: j2.port, url: j2.url, schemaProgram, schemaOperations: 'Operations' },
    moteursAutonomes: {
      '2iam': { actif: true, port: srv2iam.port, url: srv2iam.url, schema: schema2iam },
    },
  });
  assert.equal(okFull, true);

  gwFull = await demarrerDispatcheurBiChub({ topologie: topoFull, port: 0, host: '127.0.0.1', silencieux: true });
  const hzFull = await fetch(`${gwFull.url}/healthz`).then((r) => r.json());
  assert.equal(hzFull.status, 'ok');
  assert.equal(hzFull.upstreams, 3);
  assert.equal(hzFull.healthy, 3);
  assert.equal(hzFull.jambe1.ok, true);
  assert.equal(hzFull.jambe2.ok, true);
  assert.equal(hzFull.moteursAutonomes['2iam'].ok, true);

  const pubTopo = await fetch(`${gwFull.url}/api/topologie`).then((r) => r.json());
  assert.equal(pubTopo.moteursAutonomes['2iam'].actif, true);
  assert.equal(pubTopo.moteursAutonomes['2iam'].schema, schema2iam);
});
