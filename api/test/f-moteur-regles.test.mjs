// Moteur de Financement seul : les règles qu'une enveloppe peut suivre, les sources multiples, l'enveloppe d'un groupe, les écritures
// simultanées, et le contrôle qui retrouve une donnée que les règles ne permettent pas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cle, ouvrirMoteur } from './f-moteur-outils.mjs';

const ctx = { userId: 'nora' };

test('Les réglages donnent leurs règles aux enveloppes : départ à zéro, plusieurs dépassements en attente, dépassement acquis tout de suite, argent rendu à l’arrêt', async (t) => {
  const { engine } = await ouvrirMoteur(t, {});
  const { envelopes, decisions, lifecycle, storage, calculations: { changeSetting } } = engine;
  const ouvrir = (input = {}) => envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', ...input });
  const ordinaire = await ouvrir({ amount: 100 });
  for (const [reglage, value] of [
    ['envelopes.allowZeroAllocation', true], ['decisions.allowMultiplePendingOverruns', true], ['decisions.overrunBillingMode', 'none'],
    ['lifecycle.releaseOnInactive', true], ['allocation.reservationMode', 'covered'],
  ]) await changeSetting(ctx, reglage, { value });

  const vide = await ouvrir({ amount: 0 });
  assert.deepEqual([vide.figures.regime, vide.figures.ceilingCents, vide.figures.state], [true, 0, 'ok']);
  const { id } = vide.envelope;
  assert.equal((await ouvrir()).figures.regime, false, 'sans montant du tout, elle attend toujours le sien');

  // Deux dépassements attendent ensemble ici, jamais sur l'enveloppe ouverte avant le réglage.
  const demander = (enveloppe, amount, plus) => decisions.createOverrun(ctx, enveloppe, { requestKey: cle(), reason: 'enveloppe', amount, ...plus });
  const un = await demander(id, 40);
  await demander(id, 25);
  await demander(ordinaire.envelope.id, 5);
  await assert.rejects(demander(ordinaire.envelope.id, 6), (err) => err.code === 'UNIQUENESS_VIOLATION' && /5,00/.test(err.message));

  // Accordé, il agrandit aussitôt l'enveloppe : rien à facturer, et la santé reste bonne.
  const accord = await decisions.decideOverrun(ctx, un.overrun.id, { expectedRevision: 1, decision: 'approve' });
  assert.deepEqual([accord.overrun.status, accord.overrun.billingDate, accord.overrun.periodKey], ['approved', null, null]);
  const { figures } = await envelopes.readEnvelope(ctx, id);
  assert.deepEqual([figures.ceilingCents, figures.state, figures.deficit, figures.nextBillingDate], [4000, 'ok', false, null]);
  await assert.rejects(decisions.billOverruns(ctx, { envelopeId: id }), { code: 'FORBIDDEN_BY_RULE' });

  // Réserve « couverte » : une part dépassée réserve ce qui y est payé. Arrêtée, l'enveloppe ne garde que ce qui est payé ; reprise, tout revient.
  await storage.feed(ctx, { into: 'links', rows: [{ envelope_id: id, container_id: 'compte' }] });
  await storage.feed(ctx, { into: 'items', rows: [{ envelope_id: id, item_type: 'poste', item_id: 'p', share_cents: 1000 }] });
  await storage.feed(ctx, { into: 'movements', rows: [{ id: 'm', container_id: 'compte', item_type: 'poste', item_id: 'p', direction: 'charge', amount_cents: 1500, planned_amount_cents: 1500, imputation_date: '2026-11-10', effective_date: '2026-11-10', settled: true }] });
  const reserve = (await envelopes.readEnvelope(ctx, id)).figures;
  assert.deepEqual([reserve.sharesCents, reserve.availableCents], [1500, 2500]);
  const liberee = await lifecycle.releaseEnvelope(ctx, id, { expectedRevision: 1 });
  assert.deepEqual([liberee.envelope.status, liberee.figures.ceilingCents, liberee.figures.availableCents], ['released', 1500, 0]);
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: 2, essential: true }), (err) => err.details.reason === 'released');
  await assert.rejects(lifecycle.releaseEnvelope(ctx, id, { expectedRevision: 2 }), { code: 'FORBIDDEN_BY_RULE' });
  assert.equal((await lifecycle.resumeEnvelope(ctx, id, { expectedRevision: 2 })).figures.ceilingCents, 4000);
  await assert.rejects(lifecycle.resumeEnvelope(ctx, id, { expectedRevision: 3 }), { code: 'FORBIDDEN_BY_RULE' });
  assert.deepEqual((await lifecycle.closeEnvelope(ctx, id, { expectedRevision: 3 })).overruns.map((o) => o.status), ['approved', 'refused'], 'un dépassement acquis n’empêche pas la clôture');
});

