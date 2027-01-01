// Tests exhaustifs Lot 2 (Tome 10 P1 + P2) :
//   - P1.1 Parité HTTP / CHUB (GET /api/users en authMode=required, ciblage partition admin SEC-07)
//   - P1.2 Les 3 transports CHUB (JSON + Auth/Set-Cookie, SSE GET /api/chub/flux, binaire POST /api/chub/telecharger)
//   - P1.3 U2 (séparation stricte entree/contexte, projection contextuelle interfaces[].code & capAlerts)
//   - P1.4 U3 (CHUB.CYCLE.OUVRIR, CHUB.CLOTURE.DECIDER révision, CHUB.PROJET.DEPASSEMENTS.FACTURER idempotent),
//          U4 (jeton explicite rétablissement échéance écartée), U5 (expectedRevisions multi-objets homogène).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { fixerJour } from './helpers/jour-fixe.mjs';

async function startServer(t, { authMode = 'local' } = {}) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });
  const chub = (payload, { userId = null, cookie = null, endpoint = '/api/chub/demande' } = {}) => fetch(`${base}${endpoint}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(userId ? { 'x-user-id': userId } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(payload),
  });
  return { socle, base, chub };
}

function cookiePair(res) {
  const raw = res.headers.get('set-cookie');
  return raw ? raw.split(';')[0] : null;
}

test('CHUB P1.1 + P1.2 · Auth/Session via CHUB (Set-Cookie), parité GET /api/users, SEC-07 targetUserId, SSE /api/chub/flux et téléchargements CSV/ZIP', async (t) => {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'test-secret-lot2-chub-integral-32ch';
  t.after(() => {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });
  const { socle, base, chub } = await startServer(t, { authMode: 'required' });

  // 1. Etat session public + inscription Alice via CHUB (Set-Cookie + rejeu idempotent).
  const st0 = await chub({ demande: 'CHUB.SESSION.ETAT.LIRE' });
  assert.equal(st0.status, 200);
  assert.equal(st0.headers.get('x-chub-written'), '0');
  assert.equal((await st0.json()).donnees.user, null);

  const regPayload = {
    demande: 'CHUB.SESSION.INSCRIRE',
    entree: {
      email: 'alice@example.test',
      password: 'MotDePasseSolide!2026',
      label: 'Alice',
      userType: 'individuel',
      openingStock: 4000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'reg-alice-chub-01' },
  };
  const rReg = await chub(regPayload);
  assert.equal(rReg.status, 201);
  assert.equal(rReg.headers.get('x-chub-written'), '1');
  const aliceCookie = cookiePair(rReg);
  assert.ok(aliceCookie && aliceCookie.includes('='), 'Set-Cookie posé par CHUB.SESSION.INSCRIRE');
  const aliceId = (await rReg.json()).donnees.userId;

  // Rejeu idempotent de l'inscription → 200, x-chub-written=0.
  const rRegReplay = await chub(regPayload);
  assert.equal(rRegReplay.status, 200);
  assert.equal(rRegReplay.headers.get('x-chub-written'), '0');

  // Inscription Bob (non-admin).
  const rBob = await chub({
    demande: 'CHUB.SESSION.INSCRIRE',
    entree: {
      email: 'bob@example.test',
      password: 'MotDePasseBob!2026',
      label: 'Bob',
      userType: 'individuel',
      openingStock: 1000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'reg-bob-chub-0001' },
  });
  assert.equal(rBob.status, 201);
  const bobCookie = cookiePair(rBob);
  const bobId = (await rBob.json()).donnees.userId;

  // Promouvoir Alice en admin pour vérifier SEC-07 & runtime.
  await socle.store.within(aliceId, async () => {
    await socle.om.command('promoteAdminTest', { userId: aliceId }, {}, (tx) => {
      const cred = socle.om.list(tx.draft, 'credential', (c) => c.userId === aliceId)[0];
      socle.om.update(tx, cred, { role: 'admin' });
      return { ok: true };
    });
  });

  // 2. Parité GET /api/users en authMode=required : Bob ne voit QUE son propre profil via CHUB.PROFILS.LISTER.
  const rUsersBob = await chub({ demande: 'CHUB.PROFILS.LISTER' }, { cookie: bobCookie });
  assert.equal(rUsersBob.status, 200);
  const bUsersBob = await rUsersBob.json();
  assert.equal(bUsersBob.donnees.length, 1);
  assert.equal(bUsersBob.donnees[0].id, bobId);

  // 3. SEC-07 : Bob (non-admin) ne peut pas cibler la partition d'Alice (403) ; Alice (admin) le peut sur /api/om/* et journal.
  const rBobOm = await chub({ demande: 'CHUB.OM.OBJETS.LISTER', contexte: { targetUserId: aliceId } }, { cookie: bobCookie });
  assert.equal(rBobOm.status, 403);

  const rBobTargetWrongRoute = await chub({ demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', contexte: { targetUserId: aliceId } }, { cookie: bobCookie });
  assert.equal(rBobTargetWrongRoute.status, 403);

  const rAliceOmBob = await chub({ demande: 'CHUB.OM.OBJETS.LISTER', contexte: { targetUserId: bobId } }, { cookie: aliceCookie });
  assert.equal(rAliceOmBob.status, 200);
  const bOmBob = await rAliceOmBob.json();
  const omRows = Array.isArray(bOmBob.donnees) ? bOmBob.donnees : (bOmBob.donnees.objects ?? bOmBob.donnees.items ?? []);
  assert.ok(omRows.some((x) => x.id === bobId), 'admin cible la partition de Bob via contexte.targetUserId');

  const rAliceUnknownTarget = await chub({ demande: 'CHUB.OM.OBJETS.LISTER', contexte: { targetUserId: 'usr_inexistant' } }, { cookie: aliceCookie });
  assert.equal(rAliceUnknownTarget.status, 404);

  // 4. Runtime admin & catalogue via CHUB.
  const rRuntimeBob = await chub({ demande: 'CHUB.ADMIN.RUNTIME.LIRE' }, { cookie: bobCookie });
  assert.equal(rRuntimeBob.status, 403);
  const rRuntimeAlice = await chub({ demande: 'CHUB.ADMIN.RUNTIME.LIRE' }, { cookie: aliceCookie });
  assert.equal(rRuntimeAlice.status, 200);
  assert.equal((await rRuntimeAlice.json()).donnees.status, 'ok');

  const rCat = await chub({ demande: 'CHUB.CATALOGUE.LIRE' }, { cookie: bobCookie });
  assert.equal(rCat.status, 200);
  assert.equal((await rCat.json()).donnees.total, CHUB_CATALOGUE.length);

  // 5. Transport binaire POST /api/chub/telecharger (CSV & ZIP) + rejet sur /demande.
  const rWrongTransportZip = await chub({ demande: 'CHUB.OM.EXPORT.ZIP' }, { cookie: aliceCookie });
  assert.equal(rWrongTransportZip.status, 400);

  const rZipBob = await chub({ demande: 'CHUB.OM.EXPORT.ZIP' }, { cookie: bobCookie, endpoint: '/api/chub/telecharger' });
  assert.equal(rZipBob.status, 403);

  const rZipAlice = await chub({ demande: 'CHUB.OM.EXPORT.ZIP', contexte: { targetUserId: bobId } }, { cookie: aliceCookie, endpoint: '/api/chub/telecharger' });
  assert.equal(rZipAlice.status, 200);
  assert.equal(rZipAlice.headers.get('content-type'), 'application/zip');
  assert.equal(rZipAlice.headers.get('x-chub-demande'), 'CHUB.OM.EXPORT.ZIP');
  assert.equal(rZipAlice.headers.get('x-chub-effect'), 'telechargement');
  assert.equal(rZipAlice.headers.get('x-chub-written'), '0');
  const zipBytes = new Uint8Array(await rZipAlice.arrayBuffer());
  assert.equal(zipBytes[0], 0x50, 'signature ZIP P');
  assert.equal(zipBytes[1], 0x4b, 'signature ZIP K');

  const rCsvList = await chub({ demande: 'CHUB.OM.CSV.LISTER' }, { cookie: aliceCookie });
  const csvFiles = (await rCsvList.json()).donnees;
  assert.ok(Array.isArray(csvFiles) && csvFiles.length > 0);
  const firstCsv = typeof csvFiles[0] === 'string' ? csvFiles[0] : csvFiles[0].file;
  const rCsvDl = await chub({ demande: 'CHUB.OM.EXPORT.CSV', entree: { file: firstCsv } }, { cookie: aliceCookie, endpoint: '/api/chub/telecharger' });
  assert.equal(rCsvDl.status, 200);
  assert.match(rCsvDl.headers.get('content-type') ?? '', /^text\/csv/);

  // 6. Transport SSE GET /api/chub/flux : refus 401 sans session, event: ready + event: change avec session.
  const rFluxAnon = await fetch(`${base}/api/chub/flux`);
  assert.equal(rFluxAnon.status, 401);

  const rWrongTransportFlux = await chub({ demande: 'CHUB.TEMPS_REEL.ABONNER' }, { cookie: bobCookie });
  assert.equal(rWrongTransportFlux.status, 400);

  const ac = new AbortController();
  const rFlux = await fetch(`${base}/api/chub/flux`, { headers: { cookie: bobCookie }, signal: ac.signal });
  assert.equal(rFlux.status, 200);
  assert.match(rFlux.headers.get('content-type') ?? '', /^text\/event-stream/);
  const reader = rFlux.body.getReader();
  const decoder = new TextDecoder();
  let streamText = '';
  // Lire l'événement ready initial.
  while (!streamText.includes('event: ready')) {
    const { value, done } = await reader.read();
    if (done) break;
    streamText += decoder.decode(value, { stream: true });
  }
  assert.ok(streamText.includes('event: ready'), 'flux SSE CHUB émet event: ready');

  // Déclencher une écriture via CHUB et vérifier la réception de event: change sur /api/chub/flux.
  const rMut = await chub({
    demande: 'CHUB.ENTREE.CREER',
    entree: { direction: 'charge', label: 'Achat SSE', amount: 15, date: '2026-12-12', costCenterRef: 'std:divers', status: 'realized' },
    contexte: { requestKey: 'sse-chub-op-0001' },
  }, { cookie: bobCookie });
  assert.equal(rMut.status, 201);
  while (!streamText.includes('event: change')) {
    const { value, done } = await reader.read();
    if (done) break;
    streamText += decoder.decode(value, { stream: true });
  }
  assert.ok(streamText.includes('event: change'), 'flux SSE CHUB diffuse event: change');
  ac.abort();

  // 7. Déconnexion & reconnexion via CHUB.SESSION.{DECONNECTER,CONNECTER}.
  const rLogout = await chub({ demande: 'CHUB.SESSION.DECONNECTER' }, { cookie: bobCookie });
  assert.equal(rLogout.status, 200);
  const rAfterLogout = await chub({ demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE' }, { cookie: bobCookie });
  assert.equal(rAfterLogout.status, 401, 'jeton révoqué après CHUB.SESSION.DECONNECTER');

  const rLogin = await chub({
    demande: 'CHUB.SESSION.CONNECTER',
    entree: { email: 'bob@example.test', password: 'MotDePasseBob!2026' },
  });
  assert.equal(rLogin.status, 200);
  const bobCookie2 = cookiePair(rLogin);
  assert.ok(bobCookie2);
  const rAfterLogin = await chub({ demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE' }, { cookie: bobCookie2 });
  assert.equal(rAfterLogin.status, 200);
});

test('CHUB P1.3 (U2) · séparation stricte entree/contexte et projection contextuelle (interfaces[].code, capAlerts, AA)', async (t) => {
  fixerJour(t, '2026-12-10'); // Un mouvement de décembre est refusé une fois le mois passé et pas encore clôturé.
  const { chub } = await startServer(t);
  const rUser = await chub({
    demande: 'CHUB.PROFILS.CREER',
    entree: { label: 'U2 Test', userType: 'individuel', openingStock: 2000, anchorDay: 1, cycleStartDate: '2026-12-01' },
    contexte: { requestKey: 'u2-user-create-1' },
  });
  assert.equal(rUser.status, 201);
  const { userId } = (await rUser.json()).donnees;

  // 1. Rejet doublon entree + contexte.
  const rDup = await chub({
    demande: 'CHUB.ENTREE.CREER',
    entree: { direction: 'charge', label: 'Doublon', amount: 10, date: '2026-12-10', costCenterRef: 'std:divers', requestKey: 'dup-key-123456' },
    contexte: { requestKey: 'dup-key-123456' },
  }, { userId });
  assert.equal(rDup.status, 400);
  const bDup = await rDup.json();
  assert.equal(bDup.error.code, 'VALIDATION');
  assert.equal(bDup.error.details.conflict, 'entree_contexte');

  // 2. Rejet clé métier placée dans contexte.
  const rBadCtx = await chub({
    demande: 'CHUB.ENTREE.CREER',
    entree: { direction: 'charge', label: 'X', amount: 10, date: '2026-12-10', costCenterRef: 'std:divers' },
    contexte: { amount: 999 },
  }, { userId });
  assert.equal(rBadCtx.status, 400);

  // 3. Projection contextuelle CHUB.INTERFACE.RESOUDRE : `interfaces[].code` reste en Classe 1 (pas en 4f !).
  const rIf = await chub({ demande: 'CHUB.INTERFACE.RESOUDRE' });
  assert.equal(rIf.status, 200);
  const bIf = await rIf.json();
  assert.ok(Array.isArray(bIf.vueUtilisateur.interfaces) && bIf.vueUtilisateur.interfaces.length >= 2);
  assert.equal(bIf.vueUtilisateur.interfaces[0].code, 'mon-projet-de-vie', 'interfaces[].code conservé en Classe 1');
  assert.equal(bIf.pilotage['4f']?.interfaces, undefined, 'interfaces[].code ne pollue plus 4f DiagnosticErreur');

  // 4. Projection contextuelle capAlerts : présent à la fois en Classe 1 (affichage) et en 4f (diagnostic) sur CHUB.ENTREE.CREER.
  const rCreer = await chub({
    demande: 'CHUB.ENTREE.CREER',
    entree: { direction: 'charge', label: 'Test alerte', amount: 50, date: '2026-12-10', costCenterRef: 'std:divers', status: 'planned' },
    contexte: { requestKey: 'u2-capalerts-op1' },
  }, { userId });
  assert.equal(rCreer.status, 201);
  const bCreer = await rCreer.json();
  assert.ok(Array.isArray(bCreer.vueUtilisateur.capAlerts), 'capAlerts accessible en Classe 1');
  assert.ok(Array.isArray(bCreer.pilotage['4f'].capAlerts), 'capAlerts conservé en 4f');
});

test('CHUB P1.4 (U3, U4, U5) · clôture décidée avec révision, facturation idempotente, rétablissement U4 et expectedRevisions U5', async (t) => {
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-20';
  t.after(() => {
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  });
  const { chub } = await startServer(t);

  // Créer un utilisateur pendant novembre 2026 (cycle ouvert), créer la récurrence + le dépassement, puis avancer au 20/12.
  process.env.SOCLE_TODAY = '2026-11-15';
  const rUser = await chub({
    demande: 'CHUB.PROFILS.CREER',
    entree: { label: 'U345 Test', userType: 'individuel', openingStock: 5000, objective: 20000, anchorDay: 1, cycleStartDate: '2026-11-01' },
    contexte: { requestKey: 'u345-user-00001' },
  });
  assert.equal(rUser.status, 201);
  const { userId } = (await rUser.json()).donnees;

  // --- U3a : CHUB.CYCLE.OUVRIR est idempotent par état ---
  const rOpen1 = await chub({ demande: 'CHUB.CYCLE.OUVRIR' }, { userId });
  assert.equal(rOpen1.status, 200);
  const rOpen2 = await chub({ demande: 'CHUB.CYCLE.OUVRIR' }, { userId });
  assert.equal(rOpen2.status, 200);
  assert.equal(rOpen2.headers.get('x-chub-written'), '0');
  assert.equal((await rOpen2.json()).donnees.opened, 0);

  // --- U4 : écarter une échéance récurrente puis rétablir avec jeton explicite (operationId + expectedRevision) ---
  const rRec = await chub({
    demande: 'CHUB.ENTREE.CREER',
    entree: {
      direction: 'charge',
      label: 'Abonnement Fibre',
      amount: 35,
      cadence: 'monthly',
      firstDate: '2026-11-10',
      costCenterRef: 'std:logement',
    },
    contexte: { requestKey: 'u4-rec-create-01' },
  }, { userId });
  assert.equal(rRec.status, 201);
  const recId = (await rRec.json()).donnees.recurrence.id;

  const rSkip = await chub({
    demande: 'CHUB.RECURRENCE.ECARTER_ECHEANCE',
    entree: { recurrenceId: recId, occurrenceDate: '2026-12-10', reason: 'Offert ce mois-ci' },
    contexte: { requestKey: 'u4-skip-occ-0001' },
  }, { userId });
  assert.equal(rSkip.status, 201);

  const rDetail = await chub({
    demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL',
    entree: { id: `${recId}@2026-11-10` },
  }, { userId });
  assert.equal(rDetail.status, 200);
  const skippedItem = (await rDetail.json()).donnees.skipped.find((s) => s.occurrenceDate === '2026-12-10');
  assert.ok(skippedItem?.operationId, 'U4 : skipped expose operationId');
  assert.equal(skippedItem.recurrenceId, recId, 'U4 : skipped expose recurrenceId');
  assert.equal(skippedItem.operationRevision, skippedItem.revision, 'U4 : skipped expose operationRevision');

  // Mauvais operationId → 409 STALE_VERSION.
  const rBadOpId = await chub({
    demande: 'CHUB.RECURRENCE.RETABLIR_ECHEANCE',
    entree: { recurrenceId: recId, occurrenceDate: '2026-12-10', operationId: 'op_mauvais' },
    contexte: { expectedRevision: skippedItem.operationRevision },
  }, { userId });
  assert.equal(rBadOpId.status, 409);

  // Rétablissement avec jeton complet valide → 200.
  const rRestore = await chub({
    demande: 'CHUB.RECURRENCE.RETABLIR_ECHEANCE',
    entree: { recurrenceId: recId, occurrenceDate: '2026-12-10', operationId: skippedItem.operationId },
    contexte: { expectedRevision: skippedItem.operationRevision },
  }, { userId });
  assert.equal(rRestore.status, 200);
  assert.equal((await rRestore.json()).donnees.operation.status, 'planned');

  // Avancer au 20 décembre 2026 : novembre 2026 passe en phase to_close.
  process.env.SOCLE_TODAY = '2026-12-20';

  // --- U3b : CHUB.CLOTURE.DECIDER exige expectedRevision et rejette la concurrence (409 STALE_VERSION) ---
  const rJourney = await chub({ demande: 'CHUB.CLOTURE.PARCOURS.LIRE' }, { userId });
  assert.equal(rJourney.status, 200);
  const jData = (await rJourney.json()).donnees;
  assert.equal(jData.phase, 'to_close');
  assert.ok(jData.cycleLinkId && Number.isInteger(jData.cycleRevision), 'U3 : parcours expose cycleLinkId et cycleRevision');
  const openPoint = jData.points.find((p) => !p.blocking && p.state !== 'closed');
  assert.ok(openPoint, 'au moins un point non bloquant ouvert en novembre');

  // Sans expectedRevision → 400 VALIDATION via CHUB.
  const rDecNoRev = await chub({
    demande: 'CHUB.CLOTURE.DECIDER',
    entree: { periodKey: '2026-11', defer: { pointId: openPoint.id, toPeriodKey: jData.targets[0].key } },
  }, { userId });
  assert.equal(rDecNoRev.status, 400);

  // Avec révision fraîche → 200 et révision incrémentée.
  const rDecOk = await chub({
    demande: 'CHUB.CLOTURE.DECIDER',
    entree: { periodKey: '2026-11', defer: { pointId: openPoint.id, toPeriodKey: jData.targets[0].key } },
    contexte: { expectedRevision: jData.cycleRevision },
  }, { userId });
  assert.equal(rDecOk.status, 200);
  const jAfter = (await rDecOk.json()).donnees;
  assert.equal(jAfter.cycleRevision, jData.cycleRevision + 1);

  // Rejeu avec l'ancienne révision → 409 STALE_VERSION.
  const rDecStale = await chub({
    demande: 'CHUB.CLOTURE.DECIDER',
    entree: { periodKey: '2026-11', defer: { pointId: openPoint.id, toPeriodKey: null } },
    contexte: { expectedRevision: jData.cycleRevision },
  }, { userId });
  assert.equal(rDecStale.status, 409);

  // --- U5 : CHUB.VISION.MODIFIER avec contexte.expectedRevisions homogène ---
  const rSetup = await chub({ demande: 'CHUB.DEMARRAGE.PROFIL.LIRE' }, { userId });
  const setup = (await rSetup.json()).donnees;
  const compId = (await (await chub({ demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE' }, { userId })).json()).donnees.composition.id;
  const compRev = setup.principal.revision;
  const patId = setup.principal.patrimoine.id;
  const patRev = setup.principal.patrimoine.revision;

  // Révision patrimoine périmée dans expectedRevisions → 409 STALE_VERSION.
  const rVisStale = await chub({
    demande: 'CHUB.VISION.MODIFIER',
    entree: { savingsTarget: 300, wealthTarget: { objective: 30000 } },
    contexte: { expectedRevisions: { [compId]: compRev, [patId]: patRev + 99 } },
  }, { userId });
  assert.equal(rVisStale.status, 409);

  // Révisions exactes dans expectedRevisions (sans wealthTarget.expectedRevision !) → 200.
  const rVisOk = await chub({
    demande: 'CHUB.VISION.MODIFIER',
    entree: { savingsTarget: 300, wealthTarget: { objective: 30000 } },
    contexte: { expectedRevisions: { [compId]: compRev, [patId]: patRev } },
  }, { userId });
  assert.equal(rVisOk.status, 200);
  assert.equal((await rVisOk.json()).donnees.vision.savingsTargetCents, 30000);
  const setupAfter = (await (await chub({ demande: 'CHUB.DEMARRAGE.PROFIL.LIRE' }, { userId })).json()).donnees;
  assert.equal(setupAfter.principal.patrimoine.objectiveCents, 3000000);

  // --- U5 (decideTaskBudget avec expectedRevisions) + U3c (CHUB.PROJET.DEPASSEMENTS.FACTURER idempotent) ---
  const rProj = await chub({
    demande: 'CHUB.PROJETS.CREER',
    entree: { title: 'Cuisine U35', amount: 1000, fundingSource: 'cycle' },
    contexte: { requestKey: 'u35-proj-create1' },
  }, { userId });
  assert.equal(rProj.status, 201);
  const pData = (await rProj.json()).donnees;
  const budgetId = pData.budgetId;
  const coreProjectId = pData.coreProjectId;

  const rTask = await chub({
    demande: 'CHUB.TACHES.CREER',
    entree: { projectId: coreProjectId, title: 'Peinture' },
    contexte: { requestKey: 'u35-task-create1' },
  }, { userId });
  assert.equal(rTask.status, 201);
  const taskId = (await rTask.json()).donnees.taskId;

  const rReq = await chub({
    demande: 'CHUB.TACHE.BUDGET.DEMANDER',
    entree: { budgetId, taskId, amount: 400 },
    contexte: { requestKey: 'u35-tbreq-00001' },
  }, { userId });
  assert.equal(rReq.status, 201);
  const reqObj = (await rReq.json()).donnees.request;
  const pDetail = (await (await chub({ demande: 'CHUB.PROJETS.DETAIL.LIRE', entree: { coreProjectId } }, { userId })).json()).donnees;
  const budgetRev = pDetail.budget.revision;

  // Mauvaise révision budget dans expectedRevisions → 409.
  const rDecideStale = await chub({
    demande: 'CHUB.TACHE.BUDGET.DECIDER',
    entree: { requestId: reqObj.id, decision: 'approve' },
    contexte: { expectedRevisions: { [reqObj.id]: reqObj.revision, [budgetId]: budgetRev + 5 } },
  }, { userId });
  assert.equal(rDecideStale.status, 409);

  // Révisions exactes dans expectedRevisions (sans expectedBudgetRevision !) → 200.
  const rDecideOk = await chub({
    demande: 'CHUB.TACHE.BUDGET.DECIDER',
    entree: { requestId: reqObj.id, decision: 'approve' },
    contexte: { expectedRevisions: { [reqObj.id]: reqObj.revision, [budgetId]: budgetRev } },
  }, { userId });
  assert.equal(rDecideOk.status, 200);

  // Demande & autorisation d'un dépassement en novembre, puis facturation idempotente en décembre.
  process.env.SOCLE_TODAY = '2026-11-15';
  const rOvr = await chub({
    demande: 'CHUB.PROJET.DEPASSEMENT.DEMANDER',
    entree: { budgetId, taskId, reason: 'ventilation', amount: 200, approve: true },
    contexte: { requestKey: 'u3c-overrun-0001' },
  }, { userId });
  assert.equal(rOvr.status, 201);

  process.env.SOCLE_TODAY = '2026-12-20';
  // Sans requestKey → 400 VALIDATION via CHUB.
  const rBillNoKey = await chub({ demande: 'CHUB.PROJET.DEPASSEMENTS.FACTURER', entree: { budgetId } }, { userId });
  assert.equal(rBillNoKey.status, 400);

  // 1re facturation avec requestKey → 201, x-chub-written=1, enveloppe passe de 1 000 € à 1 200 €.
  const billPayload = {
    demande: 'CHUB.PROJET.DEPASSEMENTS.FACTURER',
    entree: { budgetId },
    contexte: { requestKey: 'u3c-bill-over-01' },
  };
  const rBill1 = await chub(billPayload, { userId });
  assert.equal(rBill1.status, 201);
  assert.equal(rBill1.headers.get('x-chub-written'), '1');
  const bBill1 = await rBill1.json();
  assert.equal(bBill1.donnees.replayed, false);
  assert.equal(bBill1.donnees.projects[0].allocationCents, 120000);

  // Rejeu exact avec même requestKey → 200, x-chub-written=0, replayed=true, enveloppe toujours 1 200 € (0 double facturation !).
  const rBill2 = await chub(billPayload, { userId });
  assert.equal(rBill2.status, 200);
  assert.equal(rBill2.headers.get('x-chub-written'), '0');
  const bBill2 = await rBill2.json();
  assert.equal(bBill2.donnees.replayed, true);
  assert.equal(bBill2.donnees.projects[0].allocationCents, 120000);
});
