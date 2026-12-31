// Tests du bus d'exécution CHUB (`GET /api/chub/catalogue` et `POST /api/chub/demande`) :
// bijection 100 % avec les 82 routes BPM N3, projection Classe 1 / Classe 4, idempotence, sécurité et erreurs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { DEMANDES_MIDDLEWARES_EXPLOITATION_N2, filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES } from '../src/produit/chub-interfaces.mjs';
import { demandesDesApplications } from './helpers/applications.mjs';
import { auditerChub, scannerCodeFrontChub } from '../../scripts/controle-chub.mjs';
import { fixerJour } from './helpers/jour-fixe.mjs';

async function startTestServer(t, { authMode = 'local' } = {}) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const moteurs = {};
  const modulesExp = filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation ?? []);
  if (modulesExp.length) {
    const { program: schemaProgram } = schemasExploitationDe(essai.schema);
    const racine = new URL(essai.url);
    racine.searchParams.delete('options');
    moteurs.exploitation = await createSocle({ pgUrl: racine.href, schema: schemaProgram, modules: modulesExp });
  }
  const handler = createHttpHandler(socle, { authMode, moteurs });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    for (const m of Object.values(moteurs)) await m.close();
    await socle.close();
    await essai.supprimer();
  });
  return { socle, base };
}

test('CHUB Bus · bijection intégrale catalogue (145 demandes du socle + demandes auto-inscrites des applications N3)', async (t) => {
  const { socle, base } = await startTestServer(t);
  const mpvMod = socle.registry.modules.get('mon-projet-de-vie');
  const mpvRoutes = socle.routesOf(mpvMod).map(([m, p]) => `${m} ${p}`).sort();
  const catalogueMpv = CHUB_CATALOGUE.filter((e) => e.acteur === 'mon-projet-de-vie').map((e) => `${e.methode} ${e.route}`).sort();

  assert.equal(mpvRoutes.length, 91, 'Mon projet de vie (N3) expose 91 routes');
  assert.deepEqual(catalogueMpv, mpvRoutes, 'chaque route Mon projet de vie (N3) correspond à exactement une demande CHUB');
  assert.equal(CHUB_CATALOGUE.length, 145 + DEMANDES_MIDDLEWARES_EXPLOITATION_N2.length + demandesDesApplications);

  const res = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.CATALOGUE.LIRE' }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()).donnees;
  assert.equal(body.protocole, '1.0.0');
  assert.equal(body.total, CHUB_CATALOGUE.length);
  assert.deepEqual(body.parTransport, Object.fromEntries(['json', 'flux', 'telechargement'].map((sorte) => [sorte, CHUB_CATALOGUE.filter((d) => (d.transport ?? 'json') === sorte).length])));
  assert.equal(body.parTransport.flux, 1);
  assert.ok(body.demandes.every((d) => d.disponible === true), 'toutes les demandes CHUB doivent être câblées');
});