test('Une enveloppe réunit plusieurs sources, et garde de quoi couvrir ses parts et ce qu’elle a payé', async (t) => {
  const { engine } = await ouvrirMoteur(t, { providers: [{ id: 'hote', F_EXT_T_vocabulary: { source: { cagnotte: { label: 'Cagnotte', groups: ['single'] } } } }] });
  const { envelopes, decisions, storage } = engine;
  const plusieurs = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'voyage', sources: { cycle: 300, cagnotte: 200 } });
  const { id } = plusieurs.envelope;
  assert.deepEqual([plusieurs.envelope.fundingSource, plusieurs.envelope.amountCents, plusieurs.envelope.sources], ['multi', 50000, { cycle: 30000, cagnotte: 20000 }]);
  assert.deepEqual(plusieurs.sources.map((s) => [s.source, s.allocatedCents, s.remainingCents]), [['cagnotte', 20000, 20000], ['cycle', 30000, 30000]]);
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, amount: 700 }), (err) => err.details.field === 'sources');
  const ajustee = await envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, sources: { cagnotte: 250.5 } });
  assert.deepEqual([ajustee.envelope.amountCents, ajustee.envelope.sources], [55050, { cycle: 30000, cagnotte: 25050 }]);
  assert.equal((await envelopes.updateEnvelope(ctx, id, { expectedRevision: 2, sources: { cycle: 300 } })).written, false);

  // Un dépassement accordé s'ajoute à la source que désigne l'enveloppe.
  await decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount: 10, approve: true });
  assert.deepEqual((await envelopes.readEnvelope(ctx, id)).sources.map((s) => [s.source, s.approvedOverrunCents]), [['cagnotte', 0], ['cycle', 1000]]);

  const simple = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'voyage', amount: 100, fundingSource: 'cagnotte', funderType: 'compte', funderId: 'c1' });
  const seule = simple.envelope.id;
  assert.deepEqual([simple.envelope.funderType, simple.envelope.funderId], ['compte', 'c1']);
  await assert.rejects(envelopes.updateEnvelope(ctx, seule, { expectedRevision: 1, sources: { cycle: 1 } }), (err) => err.details.field === 'amount');
  await assert.rejects(envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'voyage', fundingSource: 'multi' }), { code: 'VALIDATION' });
  await storage.feed(ctx, { into: 'links', rows: [{ envelope_id: seule, container_id: 'compte' }] });
  await storage.feed(ctx, { into: 'items', rows: [{ envelope_id: seule, item_type: 'poste', item_id: 'p', share_cents: 6000 }] });
  await assert.rejects(envelopes.updateEnvelope(ctx, seule, { expectedRevision: 1, amount: 50 }), (err) => err.details.minAllocationCents === 6000 && /60,00/.test(err.message));
  await storage.feed(ctx, { into: 'movements', rows: [{ id: 'm', container_id: 'compte', item_type: null, item_id: null, direction: 'charge', amount_cents: 8000, planned_amount_cents: 8000, imputation_date: '2026-11-10', effective_date: '2026-11-10', settled: true }] });
  await assert.rejects(envelopes.updateEnvelope(ctx, seule, { expectedRevision: 1, amount: 70 }), (err) => err.details.paidCents === 8000);
  await assert.rejects(envelopes.updateEnvelope(ctx, seule, { expectedRevision: 1, fundingSource: 'cycle' }), (err) => err.details.field === 'fundingSource');
  const sansFinanceur = await envelopes.updateEnvelope(ctx, seule, { expectedRevision: 1, amount: 80, funderType: null, funderId: null, hourlyRate: null, taskFundingRequired: true });
  assert.deepEqual([sansFinanceur.envelope.funderId, sansFinanceur.envelope.amountCents, sansFinanceur.envelope.taskFundingRequired], [null, 8000, true]);
});

