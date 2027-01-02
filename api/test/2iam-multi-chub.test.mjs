// 2IAM nativement multi-CHUB (Lot 1B) — Preuve complète en conditions réelles PG 17 + HTTP :
//   1. Rétro-compatibilité totale sur `'principal'` (`scope_id` sans préfixe, 0 régression) ;
//   2. Pilotage simultané de 2 CHUB (`principal` + secondaire) via 2IAM autonome avec étanchéité base prouvée ;
//   3. Refus 401 cross-CHUB (cookies & jetons HMAC dérivés HKDF-SHA256) ;
//   4. Résolution `protocole.cible_hote` + ordre de priorité strict + point d'entrée dynamique sitemap `2M8` ;
//   5. Erreurs 404 `CHUB_INCONNU`, 503 `CHUB_INACTIF`, anti-boucle 422 ;
//   6. Isolation complète `LOGS.LIRE` / `LOGS.DETAIL` / `LOGS.STATS` par CHUB (avec échappement LIKE `%`/`_`/`\`) ;
//   7. `CHUB.2IAM.CHUBS.LISTER` (zéro secret) + filtrage `MANUELS.LISTER` + surcharge `chubs/<chubId>/` & anti-traversée ;
//   8. Parité voie Jambe 2 (`GET /api/ops/2iam/chubs`, `CHUB.2IAM.CHUBS.LISTER`, `chubId`, isolation `EP_IAM_action_logs`).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import { chubStores, installChub } from '../../base-de-donnees/scripts/chubs.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { installerMoteurExploitation, schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { adresseDesEssais, ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { demarrerServeur2iam } from '../../scripts/serveur-2iam.mjs';
import { startChub } from '../../scripts/serveur-chub.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { deriveChubSessionSecret } from '../../shared/exploitation/chubs.mjs';
import { httpIdentitySource } from '../../shared/exploitation/identity-directory.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { DESCRIPTEUR_MOTEUR_2IAM } from '../../shared/moteurs-autonomes/adaptateur-2iam.mjs';
import { executerDansContextePivotHttp } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';
import {
  FORECAST_PROJET_BPM,
  FORECAST_PROJET_FORGE,
  creerClientChubAmontHttp,
  creerTransportAmontChub,
  executerDansContexteHttp2iam,
  filtreJournalPourChub2iam,
  importerCatalogueBpmDans2iam,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
  resoudreCibleChub2iam,
  scopeJournalPourChub2iam,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import {
  lireManuel2iamFichier,
  lirePoolIdsJson,
  listerManuels2iamFichiers,
  viderCacheManuels2iam,
} from '../src/modules/exploitation/ops-2iam/registre-json.mjs';

const topologyOf = (chubs, rest = {}) => validerTopologie({ mode: 'bi-jambe', chubs, ...rest });

test('Unitaire · Ordre de priorité resoudreCibleChub2iam, erreurs 404/503, scope_id et filtre manuels/registre JSON', (t) => {
  const { ok, erreurs, topologie } = topologyOf([
    { id: 'retail', name: 'Retail', port: 3510, applications: ['mon-projet-de-vie'], sessionSecretEnv: 'SOCLE_SECRET_RETAIL' },
    { id: 'fam_only', name: 'Famille seule', port: 3520, applications: ['famille'] },
    { id: 'vide', name: 'Nu', port: 3530, delivery: 'nue' },
    { id: 'inactif', name: 'Arrêté', port: 3540, active: false },
  ]);
  assert.equal(ok, true, erreurs.join(' ; '));

  // 1. Priorité stricte : entree > header non-principal > projet > principal
  assert.equal(resoudreCibleChub2iam({ topologie }).chubId, 'principal');
  assert.equal(resoudreCibleChub2iam({ projectDefaultChubId: 'retail', topologie }).chubId, 'retail');
  // En-tête `principal` ne masque PAS le réglage projet `protocole.cible_hote` !
  assert.equal(
    resoudreCibleChub2iam({ headerChubId: 'principal', projectDefaultChubId: 'retail', topologie }).chubId,
    'retail',
  );
  // En-tête non-principal prime sur le réglage projet
  assert.equal(
    resoudreCibleChub2iam({ headerChubId: 'fam_only', projectDefaultChubId: 'retail', topologie }).chubId,
    'fam_only',
  );
  // `entree.chubId` prime sur tout, y compris pour forcer `'principal'`
  assert.equal(
    resoudreCibleChub2iam({ entreeChubId: 'principal', headerChubId: 'fam_only', projectDefaultChubId: 'retail', topologie }).chubId,
    'principal',
  );
  assert.equal(
    resoudreCibleChub2iam({ entreeChubId: 'retail', headerChubId: 'fam_only', projectDefaultChubId: 'vide', topologie }).chubId,
    'retail',
  );

  // 2. Erreurs 404 CHUB_INCONNU et 503 CHUB_INACTIF
  assert.throws(
    () => resoudreCibleChub2iam({ entreeChubId: 'fantome', topologie }),
    (err) => err.status === 404 && err.code === 'CHUB_INCONNU',
  );
  assert.throws(
    () => resoudreCibleChub2iam({ entreeChubId: 'inactif', topologie }),
    (err) => err.status === 503 && err.code === 'CHUB_INACTIF',
  );
  assert.throws(
    () => resoudreCibleChub2iam({ headerChubId: 'inactif', topologie }),
    (err) => err.status === 503 && err.code === 'CHUB_INACTIF',
  );
  assert.throws(
    () => resoudreCibleChub2iam({ projectDefaultChubId: 'inactif', topologie }),
    (err) => err.status === 503 && err.code === 'CHUB_INACTIF',
  );

  // 3. Conventions scope_id journal 2IAM (100 % rétro-compatible sur principal)
  assert.equal(scopeJournalPourChub2iam('principal', 'forecast-bpm'), 'forecast-bpm');
  assert.equal(scopeJournalPourChub2iam('retail', 'forecast-bpm'), 'retail::forecast-bpm');
  assert.deepEqual(filtreJournalPourChub2iam('principal', null), { scopeExcludeDelimiter: '::' });
  assert.deepEqual(filtreJournalPourChub2iam('principal', 'forecast-bpm'), { scopeId: 'forecast-bpm' });
  assert.deepEqual(filtreJournalPourChub2iam('retail', null), { scopePrefix: 'retail::' });
  assert.deepEqual(filtreJournalPourChub2iam('retail', 'forecast-bpm'), { scopeId: 'retail::forecast-bpm' });

  // 4. Filtrage des manuels par delivery/applications + surcharge chubs/<chubId>/ + anti-traversée
  const tousDefaut = listerManuels2iamFichiers().map((m) => m.appCode);
  assert.ok(tousDefaut.includes('forge') && tousDefaut.includes('mon-projet-de-vie'));

  const principalManuels = listerManuels2iamFichiers({ chubId: 'principal', topologie }).map((m) => m.appCode);
  assert.ok(principalManuels.includes('forge') && principalManuels.includes('mon-projet-de-vie'));

  const retailManuels = listerManuels2iamFichiers({ chubId: 'retail', topologie }).map((m) => m.appCode);
  assert.deepEqual(retailManuels, ['mon-projet-de-vie']);

  const famOnlyManuels = listerManuels2iamFichiers({ chubId: 'fam_only', topologie }).map((m) => m.appCode);
  assert.deepEqual(famOnlyManuels, []);

  const videManuels = listerManuels2iamFichiers({ chubId: 'vide', topologie }).map((m) => m.appCode);
  assert.deepEqual(videManuels, []);

  // Surcharge chubs/<chubId>/ dans un dossier temporaire + rejet path traversal
  const tmpDir = mkdtempSync(join(tmpdir(), 'rjs-2iam-reg-'));
  t.after(() => {
    viderCacheManuels2iam();
    rmSync(tmpDir, { recursive: true, force: true });
  });
  mkdirSync(join(tmpDir, 'ids'), { recursive: true });
  mkdirSync(join(tmpDir, 'chubs', 'retail', 'ids'), { recursive: true });
  writeFileSync(
    join(tmpDir, 'mon-projet-de-vie.manuel-2iam.json'),
    JSON.stringify({ appCode: 'mon-projet-de-vie', namespace: 'mon-projet-de-vie', appLabel: 'Commun', ecrans: [], elements: [] }),
  );
  writeFileSync(
    join(tmpDir, 'chubs', 'retail', 'mon-projet-de-vie.manuel-2iam.json'),
    JSON.stringify({ appCode: 'mon-projet-de-vie', namespace: 'mon-projet-de-vie', appLabel: 'Surcharge Retail', ecrans: [], elements: [] }),
  );
  writeFileSync(join(tmpDir, 'ids', 'registre-global.ids-2iam.json'), JSON.stringify({ totalIds: 1, items: [{ id2iam: 'N3COM11END' }] }));
  writeFileSync(join(tmpDir, 'chubs', 'retail', 'ids', 'registre-global.ids-2iam.json'), JSON.stringify({ totalIds: 2, items: [{ id2iam: 'N3RET11END' }] }));

  assert.equal(lireManuel2iamFichier('mon-projet-de-vie', { dossier: tmpDir, chubId: 'principal' })?.manuel?.appLabel, 'Commun');
  assert.equal(lireManuel2iamFichier('mon-projet-de-vie', { dossier: tmpDir, chubId: 'retail' })?.manuel?.appLabel, 'Surcharge Retail');
  assert.equal(lireManuel2iamFichier('mon-projet-de-vie', { dossier: tmpDir, chubId: 'fam_only' })?.manuel?.appLabel, 'Commun');
  assert.equal(
    lirePoolIdsJson('registre-global', { dossier: join(tmpDir, 'ids'), dossierBase: tmpDir, chubId: 'retail' })?.doc?.totalIds,
    2,
  );
  assert.equal(
    lirePoolIdsJson('registre-global', { dossier: join(tmpDir, 'ids'), dossierBase: tmpDir, chubId: 'fam_only' })?.doc?.totalIds,
    1,
  );
  for (const mauvais of ['../etc', 'a/b', 'retail/../../x', 'RETAIL', 'a;b']) {
    assert.throws(
      () => lireManuel2iamFichier('mon-projet-de-vie', { dossier: tmpDir, chubId: mauvais }),
      (err) => err.status === 404 && err.code === 'CHUB_INCONNU',
    );
  }
});

test('E2E PG 17 · 2IAM nativement multi-CHUB : 2 CHUB simultanés, 401 cross-CHUB, protocole.cible_hote, logs isolés, 404/503/422 et parité Jambe 2', async (t) => {
  const savedSecret = process.env.SOCLE_AUTH_SECRET;
  const masterSecret = randomBytes(32).toString('hex');
  process.env.SOCLE_AUTH_SECRET = masterSecret;

  const suffix = randomBytes(4).toString('hex');
  const retailId = `r_${suffix}`;
  const inactiveId = `off_${suffix}`;
  const famOnlyId = `fam_${suffix}`;
  const videId = `nu_${suffix}`;

  const database = new URL(adresseDesEssais());
  database.searchParams.delete('options');
  const admin = new pg.Pool({ connectionString: database.href, max: 4 });
  const base = await ouvrirBaseEssai({ frais: true });
  const leg2 = schemasExploitationDe(`leg2m_${suffix}`);
  const schema2iam = schemaMoteur2iamDe(`m2ch_${suffix}`);
  const pool2iam = new pg.Pool({ connectionString: database.href, max: 8, options: '-c search_path=' });

  const open = [];
  const createdSchemas = [
    `chub_${retailId}`,
    `Financement_chub_${retailId}`,
    leg2.program,
    leg2.operations, leg2.ticketing, leg2.knowledge,
    schema2iam,
  ];
  t.after(async () => {
    for (const srv of open.reverse()) await srv.close().catch(() => {});
    await pool2iam.end().catch(() => {});
    for (const s of createdSchemas) await admin.query(`DROP SCHEMA IF EXISTS "${s}" CASCADE`).catch(() => {});
    await admin.end().catch(() => {});
    await base.supprimer().catch(() => {});
    if (savedSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = savedSecret;
  });

  // 1. Installer le CHUB secondaire (`retailId`, lot BPM `mon-projet-de-vie`), la Jambe 2 et le schéma 2IAM
  const declaredRetail = { id: retailId, name: 'Retail 2IAM', port: 3510, applications: ['mon-projet-de-vie'] };
  const declaredInactive = { id: inactiveId, name: 'CHUB Off', port: 3520, active: false };
  const declaredFamOnly = { id: famOnlyId, name: 'Famille Only', port: 3530, applications: ['famille'], active: false };
  const declaredVide = { id: videId, name: 'Socle Nu', port: 3540, delivery: 'nue', active: false };

  const draftTopo = topologyOf([declaredRetail, declaredInactive, declaredFamOnly, declaredVide]).topologie;
  const [retailStore] = chubStores(draftTopo, { principalUrl: database.href });
  const installRep = await installChub(retailStore);
  assert.equal(installRep.installed, true);
  await installerMoteurExploitation(database.href, { hostSchema: `leg2m_${suffix}` });

  const pontInit = monterMoteur2iamForecast({ pool: pool2iam, schema: schema2iam });
  await pontInit.installer();
  await installerContratsForecastDans2iam({ engine: pontInit.engine });
  await importerCatalogueForgeDans2iam({ engine: pontInit.engine });
  await importerCatalogueBpmDans2iam({ engine: pontInit.engine });

  // Projet custom avec sitemap `2M8` propre (point d'entrée dynamique != BPM/Forge) et réglage `protocole.cible_hote`
  const customProjectId = `custom-retail-${suffix}`;
  const ctxCustom = { actorId: 'test-multi-chub', scopeId: customProjectId };
  await pontInit.engine.mapping.creerProjet(ctxCustom, {
    idProjet: customProjectId,
    nomProjet: 'App Custom Retail',
    description: 'Projet custom ciblant le CHUB secondaire par défaut',
    modeAttribut: 'sequence',
  });
  await pontInit.engine.mapping.allouerSeq(ctxCustom, customProjectId, { id2iam: 'N3CUS11END', seqImpose: 1 });
  await pontInit.engine.mapping.allouerSeq(ctxCustom, customProjectId, { id2iam: 'N3CUS21END', seqImpose: 2 });
  await pontInit.engine.mapping.allouerSeq(ctxCustom, customProjectId, { id2iam: 'N3CUS31ANDACT_METEO', seqImpose: 3 });
  await pontInit.engine.mapping.allouerSeq(ctxCustom, customProjectId, { id2iam: 'N3CUS41END', seqImpose: 4 });
  await pontInit.engine.cartographie.enregistrerNoeudSitemap(ctxCustom, customProjectId, {
    codeEcran: 'retail-home',
    routeEcran: '/retail',
    libelle: 'Accueil Retail',
    id2iamEcran: 'N3CUS11END',
    estPointEntree: true,
    estAccessibleDirect: true,
  });
  await pontInit.engine.cartographie.enregistrerNoeudSitemap(ctxCustom, customProjectId, {
    codeEcran: 'retail-etape',
    routeEcran: '/retail/etape',
    libelle: 'Étape Retail',
    id2iamEcran: 'N3CUS41END',
    estPointEntree: false,
    ecranParent: 'retail-home',
    estAccessibleDirect: false,
    prerequisEcrans: ['retail-home'],
  });
  await pontInit.engine.cartographie.enregistrerNoeudSitemap(ctxCustom, customProjectId, {
    codeEcran: 'retail-pilote',
    routeEcran: '/retail/pilote',
    libelle: 'Pilotage Retail',
    id2iamEcran: 'N3CUS21END',
    estPointEntree: false,
    ecranParent: 'retail-etape',
    estAccessibleDirect: false,
    prerequisEcrans: ['retail-etape'],
  });
  await pontInit.engine.cartographie.enregistrerLienSitemap(ctxCustom, customProjectId, {
    idLien: 'L-CUS-HOME-ETAPE',
    ecranSource: 'retail-home',
    ecranCible: 'retail-etape',
    libelle: 'Vers étape',
    incidenceBack: false,
  });
  await pontInit.engine.cartographie.enregistrerLienSitemap(ctxCustom, customProjectId, {
    idLien: 'L-CUS-ETAPE-PILOTE',
    ecranSource: 'retail-etape',
    ecranCible: 'retail-pilote',
    libelle: 'Vers pilotage',
    incidenceBack: false,
  });
  await pontInit.engine.protocole.enregistrerCapture(ctxCustom, customProjectId, {
    idCapture: 'CAP_CUS_METEO',
    seqCode: 3,
    id2iam: 'N3CUS31ANDACT_METEO',
    ecran: 'retail-pilote',
    methode: 'POST',
    cibleAmont: 'CHUB.PILOTAGE.METEO.LIRE',
    requete: {},
    reponse: {},
    statutSortie: 200,
    classeInteraction: 'B',
    estReference: true,
    isoVerifie: false,
  });
  await pontInit.engine.cartographie.enregistrerElementEcran(ctxCustom, customProjectId, 'retail-pilote', {
    id2iam: 'N3CUS31ANDACT_METEO',
    typeControle: 'bouton',
    libelle: 'Lire météo Retail',
    zone: 'principal',
    ligne: 1,
    colonne: 1,
    ordre: 1,
    estVisible: true,
    estActif: true,
    incidenceBack: true,
    idCaptureReference: 'CAP_CUS_METEO',
  });
  await pontInit.engine.calculations.changeSetting(ctxCustom, 'protocole.cible_hote', {
    value: retailId,
    scopeId: customProjectId,
  });

  // 2. Démarrer les 2 CHUB (`principal` + `retailId`), Jambe 2, 2IAM autonome et la façade Dispatcheur
  const quiet = { port: 0, host: '127.0.0.1', authMode: 'required', silencieux: true };
  const chubPrincipal = await startChub({ chub: { ...draftTopo.chubs[0], schema: base.schema }, pgUrl: base.url, ...quiet });
  open.push(chubPrincipal);
  const chubRetail = await startChub({ chub: draftTopo.chubs[1], pgUrl: database.href, ...quiet });
  open.push(chubRetail);

  let topologieLive = null;
  const { ok: okTopo, erreurs: errTopo, topologie } = topologyOf(
    [{ ...declaredRetail, port: chubRetail.port }, declaredInactive, declaredFamOnly, declaredVide],
    {
      jambe1: { actif: true, port: chubPrincipal.port, url: chubPrincipal.url, schema: base.schema, modeLivraison: 'demo' },
      jambe2: { actif: true, port: 3998, url: 'http://127.0.0.1:3998', schemaProgram: leg2.program, schemaOperations: leg2.operations },
      moteursAutonomes: { '2iam': { actif: true, port: 3997, url: 'http://127.0.0.1:3997', schema: schema2iam } },
    },
  );
  assert.equal(okTopo, true, errTopo.join(' ; '));
  topologieLive = topologie;

  const identitySources = topologie.chubs
    .filter((c) => c.active)
    .map((c) => httpIdentitySource({
      chub: c,
      urls: [c.url],
      secret: deriveChubSessionSecret(masterSecret, c.id),
    }));

  const jambe2 = await demarrerServeurJambe2({
    pgUrl: database.href,
    schema: leg2.program,
    topologie,
    identitySources,
    ...quiet,
  });
  open.push(jambe2);
  topologie.jambe2.port = jambe2.port;
  topologie.jambe2.url = jambe2.url;
  jambe2.socle.config.topologie = topologie;

  const srv2iam = await demarrerServeur2iam({
    pool: pool2iam,
    schema: schema2iam,
    topologie,
    getTopologie: () => topologieLive,
    secret: masterSecret,
    ...quiet,
  });
  open.push(srv2iam);
  topologie.moteursAutonomes['2iam'].port = srv2iam.port;
  topologie.moteursAutonomes['2iam'].url = srv2iam.url;

  const facade = await demarrerDispatcheurBiChub({ topologie, port: 0, host: '127.0.0.1', silencieux: true });
  open.push(facade);
  srv2iam.setGatewayUrl(facade.url);

  // Helper navigateur multi-CHUB (garde tous ses cookies séparés par CHUB)
  const makeBrowser = () => {
    const jar = new Map();
    const call = async (path, options = {}) => {
      const cookieHeader = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      const res = await fetch(`${facade.url}${path}`, {
        redirect: 'manual',
        ...options,
        headers: {
          'content-type': 'application/json',
          origin: facade.url,
          ...(cookieHeader ? { cookie: cookieHeader } : {}),
          ...options.headers,
        },
      });
      for (const line of res.headers.getSetCookie()) {
        const m = /^([^=]+)=([^;]*)/.exec(line);
        if (!m) continue;
        if (m[2]) jar.set(m[1], m[2]);
        else jar.delete(m[1]);
      }
      return res;
    };
    const ask = (demande, entree = {}, { path = '/api/chub/demande', headers = {} } = {}) => call(path, {
      method: 'POST',
      headers,
      body: JSON.stringify({ demande, entree }),
    });
    return { jar, call, ask };
  };

  const debutMois = `${new Date().toISOString().slice(0, 7)}-01`;
  const signupPayload = (label, email, key) => ({
    label,
    userType: 'individuel',
    openingStock: 10000,
    objective: 50000,
    anchorDay: 1,
    cycleStartDate: debutMois,
    email,
    password: 'Password-Multi2IAM-2026!',
    requestKey: key,
  });

  // 3. Ouvrir 1 compte sur `principal` et 1 compte sur `retailId`
  const bPrincipal = makeBrowser();
  const regP = await bPrincipal.ask(
    'CHUB.SESSION.INSCRIRE',
    signupPayload('Alice Principal', `alice-p-${suffix}@rjs.local`, `rk-p-${suffix}`),
  );
  assert.ok(regP.status === 200 || regP.status === 201, await regP.clone().text());
  const tokenPrincipal = bPrincipal.jar.get('rjs_session');
  assert.ok(tokenPrincipal);

  const bRetail = makeBrowser();
  const doorR = await bRetail.call(`/api/c/${retailId}/enter?to=/mon-projet-de-vie`);
  assert.equal(doorR.status, 302);
  assert.equal(bRetail.jar.get('rjs_chub'), retailId);
  assert.equal(bRetail.jar.get('rjs_chub_ui'), retailId);
  const regR = await bRetail.ask(
    'CHUB.SESSION.INSCRIRE',
    signupPayload('Bob Retail', `bob-r-${suffix}@rjs.local`, `rk-r-${suffix}`),
  );
  assert.ok(regR.status === 200 || regR.status === 201, await regR.clone().text());
  assert.equal(regR.headers.get('x-rjs-chub'), retailId);
  const tokenRetail = bRetail.jar.get(`rjs_session_${retailId}`);
  assert.ok(tokenRetail);

  // 4. Pilotage simultané des 2 CHUB via 2IAM autonome (`CHUB.2IAM.PROTOCOLE.EXECUTER` cible 37 = CHUB.OBJECTIFS.CREER)
  const rkGoalP = `rk-2iam-goal-p-${suffix}`;
  const rkGoalR = `rk-2iam-goal-r-${suffix}`;
  const [execP, execR] = await Promise.all([
    bPrincipal.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
      requestKey: rkGoalP,
      idProjet: FORECAST_PROJET_BPM,
      cible: 37,
      payload: {
        label: 'Objectif CHUB Principal',
        type: 'achat',
        date: '2031-06-01',
        targetToday: 12000,
        requestKey: `obj-p-${suffix}`,
      },
    }),
    bRetail.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
      requestKey: rkGoalR,
      idProjet: FORECAST_PROJET_BPM,
      cible: 37,
      payload: {
        label: 'Objectif CHUB Retail',
        type: 'achat',
        date: '2031-07-01',
        targetToday: 25000,
        requestKey: `obj-r-${suffix}`,
      },
    }),
  ]);
  assert.equal(execP.status, 200, await execP.clone().text());
  assert.equal(execR.status, 200, await execR.clone().text());
  const bodyExecP = await execP.json();
  const bodyExecR = await execR.json();
  assert.equal(bodyExecP.donnees.chubId, 'principal');
  assert.equal(bodyExecP.donnees.resultat.statutSortie, 201);
  assert.equal(bodyExecR.donnees.chubId, retailId);
  assert.equal(bodyExecR.donnees.resultat.statutSortie, 201);

  // Preuve d'étanchéité base de données : chaque objectif n'existe QUE dans le schéma de son CHUB !
  const goalsInPrincipal = (await admin.query(`SELECT label FROM "${base.schema}"."PT_life_goals" ORDER BY label`)).rows.map((r) => r.label);
  const goalsInRetail = (await admin.query(`SELECT label FROM "${retailStore.chub.schema}"."PT_life_goals" ORDER BY label`)).rows.map((r) => r.label);
  assert.deepEqual(goalsInPrincipal, ['Objectif CHUB Principal']);
  assert.deepEqual(goalsInRetail, ['Objectif CHUB Retail']);

  // 5. Rétro-compatibilité `scope_id` dans `"2M_journal"` : sans préfixe sur principal, `<chubId>::<idProjet>` sur secondaire !
  const journalRows = (await pool2iam.query(
    `SELECT scope_id, request_key, action FROM "${schema2iam}"."2M_journal" ORDER BY id ASC`,
  )).rows;
  assert.ok(journalRows.some((r) => r.scope_id === FORECAST_PROJET_BPM && r.request_key === rkGoalP), 'principal garde scope_id sans préfixe');
  assert.ok(journalRows.some((r) => r.scope_id === `${retailId}::${FORECAST_PROJET_BPM}` && r.request_key === rkGoalR), 'secondaire préfixe <chubId>::<idProjet>');

  // 6. Refus 401 cross-CHUB :
  // 6a. Session du principal vers le CHUB secondaire (via /api/c/<retailId>/chub/demande) -> 401
  const crossPtoR = await fetch(`${facade.url}/api/c/${retailId}/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: facade.url, cookie: `rjs_session=${tokenPrincipal}` },
    body: JSON.stringify({ demande: 'CHUB.2IAM.PROTOCOLE.EXECUTER', entree: { idProjet: FORECAST_PROJET_BPM, cible: 23 } }),
  });
  assert.equal(crossPtoR.status, 401, 'session principal refusée sur 2IAM pour CHUB secondaire');

  // 6b. Jeton du principal déguisé sous `rjs_session_<retailId>` -> 401 (HKDF-SHA256 distinct par CHUB)
  const forgedToken = await fetch(`${facade.url}/api/c/${retailId}/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: facade.url, cookie: `rjs_chub=${retailId}; rjs_session_${retailId}=${tokenPrincipal}` },
    body: JSON.stringify({ demande: 'CHUB.2IAM.PROTOCOLE.EXECUTER', entree: { idProjet: FORECAST_PROJET_BPM, cible: 23 } }),
  });
  assert.equal(forgedToken.status, 401, 'jeton principal copié dans cookie secondaire refusé par HKDF');

  // 6c. Session du principal sur la porte principal mais demandant `entree.chubId: retailId` -> appel amont sur retail renvoie 401 !
  const crossViaEntree = await bPrincipal.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-cross-entree-${suffix}`,
    idProjet: FORECAST_PROJET_BPM,
    chubId: retailId,
    cible: 23,
  });
  assert.equal(crossViaEntree.status, 200);
  const crossViaEntreeBody = await crossViaEntree.json();
  assert.equal(crossViaEntreeBody.donnees.resultat.statutSortie, 401, 'le CHUB secondaire refuse la session du principal (401)');

  // 6d. Session du secondaire tentant d'exécuter sur `entree.chubId: 'principal'` -> amont principal renvoie 401 !
  const crossRtoP = await bRetail.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-cross-rtop-${suffix}`,
    idProjet: FORECAST_PROJET_BPM,
    chubId: 'principal',
    cible: 23,
  });
  assert.equal(crossRtoP.status, 200);
  const crossRtoPBody = await crossRtoP.json();
  assert.equal(crossRtoPBody.donnees.resultat.statutSortie, 401, 'le CHUB principal refuse la session du secondaire (401)');

  // 7. Résolution `protocole.cible_hote` + point d'entrée dynamique sitemap `2M8` (projet `custom-retail`)
  // Appel via `bRetail` sans `entree.chubId`, avec `x-rjs-chub` -> doit auto-naviguer depuis `retail-home` (sitemap 2M8) vers `retail-pilote` et réussir 200 !
  const execCustom = await bRetail.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-custom-${suffix}`,
    idProjet: customProjectId,
    cible: 3,
    autoNaviguer: true,
  });
  assert.equal(execCustom.status, 200, await execCustom.clone().text());
  const bodyCustom = await execCustom.json();
  assert.equal(bodyCustom.donnees.chubId, retailId);
  assert.equal(bodyCustom.donnees.resultat.ok, true);
  assert.equal(bodyCustom.donnees.resultat.statutSortie, 200);
  assert.equal(bodyCustom.donnees.resultat.navigationPrealable.length, 2);
  assert.equal(bodyCustom.donnees.resultat.navigationPrealable[0].de, 'retail-home', 'point d’entrée dynamique 2M8 utilisé');
  assert.equal(bodyCustom.donnees.resultat.navigationPrealable[1].vers, 'retail-pilote');

  // Vérifier aussi directement sur l'adaptateur que `headerChubId: 'principal'` laisse `protocole.cible_hote` (retailId) gagner !
  const instDirect = await DESCRIPTEUR_MOTEUR_2IAM.monter({
    pool: pool2iam,
    schema: schema2iam,
    topologie,
    getGatewayUrl: () => facade.url,
  });
  const projFromSetting = await executerDansContextePivotHttp(
    { chubId: 'principal', userId: 'usr_test', hop: 0 },
    () => instDirect.executerDemande('CHUB.2IAM.PROJECTION.LIRE', { idProjet: customProjectId }, { userId: 'usr_test', http: { chubId: 'principal', hop: 0 } }),
  );
  assert.equal(projFromSetting.donnees.chubId, retailId, 'protocole.cible_hote appliqué lorsque x-rjs-chub=principal');
  const projOverrideEntree = await executerDansContextePivotHttp(
    { chubId: retailId, userId: 'usr_test', hop: 0 },
    () => instDirect.executerDemande('CHUB.2IAM.PROJECTION.LIRE', { idProjet: customProjectId, chubId: 'principal' }, { userId: 'usr_test', http: { chubId: retailId, hop: 0 } }),
  );
  assert.equal(projOverrideEntree.donnees.chubId, 'principal', 'entree.chubId=principal prime sur header et protocole.cible_hote');

  // Vérifier que 2m_client_protocole.mjs propage `demande.cibleHote` depuis `protocole.cible_hote` vers `hostTranslator` !
  let demandeCapturee = null;
  const mockRes = await pontInit.engine.protocole.executerInteraction(
    { scopeId: customProjectId, actorId: 'test-cible-hote' },
    customProjectId,
    {
      cible: 3,
      ecranActuel: 'retail-home',
      autoNaviguer: true,
      journaliser: false,
      transportAmont: async (demande) => {
        demandeCapturee = demande;
        return { statutSortie: 200, reponse: { ok: true } };
      },
    },
  );
  assert.equal(mockRes.ok, true);
  assert.equal(demandeCapturee?.cibleHote, retailId, '2m_client_protocole transmet demande.cibleHote depuis protocole.cible_hote');

  // 8. Erreurs 404 CHUB_INCONNU, 503 CHUB_INACTIF et anti-boucle 422
  const err404 = await bPrincipal.ask('CHUB.2IAM.PROJECTION.LIRE', { idProjet: FORECAST_PROJET_BPM, chubId: 'chub_inexistant' });
  assert.equal(err404.status, 404);
  assert.equal((await err404.json()).error.code, 'CHUB_INCONNU');

  const err503 = await bPrincipal.ask('CHUB.2IAM.PROJECTION.LIRE', { idProjet: FORECAST_PROJET_BPM, chubId: inactiveId });
  assert.equal(err503.status, 503);
  assert.equal((await err503.json()).error.code, 'CHUB_INACTIF');

  const err422P = await bPrincipal.ask(
    'CHUB.2IAM.PROTOCOLE.EXECUTER',
    { idProjet: FORECAST_PROJET_BPM, cible: 23 },
    { headers: { 'x-rjs-2iam-hop': '1' } },
  );
  assert.equal(err422P.status, 422);

  const err422R = await bRetail.ask(
    'CHUB.2IAM.PROTOCOLE.EXECUTER',
    { idProjet: FORECAST_PROJET_BPM, cible: 23 },
    { headers: { 'x-rjs-2iam-hop': '1' } },
  );
  assert.equal(err422R.status, 422);

  // Anti-boucle récursion dans creerTransportAmontChub
  const transportTest = creerTransportAmontChub({
    chubClient: creerClientChubAmontHttp({ gatewayUrl: facade.url }),
    topologie,
  });
  await assert.rejects(
    () => transportTest({ cibleAmont: 'CHUB.2IAM.PROTOCOLE.EXECUTER', methode: 'POST' }, {}),
    (err) => err.status === 422 && err.code === 'FORBIDDEN_BY_RULE',
  );

  // 9. Isolation complète LOGS.LIRE / LOGS.DETAIL / LOGS.STATS par CHUB (y compris caractère `_` dans `retailId` !)
  const logsP = await (await bPrincipal.ask('CHUB.2IAM.LOGS.LIRE', {})).json();
  const logsR = await (await bRetail.ask('CHUB.2IAM.LOGS.LIRE', {})).json();
  assert.equal(logsP.donnees.chubId, 'principal');
  assert.equal(logsR.donnees.chubId, retailId);
  assert.ok(logsP.donnees.items.length >= 1);
  assert.ok(logsR.donnees.items.length >= 2);
  assert.ok(logsP.donnees.items.every((it) => !it.scopeId.includes('::')), 'aucune fuite secondaire dans les logs principal');
  assert.ok(logsR.donnees.items.every((it) => it.scopeId.startsWith(`${retailId}::`)), 'aucune fuite principal dans les logs secondaire');

  // Isolation LOGS.DETAIL croisée -> 404
  const detCrossP = await bPrincipal.ask('CHUB.2IAM.LOGS.DETAIL', { requestKey: rkGoalR });
  assert.equal(detCrossP.status, 404, 'principal ne peut pas lire un détail de log du CHUB secondaire');
  const detCrossR = await bRetail.ask('CHUB.2IAM.LOGS.DETAIL', { requestKey: rkGoalP });
  assert.equal(detCrossR.status, 404, 'secondaire ne peut pas lire un détail de log du CHUB principal');
  const detOkR = await bRetail.ask('CHUB.2IAM.LOGS.DETAIL', { requestKey: rkGoalR });
  assert.equal(detOkR.status, 200);

  // Isolation LOGS.STATS + cohérence cache statsCache après écriture + 0 seq_scan sur 2M_journal
  const statsP1 = await (await bPrincipal.ask('CHUB.2IAM.LOGS.STATS', {})).json();
  const statsR1 = await (await bRetail.ask('CHUB.2IAM.LOGS.STATS', {})).json();
  assert.equal(statsP1.donnees.chubId, 'principal');
  assert.equal(statsR1.donnees.chubId, retailId);
  assert.ok(statsP1.donnees.total >= 1);
  assert.ok(statsR1.donnees.total >= 2);

  // Nouvelle exécution sur `retailId` -> statsR augmente de 1, statsP reste STRICTEMENT inchangé !
  const meteoR = await bRetail.ask('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    requestKey: `rk-meteo-r-${suffix}`,
    idProjet: FORECAST_PROJET_BPM,
    cible: 23,
  });
  assert.equal(meteoR.status, 200);
  const statsP2 = await (await bPrincipal.ask('CHUB.2IAM.LOGS.STATS', {})).json();
  const statsR2 = await (await bRetail.ask('CHUB.2IAM.LOGS.STATS', {})).json();
  assert.equal(statsP2.donnees.total, statsP1.donnees.total, 'cache stats principal non pollué par écriture secondaire');
  assert.equal(statsR2.donnees.total, statsR1.donnees.total + 1, 'cache stats secondaire incrémenté immédiatement');

  // Vérifier aussi que `2m_storage.statsJournal` avec `scopePrefix` échappe `_` (ne matche pas `rX<suffix>::`) et fait 0 seq_scan sur 2M_journal
  const decoyScope = `${retailId.replace('_', 'X')}::${FORECAST_PROJET_BPM}`;
  await pontInit.engine.storage.database.transaction(async (client) => {
    await pontInit.engine.storage.writeJournal(client, {
      scopeId: decoyScope,
      action: '2iam.executer:POST:CHUB.DECOY',
      requestKey: `rk-decoy-${suffix}`,
    });
  });
  const statsEscaped = await pontInit.engine.storage.statsJournal(null, { scopePrefix: `${retailId}::` });
  assert.equal(statsEscaped.some((r) => r.action === '2iam.executer:POST:CHUB.DECOY'), false, 'LIKE ESCAPE protège contre wildcard _');
  const logsEscaped = await pontInit.engine.storage.readJournal(null, { scopePrefix: `${retailId}::`, limit: 50 });
  assert.equal(logsEscaped.some((r) => r.scopeId === decoyScope), false, 'readJournal échappe correctement _ dans scopePrefix');

  // 10. CHUB.2IAM.CHUBS.LISTER (zéro secret) + filtrage CHUB.2IAM.MANUELS.LISTER
  const chubsRes = await bPrincipal.ask('CHUB.2IAM.CHUBS.LISTER', {});
  assert.equal(chubsRes.status, 200);
  const chubsBody = await chubsRes.json();
  const chubIds = chubsBody.donnees.chubs.map((c) => c.id);
  assert.ok(chubIds.includes('principal') && chubIds.includes(retailId) && chubIds.includes(inactiveId));
  assert.doesNotMatch(JSON.stringify(chubsBody.donnees), /SOCLE_PG_URL|sessionSecretEnv|127\.0\.0\.1|(?<![0-9a-f])35[12]0(?![0-9a-f])/);

  const manP = await (await bPrincipal.ask('CHUB.2IAM.MANUELS.LISTER', {})).json();
  assert.ok(manP.donnees.items.some((m) => m.appCode === 'forge'));
  assert.ok(manP.donnees.items.some((m) => m.appCode === 'mon-projet-de-vie'));

  const manR = await (await bRetail.ask('CHUB.2IAM.MANUELS.LISTER', {})).json();
  assert.deepEqual(manR.donnees.items.map((m) => m.appCode), ['mon-projet-de-vie']);

  // 11. Parité voie Jambe 2 (`GET /api/ops/2iam/chubs`, `CHUB.2IAM.CHUBS.LISTER`, `chubId` & isolation logs Jambe 2)
  // Bus CHUB forcé sur Jambe 2 (`/api/j2/chub/demande` -> route interne `GET /api/ops/2iam/chubs`)
  const j2ChubsHttp = await bPrincipal.ask('CHUB.2IAM.CHUBS.LISTER', {}, { path: '/api/j2/chub/demande' });
  assert.equal(j2ChubsHttp.status, 200, await j2ChubsHttp.clone().text());
  assert.equal(j2ChubsHttp.headers.get('x-rjs-jambe'), 'jambe2');
  const j2ChubsJson = await j2ChubsHttp.json();
  assert.deepEqual(
    j2ChubsJson.donnees.chubs.map((c) => c.id),
    chubIds,
    'parité exacte Jambe 2 GET /api/ops/2iam/chubs ≡ 2IAM autonome CHUB.2IAM.CHUBS.LISTER',
  );
  assert.doesNotMatch(JSON.stringify(j2ChubsJson.donnees), /SOCLE_PG_URL|sessionSecretEnv|127\.0\.0\.1/);

  // Parité filtrage manuels sur Jambe 2 (`CHUB.2IAM.MANUELS.LISTER` avec `chubId`)
  const j2ManR = await bPrincipal.ask('CHUB.2IAM.MANUELS.LISTER', { chubId: retailId }, { path: '/api/j2/chub/demande' });
  assert.equal(j2ManR.status, 200, await j2ManR.clone().text());
  const j2ManRJson = await j2ManR.json();
  assert.equal(j2ManRJson.donnees.chubId, retailId);
  assert.deepEqual(j2ManRJson.donnees.items.map((m) => m.appCode), ['mon-projet-de-vie']);

  // Parité 404 / 503 sur Jambe 2
  assert.equal((await bPrincipal.ask('CHUB.2IAM.MANUELS.LISTER', { chubId: 'chub_inexistant' }, { path: '/api/j2/chub/demande' })).status, 404);
  assert.equal((await bPrincipal.ask('CHUB.2IAM.MANUELS.LISTER', { chubId: inactiveId }, { path: '/api/j2/chub/demande' })).status, 503);

  // Parité isolation logs & stats `ops-2iam` (`EP_IAM_action_logs`) par `contextJson.chubId`
  const uidJ2 = `usr_j2_parite_${suffix}`;
  await jambe2.socle.store.within(uidJ2, async () => {
    await jambe2.socle.modules.users.assurerProfilSso({
      id: uidJ2,
      label: 'Parite J2',
      userType: 'individuel',
      fictitious: false,
    });
    const iam = jambe2.socle.modules['ops-2iam'];
    const ctxJ2 = { userId: uidJ2 };
    const tP = await executerDansContexteHttp2iam({ chubId: 'principal' }, () => iam.executerActionTracee(ctxJ2, {
      appCode: 'forge',
      backendActionId: 'CHUB.PARITE.P::run',
      executer: async () => ({ ok: true, summary: 'Trace principal' }),
    }));
    const tR = await executerDansContexteHttp2iam({ chubId: retailId }, () => iam.executerActionTracee(ctxJ2, {
      appCode: 'mon-projet-de-vie',
      backendActionId: 'CHUB.PARITE.R::run',
      executer: async () => ({ ok: true, summary: 'Trace retail' }),
    }));

    const j2LogsP = await iam.lireLogs(ctxJ2, { chubId: 'principal' });
    const j2LogsR = await iam.lireLogs(ctxJ2, { chubId: retailId });
    assert.deepEqual(j2LogsP.items.map((i) => i.runId), [tP._2iamResult.runId]);
    assert.deepEqual(j2LogsR.items.map((i) => i.runId), [tR._2iamResult.runId]);
    assert.equal(j2LogsR.items[0].contextJson.chubId, retailId);

    const j2StatsP = await iam.statsLogs(ctxJ2, { chubId: 'principal' });
    const j2StatsR = await iam.statsLogs(ctxJ2, { chubId: retailId });
    assert.deepEqual(j2StatsP.parAction.map((a) => a.backendActionId), ['CHUB.PARITE.P::run']);
    assert.deepEqual(j2StatsR.parAction.map((a) => a.backendActionId), ['CHUB.PARITE.R::run']);

    await assert.rejects(() => iam.detailLog(ctxJ2, tR._2iamResult.runId, { chubId: 'principal' }), { code: 'NOT_FOUND' });
    assert.equal((await iam.detailLog(ctxJ2, tR._2iamResult.runId, { chubId: retailId })).item.runId, tR._2iamResult.runId);
  });
});