test('CHUB Bus · exécution bout-en-bout via POST /api/chub/demande (interface, setup, écriture, lectures, séparation Classe 1 / Classe 4)', async (t) => {
  fixerJour(t, '2026-12-10'); // Un mouvement de décembre est refusé une fois le mois passé et pas encore clôturé.
  const { base } = await startTestServer(t);
  const call = (payload, userId = null) => fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(userId ? { 'x-user-id': userId } : {}) },
    body: JSON.stringify(payload),
  });

  // 1. Résolution & configuration d'interface via le bus CHUB (mon-projet-de-vie = id 2 standard, famille = id 3).
  const r1 = await call({ demande: 'CHUB.INTERFACE.RESOUDRE' });
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.equal(b1.demande, 'CHUB.INTERFACE.RESOUDRE');
  assert.equal(b1.donnees.activeId, 2);

  const rCfg = await call({ demande: 'CHUB.INTERFACE.CONFIGURER', entree: { value: 3 }, contexte: { expectedRevision: 0 } });
  assert.equal(rCfg.status, 200);
  const r1bis = await (await call({ demande: 'CHUB.INTERFACE.RESOUDRE' })).json();
  assert.equal(r1bis.donnees.activeId, 3);
  assert.equal(r1bis.donnees.active, 'famille');

  // 2. Création d'un profil utilisateur avec composition BPM + cycle actif via CHUB.PROFILS.CREER.
  const userRes = await call({
    demande: 'CHUB.PROFILS.CREER',
    entree: {
      label: 'Test CHUB',
      userType: 'individuel',
      openingStock: 5000,
      objective: 25000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'chub-user-1' },
  });
  assert.equal(userRes.status, 201);
  const { userId } = (await userRes.json()).donnees;

  // 3. Lecture du tableau de bord BPM via CHUB.PILOTAGE.TABLEAU_BORD.LIRE (Classe 1 + Classe 4 + U1 effet=lecture).
  const rDash = await call({ demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE' }, userId);
  assert.equal(rDash.status, 200);
  assert.equal(rDash.headers.get('x-chub-effect'), 'lecture');
  assert.equal(rDash.headers.get('x-chub-written'), '0');
  const bDash = await rDash.json();
  assert.equal(bDash.protocole, '1.0.0');
  assert.equal(bDash.acteur, 'mon-projet-de-vie');
  assert.equal(bDash.effet, 'lecture');
  assert.equal(bDash.pilotage['4d'].ecritureEffective, false);
  assert.equal(bDash.demande, 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE');
  assert.ok(bDash.donnees.figures, 'dashboard renvoie les figures');
  assert.ok(bDash.vueUtilisateur && typeof bDash.vueUtilisateur === 'object', 'flux Classe 1 présent');
  assert.ok(bDash.pilotage && typeof bDash.pilotage === 'object', 'flux Classe 4 présent');

  // 3b. Aperçu sans écriture (U1 effet=apercu, x-chub-written=0).
  const rPrev = await call({
    demande: 'CHUB.MOUVEMENTS.APERCU.SIMULER',
    entree: { direction: 'charge', label: 'Aperçu CHUB', amount: 60, date: '2026-12-10', costCenterRef: 'std:divers', status: 'planned' },
  }, userId);
  assert.equal(rPrev.status, 200);
  assert.equal(rPrev.headers.get('x-chub-effect'), 'apercu');
  assert.equal(rPrev.headers.get('x-chub-written'), '0');
  const bPrev = await rPrev.json();
  assert.equal(bPrev.effet, 'apercu');
  assert.equal(bPrev.pilotage['4d'].ecritureEffective, false);

  // 4. Création idempotente d'une opération via CHUB.ENTREE.CREER + rejeu idempotent + lecture détail par paramètre de chemin.
  const opPayload = {
    demande: 'CHUB.ENTREE.CREER',
    entree: { direction: 'charge', label: 'Courses CHUB', amount: 42.5, date: '2026-12-10', costCenterRef: 'std:divers', status: 'realized' },
    contexte: { requestKey: 'chub-op-1' },
  };
  const rOp = await call(opPayload, userId);
  assert.equal(rOp.status, 201);
  assert.equal(rOp.headers.get('x-chub-effect'), 'mutation');
  assert.equal(rOp.headers.get('x-chub-written'), '1');
  const bOp = await rOp.json();
  assert.equal(bOp.effet, 'mutation');
  assert.equal(bOp.pilotage['4d'].ecritureEffective, true);
  const opId = bOp.donnees?.operation?.id ?? bOp.donnees?.id;
  assert.ok(opId, 'identifiant de l’opération créée renvoyé');

  // Rejeu idempotent avec même requestKey → 200 et x-chub-written=0 (aucune seconde écriture).
  const rOpReplay = await call(opPayload, userId);
  assert.equal(rOpReplay.status, 200);
  assert.equal(rOpReplay.headers.get('x-chub-written'), '0');
  const bOpReplay = await rOpReplay.json();
  assert.equal(bOpReplay.pilotage['4d'].ecritureEffective, false);

  const rLine = await call({ demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL', entree: { id: opId } }, userId);
  assert.equal(rLine.status, 200);
  const bLine = await rLine.json();
  assert.equal(bLine.donnees.line?.label ?? bLine.donnees.label, 'Courses CHUB');

  // 5. Validation & erreurs : demande inconnue (404), paramètre de chemin manquant (400).
  const r404 = await call({ demande: 'CHUB.INCONNUE.TEST' }, userId);
  assert.equal(r404.status, 404);
  const r400 = await call({ demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL', entree: {} }, userId);
  assert.equal(r400.status, 400);
});

test('CHUB Bus · garde de sécurité identique aux routes directes en authMode=required', async (t) => {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'test-secret-chub-bus-32-chars-ok';
  t.after(() => {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });
  const { base } = await startTestServer(t, { authMode: 'required' });

  // Demande publique CHUB.INTERFACE.RESOUDRE passe sans connexion.
  const pub = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.INTERFACE.RESOUDRE' }),
  });
  assert.equal(pub.status, 200);

  // Toute demande métier ou inconnue sans connexion est bloquée en 401 AUTH_REQUIRED.
  for (const demande of ['CHUB.PILOTAGE.TABLEAU_BORD.LIRE', 'CHUB.INTERFACE.CONFIGURER', 'CHUB.INCONNUE']) {
    const blocked = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ demande }),
    });
    assert.equal(blocked.status, 401, `${demande} doit exiger l'authentification`);
  }
});