test('L’enveloppe d’un groupe vit dans l’écriture de son application, hors de portée des gestes personnels', async (t) => {
  const { engine } = await ouvrirMoteur(t, {});
  const { envelopes, decisions, objects } = engine;
  const foyer = envelopes.openShared({ targetType: 'foyer' });
  assert.throws(() => envelopes.openShared({ targetType: 'pas un type' }), { code: 'VALIDATION' });
  const ecrire = (action, geste, options) => objects.command(action, ctx, { requestKey: cle() }, geste, options);
  const lire = (travail) => objects.read(ctx, travail);

  const { id } = await ecrire('ouvrir', (tx) => ({ id: foyer.open(tx, { sources: { cycle: 100, patrimoine: 50 } }).id }), { creation: true });
  await ecrire('ajuster', (tx) => {
    foyer.adjust(tx, id, { cycle: 120 });
    assert.deepEqual(foyer.sources(objects.viewOf(tx), id), { cycle: 12000, patrimoine: 5000 }, 'le geste suivant voit le précédent');
    foyer.endow(tx, id, 'patrimoine', 250);
    return {};
  });
  assert.deepEqual(await lire((view) => foyer.sources(view, id)), { cycle: 12000, patrimoine: 5250 });
  const { rows } = await engine.storage.database.transaction((client) => client.query(`SELECT e."ceilingCents"::int AS plafond FROM ${engine.storage.names.of('F_EXT_4_envelopes')}('nora', '2026-11-10', true) e`));
  assert.deepEqual(rows, [{ plafond: 17250 }], 'la base chiffre à part les enveloppes d’un groupe');

  const { overrunId } = await ecrire('demander', (tx) => ({ overrunId: foyer.requestOverrun(tx, id, { amountCents: 900, note: 'Vélo', requestedBy: 'sami' }).id }));
  const demande = await lire((view, userId) => foyer.overrun(view, userId, overrunId));
  assert.deepEqual([foyer.isPending(demande), demande.requestedBy, demande.reason, demande.shared], [true, 'sami', 'enveloppe', true]);
  await assert.rejects(ecrire('redemander', (tx) => foyer.requestOverrun(tx, id, { amountCents: 1, requestedBy: 'lea' })), { code: 'UNIQUENESS_VIOLATION' });
  await ecrire('decider', (tx) => ({ status: foyer.decideOverrun(tx, overrunId, { approve: true, decidedBy: 'nora', note: 'D’accord' }).status }));
  assert.deepEqual(await lire((view) => foyer.overruns(view, id).map((o) => [o.status, o.decidedBy, o.decisionNote])), [['approved', 'nora', 'D’accord']]);
  const { statut } = await ecrire('arreter', (tx) => ({ statut: foyer.setStatus(tx, id, 'abandoned').abandonedAt }));
  assert.equal(statut, '2026-11-10');
  await assert.rejects(ecrire('ajuster', (tx) => foyer.adjust(tx, id, { cycle: 1 })), { code: 'FORBIDDEN_BY_RULE' });
  await ecrire('reprendre', (tx) => ({ statut: foyer.setStatus(tx, id, 'active').abandonedAt }));

  // Les gestes personnels ne la voient pas, et l'application ne voit pas les enveloppes personnelles.
  assert.deepEqual(await envelopes.listEnvelopes(ctx), []);
  await assert.rejects(envelopes.readEnvelope(ctx, id), { code: 'NOT_FOUND' });
  await assert.rejects(decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount: 1 }), { code: 'NOT_FOUND' });
  const personnelle = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'foyer', amount: 1 });
  await assert.rejects(ecrire('ajuster', (tx) => foyer.adjust(tx, personnelle.envelope.id, { cycle: 1 })), { code: 'NOT_FOUND' });
});

