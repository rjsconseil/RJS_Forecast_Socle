// Moteur de Financement seul, sans Forecast : la vie complète d'une enveloppe qui finance un équipement, un objet que le moteur ne connaît
// pas. Les objets sont tenus par le moteur lui-même, dans son schéma ; l'hôte ne branche qu'une cible et une période.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cle, ouvrirMoteur } from './f-moteur-outils.mjs';

const refuse = (code, details = {}) => (err) => {
  assert.equal(err.code, code, err.message);
  for (const [nom, valeur] of Object.entries(details)) assert.deepEqual(err.details[nom], valeur, nom);
  return true;
};

test('Une enveloppe vit de bout en bout dans le moteur seul : ouverture, demandes, dépassement, retours, facturation, abandon, reprise, clôture', async (t) => {
  const evenements = [];
  const hote = {
    id: 'equipement',
    F_EXT_C_targets: {
      equipment: {
        label: 'Équipement matériel',
        resolveTarget: (_view, _userId, envelopeId) => ({ targetType: 'equipment', label: `Atelier (${envelopeId})` }),
        syncEnvelope: (_tx, env) => evenements.push({ suite: 'syncEnvelope', id: env.id, amountCents: env.amountCents, status: env.status }),
        onRequestApproved: (_tx, env, req) => evenements.push({ suite: 'onRequestApproved', envelopeId: env.id, requesterId: req.requesterId, amountCents: req.amountCents }),
        onReturnTriggered: (_tx, _env, ret) => ({ createdEntryType: 'equipmentCredit', createdEntryId: `cred_${ret.sourceId}`, effects: [{ kind: 'credit', amountCents: ret.amountCents }] }),
        onEnvelopeAbandoned: (_tx, env, preview) => evenements.push({ suite: 'onEnvelopeAbandoned', envelopeId: env.id, releasedCents: preview.releasedCents }),
        onEnvelopeClosed: (_tx, env) => evenements.push({ suite: 'onEnvelopeClosed', envelopeId: env.id }),
      },
    },
    F_EXT_T_period: (_view, _userId, ymd) => ({ key: ymd.slice(0, 7), start: `${ymd.slice(0, 7)}-01`, end: `${ymd.slice(0, 7)}-28` }),
  };
  const { engine, jour } = await ouvrirMoteur(t, { providers: [hote] });
  const { envelopes, decisions, lifecycle, services } = engine;
  const ctx = { userId: 'nora' };

  assert.deepEqual(envelopes.listTargets().map((c) => [c.targetType, c.label, c.capabilities.syncEnvelope]), [['equipment', 'Équipement matériel', true]]);

  // Ouverture : 0 € refusé, puis une enveloppe sans montant, qui n'est pas encore en régime.
  await assert.rejects(envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'equipment', amount: 0 }), refuse('FORBIDDEN_BY_RULE', { field: 'amount' }));
  await assert.rejects(envelopes.createEnvelope(ctx, { targetType: 'equipment' }), refuse('VALIDATION', { field: 'requestKey' }));
  const saisie = { requestKey: cle(), targetType: 'equipment', funderType: 'treasury', funderId: 'tr_atelier', fundingSource: 'cycle', taskFundingRequired: true, essential: true };
  const ouverte = await envelopes.createEnvelope(ctx, saisie);
  assert.equal(ouverte.replayed, false);
  assert.equal(ouverte.envelope.status, 'active');
  assert.equal(ouverte.envelope.essential, true);
  assert.equal(ouverte.figures.regime, false);
  assert.equal(ouverte.figures.state, 'unallocated');
  assert.equal(ouverte.figures.ceilingCents, null, 'sans montant attribué, le plafond est inconnu, jamais zéro');
  const id = ouverte.envelope.id;
  assert.equal(ouverte.target.label, `Atelier (${id})`);
  assert.equal(evenements.at(-1).suite, 'syncEnvelope');

  const rejouee = await envelopes.createEnvelope(ctx, saisie);
  assert.equal(rejouee.replayed, true);
  assert.equal(rejouee.envelope.id, id);
  await assert.rejects(envelopes.createEnvelope(ctx, { ...saisie, essential: false }), refuse('IDEMPOTENCY_CONFLICT'));
  await assert.rejects(decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'ventilation', amount: 100 }), refuse('FORBIDDEN_BY_RULE'));

  // Attribution, puis la même saisie : rien n'est écrit.
  const attribuee = await envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, amount: 1000, taskCostMode: 'time-spent', hourlyRate: 45, fundingSource: 'patrimoine' });
  assert.equal(attribuee.written, true);
  assert.deepEqual([attribuee.figures.regime, attribuee.figures.allocationCents, attribuee.figures.ceilingCents], [true, 100000, 100000]);
  assert.deepEqual([attribuee.figures.fundingSource, attribuee.figures.taskCost, attribuee.figures.state], ['patrimoine', { mode: 'time-spent', hourlyRateCents: 4500 }, 'ok']);
  const identique = await envelopes.updateEnvelope(ctx, id, { expectedRevision: attribuee.envelope.revision, amount: 1000, fundingSource: 'patrimoine' });
  assert.deepEqual([identique.written, identique.envelope.revision], [false, attribuee.envelope.revision]);
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, amount: 900 }), refuse('STALE_VERSION', { id, expectedRevision: 1, currentRevision: 2 }));

  // Une demande sous le plafond est accordée ; une seule demande ouverte par sous-élément.
  const petite = await decisions.createRequest(ctx, id, { requestKey: cle(), requesterType: 'component', requesterId: 'cmp_moteur', amount: 400, reason: 'Achat moteur' });
  assert.equal(petite.request.status, 'pending');
  await assert.rejects(decisions.createRequest(ctx, id, { requestKey: cle(), requesterType: 'component', requesterId: 'cmp_moteur', amount: 100 }), refuse('UNIQUENESS_VIOLATION'));
  const accordee = await decisions.decideRequest(ctx, petite.request.id, { expectedRevision: 1, expectedEnvelopeRevision: attribuee.envelope.revision, decision: 'approve' });
  assert.deepEqual([accordee.request.status, accordee.overrun], ['approved', null]);
  assert.ok(evenements.some((e) => e.suite === 'onRequestApproved' && e.requesterId === 'cmp_moteur' && e.amountCents === 40000));

  // Au-delà du plafond, ce qui manque devient un dépassement, que la base mesure ; son accord vaut accord de la demande.
  const grande = await decisions.createRequest(ctx, id, { requestKey: cle(), requesterType: 'component', requesterId: 'cmp_chassis', amount: 1250, note: 'Châssis renforcé' });
  const attente = await decisions.decideRequest(ctx, grande.request.id, { expectedRevision: 1, decision: 'approve' });
  assert.deepEqual([attente.request.status, attente.overrun.status, attente.overrun.amountCents, attente.overrun.requestId], ['awaiting-life', 'pending', 25000, grande.request.id]);
  await assert.rejects(decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'reglement', amount: 50 }), refuse('UNIQUENESS_VIOLATION', { envelopeId: id }));
  const autorise = await decisions.decideOverrun(ctx, attente.overrun.id, { expectedRevision: attente.overrun.revision, decision: 'approve' });
  assert.deepEqual([autorise.overrun.status, autorise.overrun.billingDate, autorise.overrun.periodKey, autorise.request.status, autorise.notice], ['approved', '2026-11-28', '2026-11', 'approved', null]);

  const deficit = await envelopes.readEnvelope(ctx, id);
  assert.deepEqual([deficit.figures.state, deficit.figures.approvedOverrunCents, deficit.figures.ceilingCents, deficit.figures.nextBillingDate], ['deficit', 25000, 125000, '2026-11-28']);
  await assert.rejects(decisions.billOverruns(ctx, { envelopeId: id }), refuse('FORBIDDEN_BY_RULE', { nextBillingDate: '2026-11-28' }));
  await assert.rejects(lifecycle.closeEnvelope(ctx, id, { expectedRevision: deficit.envelope.revision }), refuse('FORBIDDEN_BY_RULE'));

  // Un retour se programme, s'annule, reprend sur la même ligne, puis arrive une seule fois.
  const { revision } = deficit.envelope;
  const moteur = { expectedRevision: revision, sourceType: 'component', sourceId: 'cmp_moteur' };
  const prevu = await lifecycle.setReturn(ctx, id, { ...moteur, label: 'Revente ancien moteur', amount: 180, cadence: 'once' });
  assert.deepEqual([prevu.written, prevu.returnItem.amountCents, prevu.returnItem.active, prevu.returnItem.triggered], [true, 18000, true, false]);
  const annule = await lifecycle.setReturn(ctx, id, { ...moteur, amount: null });
  assert.deepEqual([annule.returnItem.id, annule.returnItem.active], [prevu.returnItem.id, false]);
  assert.deepEqual(await lifecycle.setReturn(ctx, id, { ...moteur, amount: null }), { written: false, envelopeId: id, returnItem: null });
  const repris = await lifecycle.setReturn(ctx, id, { ...moteur, amount: 220 });
  assert.deepEqual([repris.returnItem.id, repris.returnItem.active, repris.returnItem.amountCents, repris.returnItem.label], [prevu.returnItem.id, true, 22000, 'Retour · cmp_moteur']);
  const arrive = await lifecycle.triggerReturn(ctx, repris.returnItem.id, { expectedRevision: repris.returnItem.revision });
  assert.deepEqual([arrive.returnItem.triggered, arrive.returnItem.createdEntryType, arrive.returnItem.createdEntryId], [true, 'equipmentCredit', 'cred_cmp_moteur']);
  assert.deepEqual(arrive.effects, [{ kind: 'credit', amountCents: 22000 }]);
  await assert.rejects(lifecycle.setReturn(ctx, id, { ...moteur, amount: null }), refuse('FORBIDDEN_BY_RULE'));
  await assert.rejects(lifecycle.triggerReturn(ctx, repris.returnItem.id, { expectedRevision: arrive.returnItem.revision }), refuse('FORBIDDEN_BY_RULE'));
  await lifecycle.setReturn(ctx, id, { expectedRevision: revision, sourceType: 'component', sourceId: 'cmp_chassis', label: 'Reprise ferraille', amount: 50 });

  // En fin de période, le dépassement entre dans l'enveloppe, qui ne peut plus descendre dessous.
  jour.today = '2026-11-28';
  const facturee = await decisions.billOverruns(ctx, { envelopeId: id });
  assert.deepEqual([facturee.envelopeIds, facturee.billedIds], [[id], [attente.overrun.id]]);
  const [apres] = await envelopes.listEnvelopes(ctx, { targetType: 'equipment' });
  assert.deepEqual([apres.envelope.amountCents, apres.figures.billedOverrunCents, apres.figures.approvedOverrunCents, apres.figures.initialAllocationCents, apres.figures.state], [125000, 25000, 0, 100000, 'ok']);
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: apres.envelope.revision, amount: 200 }), refuse('FORBIDDEN_BY_RULE', { billedOverrunCents: 25000 }));

  // L'abandon annonce ce qu'il fera, puis le fait.
  await decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'reglement', amount: 150, approve: true });
  await decisions.createRequest(ctx, id, { requestKey: cle(), requesterType: 'component', requesterId: 'cmp_option', amount: 90 });
  const { abandonPreview: annonce } = await envelopes.readEnvelope(ctx, id);
  assert.deepEqual([annonce.cancelledOverrunCount, annonce.cancelledRequestCount, annonce.cancelledReturnCount, annonce.allocationAfterCents], [1, 1, 1, 25000]);
  const abandonnee = await lifecycle.abandonEnvelope(ctx, id, { expectedRevision: apres.envelope.revision, reason: 'Projet matériel stoppé' });
  assert.deepEqual(abandonnee.abandonment, annonce);
  assert.deepEqual([abandonnee.envelope.status, abandonnee.envelope.amountCents, abandonnee.figures.approvedOverrunCents, abandonnee.figures.returnsCount], ['abandoned', 25000, 0, 1]);
  assert.ok(evenements.some((e) => e.suite === 'onEnvelopeAbandoned' && e.envelopeId === id));
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: abandonnee.envelope.revision, amount: 500 }), refuse('FORBIDDEN_BY_RULE', { reason: 'abandoned' }));

  // Reprise, puis clôture : plus rien ne s'y écrit.
  const reprise = await lifecycle.resumeEnvelope(ctx, id, { expectedRevision: abandonnee.envelope.revision });
  assert.deepEqual([reprise.envelope.status, reprise.envelope.abandonedAt, reprise.envelope.abandonment], ['active', null, null]);
  const close = await lifecycle.closeEnvelope(ctx, id, { expectedRevision: reprise.envelope.revision });
  assert.equal(close.envelope.status, 'closed');
  assert.ok(evenements.some((e) => e.suite === 'onEnvelopeClosed' && e.envelopeId === id));
  await assert.rejects(envelopes.updateEnvelope(ctx, id, { expectedRevision: close.envelope.revision, amount: 600 }), refuse('FORBIDDEN_BY_RULE', { reason: 'closed' }));

  // Personne d'autre ne la voit, et l'ensemble se tient.
  await assert.rejects(envelopes.readEnvelope({ userId: 'sami' }, id), refuse('NOT_FOUND', { id }));
  assert.deepEqual(await envelopes.listEnvelopes({ userId: 'sami' }), []);
  const controle = await services.handle(ctx, { method: 'GET', path: '/integrity' });
  assert.deepEqual([controle.objects, controle.checks.map(({ organ, seen, anomalies }) => ({ organ, seen, anomalies }))], [[], [{ organ: 'F7', seen: 1, anomalies: [] }]]);
});