test('CHUB · garde-fou statique controle:chub sans anomalie et test négatif Porte #2', async () => {
  const bilan = await auditerChub();
  assert.equal(bilan.interfaces, CHUB_INTERFACES.length);
  assert.equal(bilan.catalogue, CHUB_CATALOGUE.length);
  assert.equal(bilan.moduleRoutes, 129 + DEMANDES_MIDDLEWARES_EXPLOITATION_N2.length + demandesDesApplications);
  assert.equal(bilan.httpRoutes, 14);
  assert.equal(bilan.routesParApplication['mon-projet-de-vie'], 91);
  assert.equal(Object.values(bilan.routesParApplication).reduce((a, b) => a + b, 0), demandesDesApplications);
  assert.ok(bilan.fichiersFrontScannes > 500);
  assert.deepEqual(bilan.anomalies, []);

  // Test négatif Porte #2 : toute réintroduction d'un appel hors CHUB dans web/src/app/** est immédiatement bloquée.
  const violations = scannerCodeFrontChub([
    { path: 'web/src/app/mon-projet-de-vie/fuite-http.ts', content: `import { HttpClient } from '@angular/common/http';\nconst url = '/api/mon-projet-de-vie/summary';` },
    { path: 'web/src/app/mon-projet-de-vie/fuite-fetch.ts', content: `export const x = () => fetch('/api/mon-projet-de-vie/meteo');` },
    { path: 'web/src/app/mon-projet-de-vie/fuite-sse.ts', content: `const s = new EventSource('/api/changes');` },
    { path: 'web/src/app/mon-projet-de-vie/fuite-xhr.ts', content: `const r = new XMLHttpRequest();` },
    { path: 'web/src/app/mon-projet-de-vie/fuite-template.html', content: `<a href="/api/om/csv/test.csv">Exporter</a>` },
    // Les commentaires et les fichiers à l'intérieur de web/src/app/chub/ ne doivent pas déclencher de faux positif.
    { path: 'web/src/app/mon-projet-de-vie/propre.ts', content: `// Exemple historique : GET /api/mon-projet-de-vie/summary\nexport const ok = 42;` },
    { path: 'web/src/app/chub/interne.ts', content: `import { HttpClient } from '@angular/common/http';\nconst u = '/api/chub/demande';` },
  ]);
  assert.ok(violations.some((v) => v.includes('fuite-http.ts') && v.includes('HttpClient')));
  assert.ok(violations.some((v) => v.includes('fuite-http.ts') && v.includes('/api/')));
  assert.ok(violations.some((v) => v.includes('fuite-fetch.ts') && v.includes('fetch()')));
  assert.ok(violations.some((v) => v.includes('fuite-sse.ts') && v.includes('EventSource')));
  assert.ok(violations.some((v) => v.includes('fuite-xhr.ts') && v.includes('XMLHttpRequest')));
  assert.ok(violations.some((v) => v.includes('fuite-template.html') && v.includes('/api/')));
  assert.ok(!violations.some((v) => v.includes('propre.ts') || v.includes('chub/interne.ts')));
});