test('Une demande suit le sort du dépassement qu’elle attend, et revient quand son accord ne suffit plus', async (t) => {
  const { engine } = await ouvrirMoteur(t, {});
  const { envelopes, decisions, storage } = engine;
  const { envelope: { id } } = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 100 });
  const attendre = async (requesterId) => {
    const { request } = await decisions.createRequest(ctx, id, { requestKey: cle(), requesterType: 'poste', requesterId, amount: 150 });
    const attente = await decisions.decideRequest(ctx, request.id, { expectedRevision: 1, decision: 'approve' });
    assert.deepEqual([attente.request.status, attente.overrun.status, attente.overrun.amountCents], ['awaiting-life', 'pending', 5000]);
    return attente;
  };
  const statuts = ({ request, overrun }) => [request.status, overrun.status];

  // La demande est refusée : son dépassement l'est aussi. Le dépassement est refusé ou annulé : la demande le suit.
  const un = await attendre('un');
  await assert.rejects(decisions.decideRequest(ctx, un.request.id, { expectedRevision: 2, decision: 'approve' }), (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details.overrunId === un.overrun.id);
  assert.deepEqual(statuts(await decisions.decideRequest(ctx, un.request.id, { expectedRevision: 2, decision: 'refuse' })), ['refused', 'refused']);
  const deux = await attendre('deux');
  assert.deepEqual(statuts(await decisions.decideOverrun(ctx, deux.overrun.id, { expectedRevision: 1, decision: 'refuse' })), ['refused', 'refused']);
  const trois = await attendre('trois');
  const annule = await decisions.decideOverrun(ctx, trois.overrun.id, { expectedRevision: 1, decision: 'cancel' });
  assert.deepEqual([...statuts(annule), annule.overrun.cancelledAt], ['cancelled', 'cancelled', '2026-11-10']);

  // Pendant l'attente, un autre sous-élément a pris une part : l'accord de 50 € laisse encore 80 € à trouver.
  const quatre = await attendre('quatre');
  await storage.feed(ctx, { into: 'items', rows: [{ envelope_id: id, item_type: 'poste', item_id: 'autre', share_cents: 8000 }] });
  const retour = await decisions.decideOverrun(ctx, quatre.overrun.id, { expectedRevision: 1, decision: 'approve' });
  assert.deepEqual([retour.request.status, retour.request.overrunId, retour.overrun.status], ['pending', null, 'approved']);
  assert.match(retour.notice, /80,00/);
  const suite = await decisions.decideRequest(ctx, quatre.request.id, { expectedRevision: retour.request.revision, decision: 'approve' });
  assert.deepEqual([suite.request.status, suite.overrun.amountCents], ['awaiting-life', 8000]);
  assert.deepEqual(statuts(await decisions.decideOverrun(ctx, suite.overrun.id, { expectedRevision: 1, decision: 'approve' })), ['approved', 'approved']);
});

test('Un module de l’hôte agit dans sa propre écriture : retours et clôture suivent, ou rien ne s’écrit', async (t) => {
  const { engine } = await ouvrirMoteur(t, {});
  const { envelopes, lifecycle, objects } = engine;
  const { envelope: { id } } = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 100 });
  const ecrire = (geste) => objects.command('hote', ctx, {}, (tx) => geste(tx, envelopes.ownedEnvelope(objects.viewOf(tx), id, ctx.userId)));
  const programmer = (tx, envelope, sourceId) => lifecycle.upsertReturn(tx, envelope, { sourceType: 'compte', sourceId, label: `Retour ${sourceId}`, amountCents: 2500 }).id;

  const { un, deux } = await ecrire((tx, envelope) => ({ un: programmer(tx, envelope, 'un'), deux: programmer(tx, envelope, 'deux') }));
  await ecrire((tx) => {
    const attendu = objects.owned(objects.viewOf(tx), 'envelopeReturn', un, ctx.userId);
    lifecycle.markReturnTriggered(tx, attendu, { createdEntryType: 'operation', createdEntryId: 'o1' });
    lifecycle.cancelReturn(tx, deux);
    return {};
  });
  await assert.rejects(ecrire((tx) => {
    lifecycle.applyCloseEnvelope(tx, envelopes.ownedEnvelope(objects.viewOf(tx), id, ctx.userId));
    lifecycle.cancelReturn(tx, 'inconnu');
    return {};
  }), { code: 'NOT_FOUND' });
  assert.equal((await envelopes.readEnvelope(ctx, id)).envelope.status, 'active', 'un geste refusé défait toute l’écriture');

  assert.equal((await ecrire((tx, envelope) => ({ statut: lifecycle.applyCloseEnvelope(tx, envelope).status }))).statut, 'closed');
  const { returns } = await envelopes.readEnvelope(ctx, id);
  const parId = Object.fromEntries(returns.map((r) => [r.id, r]));
  assert.deepEqual([parId[un].createdEntryId, parId[un].triggeredAt, parId[un].cancelledAt], ['o1', '2026-11-10', null], 'un retour arrivé ne change plus');
  assert.deepEqual([parId[deux].triggeredAt, parId[deux].cancelledAt], [null, '2026-11-10']);
  await assert.rejects(ecrire((tx, envelope) => { lifecycle.applyCloseEnvelope(tx, envelope); return {}; }), { code: 'FORBIDDEN_BY_RULE' });
});

