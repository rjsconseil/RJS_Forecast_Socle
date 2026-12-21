// Jalon F3 — Middleware transverse `financement` (N2, zone FN_), lectures `fn*`, extensions `financementTargets`
// et `financementPeriod`, et routes HTTP `/api/financement/*`.
// Preuve de découplage total : financement complet d'un objet générique HORS PROJET (`targetType: 'equipment'`)
// sans impliquer `core`, `budget`, `patrimoine` ni `bpm`, puis vérification HTTP en mode `authMode: 'required'`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { makeSocle, key, sqlEssai } from './helpers.mjs';

async function withClock(ymd, fn) {
  const prev = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = ymd;
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prev;
  }
}

async function startServer(socle, options = {}) {
  const handler = createHttpHandler(socle, options);
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  return {
    base,
    async request(method, path, { body, cookie, headers = {} } = {}) {
      const h = { ...headers };
      if (cookie) h.cookie = cookie;
      if (body !== undefined) h['content-type'] = 'application/json';
      const res = await fetch(`${base}${path}`, {
        method,
        headers: h,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const raw = await res.text();
      return {
        status: res.status,
        cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null,
        body: raw ? JSON.parse(raw) : null,
      };
    },
    async close() {
      await handler.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('FN_ F3 · financement générique de bout en bout d’un objet hors projet (equipment) via extensions, sans core/budget/bpm', async (t) => {
  const events = [];
  const equipmentPlugin = {
    id: 'equipmentDemo',
    label: 'Équipements (plugin de preuve F3)',
    level: 3,
    dependsOn: ['users', 'financement'],
    extensions: {
      financementTargets: () => ({
        equipment: {
          label: 'Équipement matériel',
          resolveTarget: (_state, _userId, envelopeId) => ({ targetType: 'equipment', label: `Atelier (${envelopeId})` }),
          syncEnvelope: (_tx, env) => events.push({ hook: 'syncEnvelope', id: env.id, amountCents: env.amountCents, status: env.status }),
          onRequestApproved: (_tx, env, req) => events.push({ hook: 'onRequestApproved', envelopeId: env.id, requestId: req.id, requesterId: req.requesterId, amountCents: req.amountCents }),
          onReturnTriggered: (_tx, env, ret) => {
            events.push({ hook: 'onReturnTriggered', envelopeId: env.id, returnId: ret.id, amountCents: ret.amountCents });
            return { createdEntryType: 'equipmentCredit', createdEntryId: `cred_${ret.sourceId}`, effects: [{ kind: 'credit', amountCents: ret.amountCents }] };
          },
          onEnvelopeAbandoned: (_tx, env, preview) => events.push({ hook: 'onEnvelopeAbandoned', envelopeId: env.id, releasedCents: preview.releasedCents }),
          onEnvelopeClosed: (_tx, env) => events.push({ hook: 'onEnvelopeClosed', envelopeId: env.id }),
        },
      }),
      financementPeriod: (_state, _userId, ymd) => ({
        key: ymd.slice(0, 7),
        start: `${ymd.slice(0, 7)}-01`,
        end: `${ymd.slice(0, 7)}-28`,
      }),
    },
    setup() { return {}; },
  };

  const { socle, pgUrl } = await makeSocle({ modules: [...SOCLE_MODULES, equipmentPlugin] });
  t.after(() => socle.close());

  const { userId } = await socle.modules.users.createUser({
    requestKey: key(),
    label: 'Nora',
    openingStock: 0,
    openingDate: '2026-10-01',
  });
  const ctx = { userId };
  const fn = socle.modules.financement;

  // 1. Catalogue des cibles enregistrées via extension `financementTargets`.
  const targets = fn.listTargets();
  assert.ok(targets.some((x) => x.targetType === 'equipment' && x.capabilities.syncEnvelope && x.capabilities.onRequestApproved));

  await withClock('2026-11-10', async () => {
    // 2. Création d'enveloppe générique hors projet : 0 € refusé, puis création hors régime → attribution → modification.
    await assert.rejects(
      fn.createEnvelope(ctx, { requestKey: key(), targetType: 'equipment', amount: 0 }),
      (err) => err.code === 'FORBIDDEN_BY_RULE',
    );

    const rkEnv = key();
    const created = await fn.createEnvelope(ctx, {
      requestKey: rkEnv,
      targetType: 'equipment',
      funderType: 'treasury',
      funderId: 'tr_atelier',
      fundingSource: 'cycle',
      taskFundingRequired: true,
      essential: true,
    });
    assert.equal(created.replayed, false);
    assert.equal(created.envelope.targetType, 'equipment');
    assert.equal(created.envelope.status, 'active');
    assert.equal(created.figures.regime, false);
    assert.equal(created.figures.state, 'unallocated');
    assert.equal(created.target.label, `Atelier (${created.envelope.id})`);
    assert.equal(events.at(-1).hook, 'syncEnvelope');

    // Idempotence de création.
    const replayed = await fn.createEnvelope(ctx, {
      requestKey: rkEnv,
      targetType: 'equipment',
      funderType: 'treasury',
      funderId: 'tr_atelier',
      fundingSource: 'cycle',
      taskFundingRequired: true,
      essential: true,
    });
    assert.equal(replayed.replayed, true);
    assert.equal(replayed.envelope.id, created.envelope.id);

    const envId = created.envelope.id;

    // Demande de dépassement refusée tant que l'enveloppe est hors régime.
    await assert.rejects(
      fn.createOverrun(ctx, envId, { requestKey: key(), reason: 'ventilation', amount: 100 }),
      (err) => err.code === 'FORBIDDEN_BY_RULE',
    );

    // Attribution initiale de 1 000 € + bascule en mode time-spent (taux 45 €/h).
    const allocated = await fn.updateEnvelope(ctx, envId, {
      expectedRevision: created.envelope.revision,
      amount: 1000,
      taskCostMode: 'time-spent',
      hourlyRate: 45,
      fundingSource: 'patrimoine',
    });
    assert.equal(allocated.written, true);
    assert.equal(allocated.figures.regime, true);
    assert.equal(allocated.figures.allocationCents, 100000);
    assert.equal(allocated.figures.ceilingCents, 100000);
    assert.equal(allocated.figures.fundingSource, 'patrimoine');
    assert.equal(allocated.figures.taskCost.mode, 'time-spent');
    assert.equal(allocated.figures.taskCost.hourlyRateCents, 4500);
    assert.equal(allocated.figures.state, 'ok');

    // Mise à jour identique → unchanged (`written: false`, révision inchangée).
    const noop = await fn.updateEnvelope(ctx, envId, {
      expectedRevision: allocated.envelope.revision,
      amount: 1000,
      fundingSource: 'patrimoine',
    });
    assert.equal(noop.written, false);
    assert.equal(noop.envelope.revision, allocated.envelope.revision);

    // 3. Demande sous le plafond (400 € ≤ 1 000 €) → approbation directe + hook `onRequestApproved`.
    const rSmall = await fn.createRequest(ctx, envId, {
      requestKey: key(),
      requesterType: 'component',
      requesterId: 'cmp_moteur',
      amount: 400,
      reason: 'Achat moteur',
    });
    assert.equal(rSmall.request.status, 'pending');

    // Double demande ouverte pour le même demandeur → refusée.
    await assert.rejects(
      fn.createRequest(ctx, envId, { requestKey: key(), requesterType: 'component', requesterId: 'cmp_moteur', amount: 100 }),
      (err) => err.code === 'UNIQUENESS_VIOLATION',
    );

    const dSmall = await fn.decideRequest(ctx, rSmall.request.id, {
      expectedRevision: rSmall.request.revision,
      expectedEnvelopeRevision: allocated.envelope.revision,
      decision: 'approve',
    });
    assert.equal(dSmall.request.status, 'approved');
    assert.equal(dSmall.overrun, null);
    assert.ok(events.some((e) => e.hook === 'onRequestApproved' && e.requesterId === 'cmp_moteur' && e.amountCents === 40000));

    // 4. Demande au-delà du plafond (1 250 € > 1 000 €) → passage en `awaiting-life` + dépassement `pending` de 250 €
    //    (calculé par SQL `PROC_FN_ventilations` !), puis autorisation → approbation automatique + `financementPeriod`.
    const rBig = await fn.createRequest(ctx, envId, {
      requestKey: key(),
      requesterType: 'component',
      requesterId: 'cmp_chassis',
      amount: 1250,
      note: 'Châssis renforcé',
    });
    const dBig = await fn.decideRequest(ctx, rBig.request.id, {
      expectedRevision: rBig.request.revision,
      decision: 'approve',
    });
    assert.equal(dBig.request.status, 'awaiting-life');
    assert.ok(dBig.overrun);
    assert.equal(dBig.overrun.status, 'pending');
    assert.equal(dBig.overrun.amountCents, 25000, 'manque exact calculé par PROC_FN_ventilations (1250 - 1000 = 250 €)');
    assert.equal(dBig.overrun.requestId, rBig.request.id);

    // Un second dépassement pending sur la même enveloppe est refusé.
    await assert.rejects(
      fn.createOverrun(ctx, envId, { requestKey: key(), reason: 'reglement', amount: 50 }),
      (err) => err.code === 'UNIQUENESS_VIOLATION',
    );

    // Approbation du dépassement : date de facturation 2026-11-28 (via `financementPeriod`), demande liée approuvée.
    const dOvr = await fn.decideOverrun(ctx, dBig.overrun.id, {
      expectedRevision: dBig.overrun.revision,
      decision: 'approve',
    });
    assert.equal(dOvr.overrun.status, 'approved');
    assert.equal(dOvr.overrun.billingDate, '2026-11-28');
    assert.equal(dOvr.overrun.periodKey, '2026-11');
    assert.equal(dOvr.request.status, 'approved');
    assert.equal(dOvr.notice, null);

    // Lecture enveloppe : déficit actif, plafond = 1 250 €, prochaine facturation = 2026-11-28.
    const duringDeficit = await socle.store.within(ctx.userId, () => fn.readEnvelope(ctx, envId), { screens: '/api/financement' });
    assert.equal(duringDeficit.figures.state, 'deficit');
    assert.equal(duringDeficit.figures.deficit, true);
    assert.equal(duringDeficit.figures.approvedOverrunCents, 25000);
    assert.equal(duringDeficit.figures.ceilingCents, 125000);
    assert.equal(duringDeficit.figures.nextBillingDate, '2026-11-28');

    // Facturation avant la date d'échéance (10 nov < 28 nov) → refusée avec `nextBillingDate`.
    await assert.rejects(
      fn.billOverruns(ctx, { envelopeId: envId }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details.nextBillingDate === '2026-11-28',
    );

    // Clôture refusée tant qu'un dépassement accordé reste non facturé.
    await assert.rejects(
      fn.closeEnvelope(ctx, envId, { expectedRevision: duringDeficit.envelope.revision }),
      (err) => err.code === 'FORBIDDEN_BY_RULE',
    );

    // 5. Retours financés : création → annulation (`cancelledAt`) → réactivation → déclenchement via adaptateur.
    const ret1 = await fn.setReturn(ctx, envId, {
      expectedRevision: duringDeficit.envelope.revision,
      sourceType: 'component',
      sourceId: 'cmp_moteur',
      label: 'Revente ancien moteur',
      amount: 180,
      cadence: 'once',
    });
    assert.equal(ret1.returnItem.amountCents, 18000);
    assert.equal(ret1.returnItem.active, true);
    assert.equal(ret1.returnItem.triggered, false);

    // Retrait logique (sans DELETE OM) puis réactivation sur la même ligne unique.
    const retCancel = await fn.setReturn(ctx, envId, {
      expectedRevision: duringDeficit.envelope.revision,
      sourceType: 'component',
      sourceId: 'cmp_moteur',
      amount: null,
    });
    assert.equal(retCancel.returnItem.active, false);
    assert.equal(retCancel.returnItem.id, ret1.returnItem.id);

    const retReactivated = await fn.setReturn(ctx, envId, {
      expectedRevision: duringDeficit.envelope.revision,
      sourceType: 'component',
      sourceId: 'cmp_moteur',
      label: 'Revente ancien moteur (révisée)',
      amount: 220,
      cadence: 'once',
    });
    assert.equal(retReactivated.returnItem.id, ret1.returnItem.id);
    assert.equal(retReactivated.returnItem.active, true);
    assert.equal(retReactivated.returnItem.amountCents, 22000);

    // Déclenchement via `onReturnTriggered` de l'adaptateur `equipment`.
    const trig = await fn.triggerReturn(ctx, retReactivated.returnItem.id, {
      expectedRevision: retReactivated.returnItem.revision,
    });
    assert.equal(trig.returnItem.triggered, true);
    assert.equal(trig.returnItem.createdEntryType, 'equipmentCredit');
    assert.equal(trig.returnItem.createdEntryId, 'cred_cmp_moteur');
    assert.deepEqual(trig.effects, [{ kind: 'credit', amountCents: 22000 }]);

    // Impossible de modifier ou retirer un retour déjà déclenché.
    await assert.rejects(
      fn.setReturn(ctx, envId, {
        expectedRevision: duringDeficit.envelope.revision,
        sourceType: 'component',
        sourceId: 'cmp_moteur',
        amount: null,
      }),
      (err) => err.code === 'FORBIDDEN_BY_RULE',
    );

    // Second retour non déclenché (sera annulé proprement lors de l'abandon).
    const ret2 = await fn.setReturn(ctx, envId, {
      expectedRevision: duringDeficit.envelope.revision,
      sourceType: 'component',
      sourceId: 'cmp_chassis',
      label: 'Reprise ferraille',
      amount: 50,
      cadence: 'once',
    });
    assert.equal(ret2.returnItem.active, true);
  });

  // 6. À la fin de période (2026-11-28) : facturation du dépassement (1 000 € → 1 250 € via SQL `allocationAfterBillingCents`).
  await withClock('2026-11-28', async () => {
    const envs = await socle.store.within(ctx.userId, () => fn.listEnvelopes(ctx, { targetType: 'equipment' }), { screens: '/api/financement' });
    assert.equal(envs.length, 1);
    const envId = envs[0].envelope.id;

    const billed = await fn.billOverruns(ctx, { envelopeId: envId });
    assert.deepEqual(billed.envelopeIds, [envId]);
    assert.equal(billed.billedIds.length, 1);

    const afterBill = await socle.store.within(ctx.userId, () => fn.readEnvelope(ctx, envId), { screens: '/api/financement' });
    assert.equal(afterBill.envelope.amountCents, 125000);
    assert.equal(afterBill.figures.billedOverrunCents, 25000);
    assert.equal(afterBill.figures.approvedOverrunCents, 0);
    assert.equal(afterBill.figures.initialAllocationCents, 100000);
    assert.equal(afterBill.figures.state, 'ok');

    // Garde plancher : impossible de descendre l'enveloppe sous les dépassements déjà facturés (250 €).
    await assert.rejects(
      fn.updateEnvelope(ctx, envId, { expectedRevision: afterBill.envelope.revision, amount: 200 }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details.billedOverrunCents === 25000,
    );

    // 7. Abandon : ajoute un dépassement accordé + une demande ouverte, puis abandonne → plan SQL appliqué.
    await fn.createOverrun(ctx, envId, { requestKey: key(), reason: 'reglement', amount: 150, approve: true });
    await fn.createRequest(ctx, envId, { requestKey: key(), requesterType: 'component', requesterId: 'cmp_option', amount: 90 });
    const beforeAbandon = await socle.store.within(ctx.userId, () => fn.readEnvelope(ctx, envId), { screens: '/api/financement' });
    assert.equal(beforeAbandon.abandonPreview.cancelledOverrunCount, 1);
    assert.equal(beforeAbandon.abandonPreview.cancelledRequestCount, 1);
    assert.equal(beforeAbandon.abandonPreview.cancelledReturnCount, 1);
    assert.equal(beforeAbandon.abandonPreview.allocationAfterCents, 25000, 'enveloppe ramenée aux dépassements déjà facturés (250 €)');

    const abandoned = await fn.abandonEnvelope(ctx, envId, {
      expectedRevision: beforeAbandon.envelope.revision,
      reason: 'Projet matériel stoppé',
    });
    assert.equal(abandoned.envelope.status, 'abandoned');
    assert.equal(abandoned.envelope.amountCents, 25000);
    assert.equal(abandoned.figures.approvedOverrunCents, 0);
    assert.equal(abandoned.figures.returnsCount, 1, 'seul le retour déclenché reste actif');
    assert.ok(events.some((e) => e.hook === 'onEnvelopeAbandoned' && e.envelopeId === envId));

    // Écriture refusée tant que l'enveloppe est abandonnée.
    await assert.rejects(
      fn.updateEnvelope(ctx, envId, { expectedRevision: abandoned.envelope.revision, amount: 500 }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details.reason === 'abandoned',
    );

    // 8. Reprise puis clôture propre.
    const resumed = await fn.resumeEnvelope(ctx, envId, { expectedRevision: abandoned.envelope.revision });
    assert.equal(resumed.envelope.status, 'active');
    assert.equal(resumed.envelope.abandonedAt, null);

    const closed = await fn.closeEnvelope(ctx, envId, { expectedRevision: resumed.envelope.revision });
    assert.equal(closed.envelope.status, 'closed');
    assert.ok(events.some((e) => e.hook === 'onEnvelopeClosed' && e.envelopeId === envId));

    await assert.rejects(
      fn.updateEnvelope(ctx, envId, { expectedRevision: closed.envelope.revision, amount: 600 }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details.reason === 'closed',
    );
  });

  // 9. Intégrité globale OM (y compris FN-01) et PostgreSQL (0 orphelin, 100 % garanties validées).
  await socle.store.within(null, () => {
    const state = socle.stateOf(null);
    const checks = socle.inspector.checks(state);
    const fnCheck = checks.find((c) => c.rule === 'FN-01');
    assert.ok(fnCheck, 'règle FN-01 exécutée');
    assert.equal(fnCheck.result, 'passed', JSON.stringify(fnCheck.anomalies));
    const failed = checks.filter((c) => c.result === 'failed');
    assert.deepEqual(failed, [], 'aucun contrôle OM/module en échec');

    // Vues de debug & inspection OM de la zone Financement.
    const dbg = socle.inspector.exportDebug(state);
    assert.ok(dbg.views.enveloppes.length >= 1);
    assert.ok(dbg.views.depassementsEnveloppes.length >= 1);
    assert.ok(dbg.views.demandesEnveloppes.length >= 1);
    const envId = dbg.views.enveloppes[0].envelopeId;
    const inspected = socle.inspector.inspectObject(state, envId);
    assert.ok(inspected.overrunsCount >= 1);
    assert.ok(inspected.requestsCount >= 1);
    assert.ok(inspected.returnsCount >= 1);

    // Détection d'anomalies FN-01 sur un état cloné corrompu (statut incohérent + 2 pending overruns).
    const corrupted = structuredClone(state);
    corrupted.envelopes[envId].status = 'abandoned';
    corrupted.envelopes[envId].abandonedAt = null;
    const fnFail = socle.inspector.checks(corrupted).find((c) => c.rule === 'FN-01');
    assert.equal(fnFail.result, 'failed');
    assert.ok(fnFail.anomalies.length >= 1);
  });
  const nonValidees = await sqlEssai(pgUrl, 'SELECT * FROM "M_VIEW_garanties" WHERE NOT validee');
  assert.deepEqual(nonValidees, []);
  const orphelins = await sqlEssai(pgUrl, 'SELECT * FROM "M_VIEW_orphelins"');
  assert.deepEqual(orphelins, []);
});

test('FN_ F3 · routes HTTP /api/financement/* en mode authMode=required, isolation multi-utilisateurs et verrouillage optimiste', async (t) => {
  const { socle } = await makeSocle();
  const srv = await startServer(socle, { authMode: 'required' });
  t.after(async () => {
    await srv.close();
    await socle.close();
  });

  // 1. Sans session : 401 AUTH_REQUIRED.
  const anon = await srv.request('GET', '/api/financement/envelopes');
  assert.equal(anon.status, 401);
  assert.equal(anon.body.error.code, 'AUTH_REQUIRED');

  // 2. Inscription de deux utilisateurs distincts (Alice & Bob).
  const regAlice = await srv.request('POST', '/api/auth/register', {
    body: {
      requestKey: key(),
      label: 'Alice',
      email: 'alice.fn@test.local',
      password: 'Password!1234',
      openingStock: 0,
      openingDate: '2026-10-01',
    },
  });
  assert.equal(regAlice.status, 201);
  const cookieAlice = regAlice.cookie;

  const regBob = await srv.request('POST', '/api/auth/register', {
    body: {
      requestKey: key(),
      label: 'Bob',
      email: 'bob.fn@test.local',
      password: 'Password!1234',
      openingStock: 0,
      openingDate: '2026-10-01',
    },
  });
  assert.equal(regBob.status, 201);
  const cookieBob = regBob.cookie;

  // 3. Alice crée une enveloppe générique `vehicle`, la lit, crée demande + dépassement, refuse, modifie, clôture.
  const rk = key();
  const c1 = await srv.request('POST', '/api/financement/envelopes', {
    cookie: cookieAlice,
    body: { requestKey: rk, targetType: 'vehicle', amount: 2500, fundingSource: 'patrimoine' },
  });
  assert.equal(c1.status, 201);
  assert.equal(c1.body.replayed, false);
  const envId = c1.body.envelope.id;
  assert.equal(c1.body.figures.allocationCents, 250000);

  // Rejeu idempotent → 200 avec `replayed: true`.
  const c1Replay = await srv.request('POST', '/api/financement/envelopes', {
    cookie: cookieAlice,
    body: { requestKey: rk, targetType: 'vehicle', amount: 2500, fundingSource: 'patrimoine' },
  });
  assert.equal(c1Replay.status, 200);
  assert.equal(c1Replay.body.replayed, true);
  assert.equal(c1Replay.body.envelope.id, envId);

  // Liste filtrée par `targetType`.
  const listAlice = await srv.request('GET', '/api/financement/envelopes?targetType=vehicle', { cookie: cookieAlice });
  assert.equal(listAlice.status, 200);
  assert.equal(listAlice.body.length, 1);
  assert.equal(listAlice.body[0].envelope.id, envId);

  // 4. Isolation multi-utilisateurs : Bob ne voit pas l'enveloppe d'Alice (liste vide + 404 sur détail et écriture).
  const listBob = await srv.request('GET', '/api/financement/envelopes', { cookie: cookieBob });
  assert.equal(listBob.status, 200);
  assert.deepEqual(listBob.body, []);

  const readBob = await srv.request('GET', `/api/financement/envelopes/${envId}`, { cookie: cookieBob });
  assert.equal(readBob.status, 404);

  const putBob = await srv.request('PUT', `/api/financement/envelopes/${envId}`, {
    cookie: cookieBob,
    body: { expectedRevision: c1.body.envelope.revision, amount: 3000 },
  });
  assert.equal(putBob.status, 404);

  // 5. Verrouillage optimiste (STALE_VERSION → 409) puis mise à jour valide.
  const stale = await srv.request('PUT', `/api/financement/envelopes/${envId}`, {
    cookie: cookieAlice,
    body: { expectedRevision: 99, amount: 3000 },
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.code, 'STALE_VERSION');

  const updated = await srv.request('PUT', `/api/financement/envelopes/${envId}`, {
    cookie: cookieAlice,
    body: { expectedRevision: c1.body.envelope.revision, amount: 3000 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.figures.allocationCents, 300000);

  // 6. Demande + dépassement + refus + retour + abandon + reprise + clôture via HTTP.
  const reqRes = await srv.request('POST', `/api/financement/envelopes/${envId}/requests`, {
    cookie: cookieAlice,
    body: { requestKey: key(), requesterType: 'part', requesterId: 'p_pneus', amount: 3200 },
  });
  assert.equal(reqRes.status, 201);

  const decReq = await srv.request('POST', `/api/financement/requests/${reqRes.body.request.id}/decide`, {
    cookie: cookieAlice,
    body: { expectedRevision: reqRes.body.request.revision, decision: 'approve' },
  });
  assert.equal(decReq.status, 200);
  assert.equal(decReq.body.request.status, 'awaiting-life');
  assert.equal(decReq.body.overrun.amountCents, 20000);

  // Refus du dépassement → refuse automatiquement la demande liée.
  const decOvr = await srv.request('POST', `/api/financement/overruns/${decReq.body.overrun.id}/decide`, {
    cookie: cookieAlice,
    body: { expectedRevision: decReq.body.overrun.revision, decision: 'refuse' },
  });
  assert.equal(decOvr.status, 200);
  assert.equal(decOvr.body.overrun.status, 'refused');
  assert.equal(decOvr.body.request.status, 'refused');

  // Retour + déclenchement manuel via HTTP (sans adaptateur enregistré).
  const retRes = await srv.request('PUT', `/api/financement/envelopes/${envId}/returns`, {
    cookie: cookieAlice,
    body: { expectedRevision: updated.body.envelope.revision, sourceType: 'part', sourceId: 'p_pneus', label: 'Prime reprise', amount: 120, cadence: 'once' },
  });
  assert.equal(retRes.status, 200);
  const trigRes = await srv.request('POST', `/api/financement/returns/${retRes.body.returnItem.id}/trigger`, {
    cookie: cookieAlice,
    body: { expectedRevision: retRes.body.returnItem.revision, createdEntryType: 'externalIncome', createdEntryId: 'ext_99' },
  });
  assert.equal(trigRes.status, 200);
  assert.equal(trigRes.body.returnItem.createdEntryId, 'ext_99');

  // Abandon puis reprise puis clôture.
  const abRes = await srv.request('POST', `/api/financement/envelopes/${envId}/abandon`, {
    cookie: cookieAlice,
    body: { expectedRevision: updated.body.envelope.revision, reason: 'Changement de plan' },
  });
  assert.equal(abRes.status, 200);
  assert.equal(abRes.body.envelope.status, 'abandoned');

  const resRes = await srv.request('POST', `/api/financement/envelopes/${envId}/resume`, {
    cookie: cookieAlice,
    body: { expectedRevision: abRes.body.envelope.revision },
  });
  assert.equal(resRes.status, 200);
  assert.equal(resRes.body.envelope.status, 'active');

  const clRes = await srv.request('POST', `/api/financement/envelopes/${envId}/close`, {
    cookie: cookieAlice,
    body: { expectedRevision: resRes.body.envelope.revision },
  });
  assert.equal(clRes.status, 200);
  assert.equal(clRes.body.envelope.status, 'closed');

  // Cibles enregistrées accessibles en authentifié.
  const tgtRes = await srv.request('GET', '/api/financement/targets', { cookie: cookieAlice });
  assert.equal(tgtRes.status, 200);
  assert.ok(Array.isArray(tgtRes.body));
});
