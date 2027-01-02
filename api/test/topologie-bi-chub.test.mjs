// Preuve bout-en-bout PostgreSQL 17 de la Configuration Nominale V3.0 Bi-CHUB (RJSF-DA-00 · Mode C `bi-jambe`) :
//   1. Validation de la topologie déclarative JSON (`plateforme-topologie.json`) et règles de routage ;
//   2. Démarrage simultané de CHUB #1 (Jambe 1 pure : Moteur #1 + F_) et CHUB #2 (Jambe 2 pure : Moteur #2 + F_)
//      derrière la Façade Bi-CHUB (`scripts/site-server.mjs`), zéro doublon de Moteur #2 ;
//   3. SSO unique sans double connexion (`SOCLE_AUTH=required` + même cookie HMAC sur CHUB #1 et CHUB #2 + zéro secret copié) ;
//   4. Accès symétrique simultané sur l'unique Moteur de Financement `F_` (`F_VIEW_integrity = 0`) ;
//   5. Isolation de panne : arrêter CHUB #1 laisse CHUB #2 répondre 200 OK et `/healthz` signale la dégradation exacte ;
//   6. Mode Livraison Nue DSI (`modeLivraison: "nue"`) : 0 app métier démo montée sur CHUB #1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import {
  VERSION_PLATEFORME,
  chargerTopologie,
  resoudreJambeRequete,
  topologiePublique,
  validerTopologie,
} from '../../shared/exploitation/topologie-plateforme.mjs';
import { demarrerServeurJambe1 } from '../../scripts/serveur-jambe1.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { createSiteServer } from '../../scripts/site-server.mjs';

test('Topologie déclarative V3.0 : validation JSON, refus des conflits et résolution de routage Bi-CHUB', () => {
  const topo = chargerTopologie();
  assert.equal(topo.versionPlateforme, VERSION_PLATEFORME);
  assert.equal(topo.mode, 'bi-jambe');
  assert.equal(topo.jambe1.actif, true);
  assert.equal(topo.jambe2.actif, true);
  assert.equal(topo.financement.schema, 'Financement');

  // Rejet d'un conflit de port entre Jambe 1 et Jambe 2
  const conflit = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: 3410, url: 'http://127.0.0.1:3410' },
    jambe2: { actif: true, port: 3410, url: 'http://127.0.0.1:3410' },
  });
  assert.equal(conflit.ok, false);

  // Résolution des priorités de routage CHUB
  assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360', topologie: topo }).jambe, 'jambe2');
  assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.MCO.NUITS.LISTER', topologie: topo }).jambe, 'jambe2');
  assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.MPV.PROJET_DE_VIE.LIRE', topologie: topo }).jambe, 'jambe1');
  assert.equal(resoudreJambeRequete({ url: '/api/chub/catalogue', headers: { 'x-rjs-jambe': 'jambe2' }, topologie: topo }).jambe, 'jambe2');
  const rJ2 = resoudreJambeRequete({ url: '/api/j2/health', topologie: topo });
  assert.equal(rJ2.jambe, 'jambe2');
  assert.equal(rJ2.path, '/api/health');

  // Vue publique sans secret
  const pub = topologiePublique(topo);
  assert.equal(pub.biChubActif, true);
  assert.equal(pub.versionPlateforme, '3.0.0');
  assert.equal('pgUrlEnv' in pub.jambe2, false);
});