test('Deux écritures au même moment : la même demande ne crée qu’un objet, et la seconde version est refusée', async (t) => {
  const { engine, pool, schema } = await ouvrirMoteur(t, {});
  const { envelopes, decisions } = engine;
  const saisie = { requestKey: cle(), targetType: 'projet', amount: 10 };
  const creations = await Promise.all([1, 2, 3].map(() => envelopes.createEnvelope(ctx, saisie)));
  assert.equal(new Set(creations.map((c) => c.envelope.id)).size, 1);
  assert.deepEqual(creations.map((c) => c.replayed).sort(), [false, true, true]);
  const { id } = creations[0].envelope;
  const ajustements = await Promise.allSettled([20, 30].map((amount) => envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, amount })));
  assert.deepEqual(ajustements.map((a) => a.reason?.code ?? 'écrit').sort(), ['STALE_VERSION', 'écrit']);
  const demandes = await Promise.allSettled([1, 2].map((amount) => decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount })));
  assert.deepEqual(demandes.map((d) => d.reason?.code ?? 'écrit').sort(), ['UNIQUENESS_VIOLATION', 'écrit']);
  const { rows } = await pool.query(`SELECT j.action, j.created, j.updated FROM "${schema}"."F_journal" j ORDER BY j.id`);
  assert.deepEqual(rows.map((r) => [r.action, r.created.length, r.updated.length]), [['createEnvelope', 1, 0], ['updateEnvelope', 0, 1], ['createEnvelopeOverrun', 1, 0]], 'le journal garde une ligne par écriture faite');
});

test('Le contrôle retrouve ce que les règles ne permettent pas, et la base refuse le reste', async (t) => {
  const { engine, pool, schema } = await ouvrirMoteur(t, {});
  const { envelopes, decisions, services } = engine;
  const table = (nom) => `"${schema}"."${nom}"`;
  const ouvrir = async () => (await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 10 })).envelope.id;
  const [a, b, c] = [await ouvrir(), await ouvrir(), await ouvrir()];
  const demande = (enveloppe, requesterId) => decisions.createRequest(ctx, enveloppe, { requestKey: cle(), requesterType: 'poste', requesterId, amount: 20 });
  const attente = await decisions.decideRequest(ctx, (await demande(b, 'p')).request.id, { expectedRevision: 1, decision: 'approve' });
  const sondes = async () => (await services.inspect(ctx)).checks[0].anomalies.map((x) => [x.id, x.message]);
  assert.deepEqual(await sondes(), []);

  await pool.query(`UPDATE ${table('F_envelopes')} SET status = 'abandoned' WHERE id = '${a}'`);
  await pool.query(`UPDATE ${table('F_envelopes')} SET "fundingSource" = 'multi' WHERE id = '${c}'`);
  await pool.query(`UPDATE ${table('F_envelope_overruns')} SET "requestId" = NULL, "envelopeId" = '${c}' WHERE id = '${attente.overrun.id}'`);
  const trouve = await sondes();
  assert.deepEqual(trouve.map(([id]) => id).sort(), [a, attente.request.id, c].sort());
  assert.ok(trouve.every(([, message]) => message.length > 20 && !message.includes('{')), 'chaque anomalie est dite en toutes lettres');

  // Ce qu'une table garantit seule : un code de liste, un montant positif, un lien dans le même profil, une seule attente.
  const refuse = (requete) => assert.rejects(pool.query(requete), /violates|contrainte/);
  await refuse(`UPDATE ${table('F_envelopes')} SET status = 'perdue'`);
  await refuse(`UPDATE ${table('F_envelopes')} SET "amountCents" = -1`);
  await refuse(`UPDATE ${table('F_envelope_requests')} SET user_id = 'sami'`);
  await refuse(`UPDATE ${table('F_envelope_overruns')} SET "envelopeId" = 'nulle-part'`);
});
