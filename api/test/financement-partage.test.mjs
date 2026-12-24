// Financement partagé : les six comportements du moteur, réglés par le module ou par une application, et l'étanchéité entre
// les enveloppes d'un groupe et celles d'une personne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFoyer, servirSite } from './famille-support.mjs';
import { camille, key, makeSocle } from './helpers.mjs';

const refus = (code) => (error) => error.code === code;

/** Un socle, une personne et les gestes du Financement sur ses enveloppes. */
async function atelier(t) {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { ctx } = await camille(socle);
  const fn = socle.modules.financement;
  const regler = (nom, value) => socle.modules.administration.setParameter(`financement.${nom}`, { value, expectedRevision: 0 });
  const creer = async (entree) => (await fn.createEnvelope(ctx, { requestKey: key(), targetType: 'coreProject', ...entree })).envelope;
  const demander = (env, amount, plus = {}) => fn.createOverrun(ctx, env.id, { requestKey: key(), reason: 'enveloppe', amount, ...plus });
  const relire = (env) => fn.readEnvelope(ctx, env.id);
  const geste = async (nom, env) => fn[nom](ctx, env.id, { expectedRevision: (await relire(env)).envelope.revision });
  return { regler, creer, demander, relire, geste };
}

test('financement · une enveloppe à 0 € et plusieurs demandes à la fois : seulement si le réglage le permet, et sans toucher aux enveloppes déjà là', async (t) => {
  const { regler, creer, demander, relire } = await atelier(t);
  const stricte = await creer({ amount: 100 });
  await assert.rejects(creer({ amount: 0 }), refus('FORBIDDEN_BY_RULE'));
  await demander(stricte, 10);
  await assert.rejects(demander(stricte, 20), refus('UNIQUENESS_VIOLATION'));

  await regler('allowZeroAllocation', true);
  await regler('allowMultiplePendingOverruns', true);
  const souple = await creer({ amount: 0 });
  assert.deepEqual([souple.allowZeroAllocation, souple.allowMultiplePendingOverruns], [true, true]);
  const { figures } = await relire(souple);
  assert.deepEqual([figures.allocationCents, figures.ceilingCents, figures.availableCents], [0, 0, 0], 'active dès sa création');
  await demander(souple, 10);
  await demander(souple, 20);
  assert.deepEqual((await relire(souple)).overruns.map((o) => o.status), ['pending', 'pending']);
  await assert.rejects(demander(stricte, 20), refus('UNIQUENESS_VIOLATION'), 'les règles d’une enveloppe sont celles de sa création');
});

test('financement · un dépassement accordé : facturé en fin de cycle ou acquis tout de suite, sur la source réglée', async (t) => {
  const { regler, creer, demander, relire } = await atelier(t);
  const facturee = await creer({ amount: 100 });
  await demander(facturee, 30, { approve: true });
  const [attendu] = (await relire(facturee)).overruns;
  assert.deepEqual([attendu.status, Boolean(attendu.billingDate)], ['approved', true]);

  await regler('overrunBillingMode', 'none');
  await regler('overrunFundingSource', 'patrimoine');
  const acquise = await creer({ sources: { cycle: 100, patrimoine: 50 } });
  assert.deepEqual([acquise.fundingSource, acquise.amountCents, acquise.sources], ['multi', 15000, { cycle: 10000, patrimoine: 5000 }]);
  await demander(acquise, 30, { approve: true });
  const lue = await relire(acquise);
  assert.deepEqual([lue.overruns[0].status, lue.overruns[0].billingDate ?? null, lue.figures.ceilingCents], ['approved', null, 18000]);
  const restes = Object.fromEntries(lue.sources.map((s) => [s.source, [s.allocatedCents, s.approvedOverrunCents, s.remainingCents]]));
  assert.deepEqual(restes, { cycle: [10000, 0, 10000], patrimoine: [5000, 3000, 8000] });
  await assert.rejects(creer({ fundingSource: 'multi' }), refus('VALIDATION'), 'plusieurs sources ne se déclarent qu’avec leurs montants');
});

test('financement · libérer puis reprendre : l’argent non dépensé revient, ou reste réservé, selon le réglage', async (t) => {
  const { regler, creer, relire, geste } = await atelier(t);
  const gardee = await creer({ amount: 100 });
  await regler('releaseOnInactive', true);
  const rendue = await creer({ amount: 100 });
  for (const env of [gardee, rendue]) assert.equal((await geste('releaseEnvelope', env)).envelope.status, 'released');
  const chiffres = async (env) => { const { figures, envelope } = await relire(env); return [figures.ceilingCents, figures.availableCents, envelope.amountCents]; };
  assert.deepEqual(await chiffres(gardee), [10000, 10000, 10000]);
  assert.deepEqual(await chiffres(rendue), [0, 0, 10000], 'le montant prévu reste écrit pour une reprise');
  await assert.rejects(geste('releaseEnvelope', rendue), refus('FORBIDDEN_BY_RULE'));
  assert.equal((await geste('resumeEnvelope', rendue)).envelope.status, 'active');
  assert.deepEqual(await chiffres(rendue), [10000, 10000, 10000]);
  // Libérée puis close : la clôture reste définitive.
  await geste('releaseEnvelope', rendue);
  await geste('closeEnvelope', rendue);
  await assert.rejects(geste('resumeEnvelope', rendue), refus('FORBIDDEN_BY_RULE'));
});