test('Configuration Nominale V3.0 Bi-CHUB sur PG 17 : 2 instances CHUB simultanées, SSO unique sans double connexion, F_ symétrique, isolation de panne & mode nue', async () => {
  const secretAvant = process.env.SOCLE_AUTH_SECRET;
  const authSecretTest = randomBytes(32).toString('hex');
  process.env.SOCLE_AUTH_SECRET = authSecretTest;

  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const racineUrl = new URL(base.url);
  racineUrl.searchParams.delete('options');

  let j1 = null;
  let j2 = null;
  let facade = null;
  let j1Nue = null;

  try {
    // 1. Démarrer simultanément CHUB #1 (Jambe 1 pure) et CHUB #2 (Jambe 2 pure) sur ports libres
    j1 = await demarrerServeurJambe1({
      pgUrl: base.url,
      schema: base.schema,
      port: 0,
      host: '127.0.0.1',
      authMode: 'required',
      modeLivraison: 'demo',
      silencieux: true,
    });
    j2 = await demarrerServeurJambe2({
      pgUrl: racineUrl.href,
      schema: schemaProgram,
      schemaJambe1: base.schema,
      port: 0,
      host: '127.0.0.1',
      authMode: 'required',
      ssoActif: true,
      silencieux: true,
    });

    // Étanchéité stricte des deux instances CHUB : 0 doublon de Moteur #2 sur CHUB #1, BPM et l’équipe repris sur CHUB #2
    const modsJ1 = j1.socle.registry.describe().map((m) => m.id);
    const modsJ2 = j2.socle.registry.describe().map((m) => m.id);
    assert.ok(modsJ1.includes('mon-projet-de-vie'), 'CHUB #1 en mode demo porte les apps Jambe 1');
    assert.ok(!modsJ1.includes('ops-etats-outils'), 'CHUB #1 ne monte jamais le Pool N2 #1');
    assert.ok(!modsJ1.includes('ops-mco'), 'CHUB #1 ne monte jamais l’ordonnanceur MCO');
    assert.ok(modsJ2.includes('ops-etats-outils'), 'CHUB #2 monte le Pool N2 #1');
    assert.ok(modsJ2.includes('programme'), 'CHUB #2 monte Pilotage Programme');
    assert.ok(modsJ2.includes('mon-projet-de-vie') && modsJ2.includes('budget'), 'CHUB #2 monte sa propre copie de BPM, reprise par Programme');
    assert.ok(!modsJ2.includes('financer'), 'CHUB #2 ne monte pas les autres applications de la Jambe 1');

    // 2. Monter la Façade Bi-CHUB (`createSiteServer({ topologie })`) pointant sur les 2 instances CHUB
    const { ok, topologie } = validerTopologie({
      mode: 'bi-jambe',
      jambe1: { actif: true, port: j1.port, url: j1.url, schema: base.schema, modeLivraison: 'demo' },
      jambe2: { actif: true, port: j2.port, url: j2.url, schemaProgram, schemaOperations: 'Operations' },
    });
    assert.equal(ok, true);

    facade = createSiteServer({ topologie });
    await new Promise((res) => facade.listen(0, '127.0.0.1', res));
    const facadeUrl = `http://127.0.0.1:${facade.address().port}`;

    // 3. Vérifier GET /api/topologie et GET /healthz consolidé (200 OK, 2/2 jambes saines)
    const topoRes = await fetch(`${facadeUrl}/api/topologie`);
    assert.equal(topoRes.status, 200);
    const topoBody = await topoRes.json();
    assert.equal(topoBody.versionPlateforme, '3.0.0');
    assert.equal(topoBody.biChubActif, true);

    const hzRes = await fetch(`${facadeUrl}/healthz`);
    assert.equal(hzRes.status, 200);
    const hz = await hzRes.json();
    assert.equal(hz.status, 'ok');
    assert.equal(hz.jambe1.ok, true);
    assert.equal(hz.jambe2.ok, true);
    assert.equal(hz.financement.schema, 'Financement');

    // 4. SSO unique (`SOCLE_AUTH=required`) : inscription sur CHUB #1 → même cookie accepté sans reconnexion sur CHUB #2 !
    const email = `sso-v2-${Date.now()}@rjs-forecast.local`;
    const regRes = await fetch(`${facadeUrl}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: facadeUrl },
      body: JSON.stringify({
        demande: 'CHUB.SESSION.INSCRIRE',
        entree: { label: 'Architecte V2', userType: 'individuel', openingStock: 0, email, password: 'Password-V2-Sso-2026!', requestKey: `reg-v2-${Date.now()}` },
      }),
    });
    assert.ok(regRes.status === 200 || regRes.status === 201, `Inscription via façade Bi-CHUB réussie sur CHUB #1 (reçu ${regRes.status})`);
    assert.equal(regRes.headers.get('x-rjs-jambe'), 'jambe1');
    const setCookie = regRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('rjs_session='), 'Cookie HMAC HttpOnly émis par CHUB #1');
    const cookie = setCookie.split(';')[0];
    const regPayload = await regRes.json();
    const userId = regPayload?.donnees?.userId ?? regPayload?.userId;
    assert.ok(userId, 'userId retourné par CHUB #1');

    // Appel Jambe 1 via façade (CHUB #1) avec le cookie unique
    const j1Call = await fetch(`${facadeUrl}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: facadeUrl, cookie },
      body: JSON.stringify({ demande: 'CHUB.SESSION.ETAT.LIRE' }),
    });
    assert.equal(j1Call.status, 200);
    assert.equal(j1Call.headers.get('x-rjs-jambe'), 'jambe1');

    // Appel Jambe 2 via façade (CHUB #2) avec EXACTEMENT LE MÊME COOKIE (zéro double connexion !)
    const j2Call = await fetch(`${facadeUrl}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: facadeUrl, cookie },
      body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360' }),
    });
    const j2Body = await j2Call.text();
    assert.equal(j2Call.status, 200, `CHUB #2 accepte immédiatement le cookie HMAC émis par CHUB #1 via projection SSO zéro-secret (reçu ${j2Call.status} : ${j2Body})`);
    assert.equal(j2Call.headers.get('x-rjs-jambe'), 'jambe2');
    assert.equal(j2Call.headers.get('x-rjs-chub-id'), 'chub-jambe2');

    // Vérifier qu'AUCUN hash mot de passe n'a été copié dans "Program"."SY_credentials"
    const ident = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const credJ2 = await j2.socle.store.engine.pool.query(
      `SELECT auth FROM ${ident(schemaProgram)}."SY_credentials" WHERE user_id = $1`,
      [userId],
    );
    assert.equal(credJ2.rows.length, 1);
    assert.deepEqual(credJ2.rows[0].auth, { ssoOnly: true }, 'Projection SSO strictement zéro-secret');

    // Vérifier le multiplexage SSE Bi-CHUB (en-tête x-rjs-bi-chub-sse: jambe1,jambe2)
    const sseCtrl = new AbortController();
    const sseRes = await fetch(`${facadeUrl}/api/chub/flux`, {
      headers: { cookie },
      signal: sseCtrl.signal,
    });
    assert.equal(sseRes.status, 200);
    assert.equal(sseRes.headers.get('x-rjs-bi-chub-sse'), 'jambe1,jambe2');
    sseCtrl.abort();

    // 5. Symétrie sur l'unique Moteur de Financement F_ (`F_VIEW_integrity = 0`)
    const schemaFinancement = schemaFinancementDe(base.schema);
    const finCheck = await j2.socle.store.engine.pool.query(
      `SELECT COUNT(*)::int AS n FROM ${ident(schemaFinancement)}."F_VIEW_integrity"`,
    );
    assert.equal(finCheck.rows[0].n, 0, 'Intégrité du schéma unique "Financement" à 0 anomalie');

    // 6. Isolation de panne : couper CHUB #1 ne fait PAS tomber CHUB #2 !
    await j1.close();
    j1 = null;

    const hzDeg = await fetch(`${facadeUrl}/healthz`);
    assert.equal(hzDeg.status, 503);
    const hzDegBody = await hzDeg.json();
    assert.equal(hzDegBody.status, 'degraded');
    assert.equal(hzDegBody.jambe1.ok, false);
    assert.equal(hzDegBody.jambe2.ok, true);

    const j2StillAlive = await fetch(`${facadeUrl}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: facadeUrl, cookie },
      body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE' }),
    });
    assert.equal(j2StillAlive.status, 200, 'CHUB #2 reste 100 % disponible même lorsque CHUB #1 est arrêté');

    // 7. Mode Livraison Nue DSI (`modeLivraison: "nue"`) : 0 app métier démo montée sur CHUB #1
    j1Nue = await demarrerServeurJambe1({
      pgUrl: base.url,
      schema: base.schema,
      port: 0,
      host: '127.0.0.1',
      authMode: 'local',
      modeLivraison: 'nue',
      silencieux: true,
    });
    const modsNue = j1Nue.socle.registry.describe().map((m) => m.id);
    assert.equal(modsNue.length, 11, 'La Jambe 1 nue embarque exactement les 11 modules N0–N2 standards');
    assert.ok(!modsNue.includes('mon-projet-de-vie'), 'Zéro app démo en livraison nue');
    assert.ok(!modsNue.includes('famille'), 'Zéro app démo en livraison nue');
    assert.ok(!modsNue.includes('financer'), 'Zéro app démo en livraison nue');
  } finally {
    if (j1Nue) await j1Nue.close();
    if (facade) await new Promise((r) => facade.close(() => r()));
    if (j2) await j2.close();
    if (j1) await j1.close();
    await base.supprimer();
    if (secretAvant === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = secretAvant;
  }
});