test('financement · une application règle les enveloppes qu’elle ouvrira, et seulement celles-là', async (t) => {
  const site = await servirSite(t);
  const { compte, membre } = await creerFoyer(site);
  const participants = [membre.Alice, membre.Bruno];
  const regler = (nom, value) => site.socle.modules.administration.setAppParameter(null, 'financement', 'famille', `financement.${nom}`, { value, expectedRevision: 1 });
  const chiffres = async (id) => (await site.lire(compte.Alice, 'PROJETS.LIRE', { id })).projet.chiffres;
  /** Un projet de 1 000 €, un lot de 200 € où 250 € sont payés, et 100 € payés hors lot. */
  const projet = async (titre) => {
    const { projetId: id } = await site.creer(compte.Alice, 'PROJETS.CREER', { titre, gabarit: 'travaux', enveloppeCycle: 1000, participants });
    const { lotId } = await site.creer(compte.Alice, 'LOTS.CREER', { id, nom: 'Peinture', montant: 200 });
    const payer = (montant, plus) => site.creer(compte.Alice, 'MOUVEMENTS.CREER', { libelle: 'Achat', montant, datePrevue: '2026-11-03', projetId: id, statut: 'regle', ...plus });
    await payer(250, { lotId });
    await payer(100);
    return id;
  };
  const demander = (id) => site.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id, montant: 10, motif: 'Un pinceau' });
  const couvert = await projet('Couvert');
  assert.deepEqual([(await chiffres(couvert)).repartiCents, (await chiffres(couvert)).disponibleCents], [25000, 65000]);

  await regler('subItemReservationMode', 'declared');
  await regler('allowMultiplePendingOverruns', false);
  await regler('allowZeroAllocation', false);
  const declare = await projet('Déclaré');
  assert.deepEqual([(await chiffres(declare)).repartiCents, (await chiffres(declare)).disponibleCents], [20000, 80000], 'seule la part prévue compte');
  await demander(declare);
  assert.equal((await site.refus(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: declare, montant: 10, motif: 'Un rouleau' }, { requestKey: key('dep') })).body.error.code, 'UNIQUENESS_VIOLATION');
  assert.equal((await site.refus(compte.Alice, 'PROJETS.CREER', { titre: 'Vide', gabarit: 'travaux', participants }, { requestKey: key('prj') })).body.error.code, 'FORBIDDEN_BY_RULE');
  // Le projet ouvert avant garde ses règles.
  await demander(couvert);
  await demander(couvert);
  assert.equal((await chiffres(couvert)).disponibleCents, 65000);
});

test('financement · les enveloppes du foyer restent hors des listes et des gestes d’une personne', async (t) => {
  const site = await servirSite(t);
  const { compte, membre } = await creerFoyer(site);
  const { projetId } = await site.creer(compte.Alice, 'PROJETS.CREER', { titre: 'Japon', gabarit: 'voyage', enveloppeCycle: 1000, participants: [membre.Alice, membre.Bruno] });
  await site.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: projetId, montant: 10, motif: 'Un plan' });
  const { depassements: [demande] } = await site.lire(compte.Alice, 'PROJETS.LIRE', { id: projetId });
  const fn = site.socle.modules.financement;
  const ctx = { userId: compte.Alice };
  const dans = (geste) => site.socle.store.within(compte.Alice, geste);
  const envelopeId = await dans(() => site.socle.om.get(site.socle.stateOf(ctx), 'projet', projetId).envelopeId);
  await dans(async () => {
    assert.deepEqual(fn.listEnvelopes(ctx).filter((e) => e.envelope.targetType === 'familleProjet'), []);
    assert.throws(() => fn.readEnvelope(ctx, envelopeId), refus('NOT_FOUND'));
    for (const geste of ['updateEnvelope', 'releaseEnvelope', 'abandonEnvelope', 'closeEnvelope']) {
      await assert.rejects(fn[geste](ctx, envelopeId, { expectedRevision: 1, amount: 5, reason: 'Essai' }), refus('NOT_FOUND'), geste);
    }
    await assert.rejects(fn.createOverrun(ctx, envelopeId, { requestKey: key(), reason: 'enveloppe', amount: 10 }), refus('NOT_FOUND'));
    await assert.rejects(fn.decideOverrun(ctx, demande.id, { requestKey: key(), expectedRevision: demande.revision, decision: 'approve' }), refus('NOT_FOUND'));
  });
  assert.equal((await site.lire(compte.Alice, 'PROJETS.LIRE', { id: projetId })).depassements[0].statut, 'demande');
});
