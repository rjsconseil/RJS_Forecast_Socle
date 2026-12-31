// Lot S4a — Taxonomie normative des 4 classes de flux (`shared/contrats-flux/`) et 5 extensions API additives (4.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAMPS_CLASSE_3,
  CLASSES_DE_FLUX,
  IMPORTS_INTERDITS_PRESENTATION_PURE,
  SOUS_TYPES_PILOTAGE,
  SYMBOLES_INTERDITS_PRESENTATION_PURE,
  classerChampReponse,
  estChampTechniqueEntrant,
  estSousTypePilotage,
  separerFluxReponse,
} from '../../m_moteur/shared/m_flows.mjs';
import { camille, key, makeSocle, makeUser, operation, rejects, TODAY } from './helpers.mjs';

test('contrats-flux · 4 classes normatives, 6 sous-types de Classe 4 (4a–4f) et séparation mécanique Classe 1 / Classe 4', () => {
  assert.deepEqual(Object.keys(CLASSES_DE_FLUX), ['classe-1', 'classe-2', 'classe-3', 'classe-4']);
  assert.equal(CLASSES_DE_FLUX['classe-1'].autoriseEnPresentationPure, true);
  assert.equal(CLASSES_DE_FLUX['classe-2'].autoriseEnPresentationPure, true);
  assert.equal(CLASSES_DE_FLUX['classe-3'].autoriseEnPresentationPure, false);
  assert.equal(CLASSES_DE_FLUX['classe-4'].autoriseEnPresentationPure, false);

  assert.deepEqual(Object.keys(SOUS_TYPES_PILOTAGE), ['4a', '4b', '4c', '4d', '4e', '4f']);
  for (const code of ['4a', '4b', '4c', '4d', '4e', '4f']) assert.equal(estSousTypePilotage(code), true);
  assert.equal(estSousTypePilotage('4z'), false);

  for (const c3 of ['requestKey', 'expectedRevision', 'x-interface', 'x-client-id']) {
    assert.equal(estChampTechniqueEntrant(c3), true);
  }
  assert.equal(estChampTechniqueEntrant('amount'), false);
  assert.ok(CHAMPS_CLASSE_3.length >= 8);
  assert.ok(IMPORTS_INTERDITS_PRESENTATION_PURE.includes('@angular/common/http'));
  assert.ok(SYMBOLES_INTERDITS_PRESENTATION_PURE.includes('MpvAcces'));

  // Classification déterministe Classe 1 vs 4a–4f (y compris détection générique *Id / *Revision).
  assert.equal(classerChampReponse('label'), '1');
  assert.equal(classerChampReponse('paidCents'), '1');
  assert.equal(classerChampReponse('envelopeId'), '4a');
  assert.equal(classerChampReponse('customEntityId'), '4a');
  assert.equal(classerChampReponse('partitionRevision'), '4a');
  assert.equal(classerChampReponse('target'), '4b');
  assert.equal(classerChampReponse('canClose'), '4c');
  assert.equal(classerChampReponse('remoteVersion'), '4d');
  assert.equal(classerChampReponse('levels'), '4e');
  assert.equal(classerChampReponse('capAlerts'), '4f');

  const sep = separerFluxReponse({
    label: 'Loyer',
    paidCents: 80000,
    id: 'op_1',
    revision: 3,
    target: { kind: 'page', page: 'echeances' },
    canClose: true,
    replayed: false,
    levels: { mid: 50, high: 75, near: 90 },
    capAlerts: [],
  });
  assert.deepEqual(sep.vueUtilisateur, { label: 'Loyer', paidCents: 80000 });
  assert.deepEqual(sep.pilotage['4a'], { id: 'op_1', revision: 3 });
  assert.deepEqual(sep.pilotage['4b'], { target: { kind: 'page', page: 'echeances' } });
  assert.deepEqual(sep.pilotage['4c'], { canClose: true });
  assert.deepEqual(sep.pilotage['4d'], { replayed: false });
  assert.deepEqual(sep.pilotage['4e'], { levels: { mid: 50, high: 75, near: 90 } });
  assert.deepEqual(sep.pilotage['4f'], { capAlerts: [] });
});

test('extensions API additives (4.2) · periods/by-date, directives/events ?period=, history ?future=, centerDetail branches et setupProject récurrence', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { ctx } = await camille(socle);
  const bpm = socle.modules['mon-projet-de-vie'];

  // 1. GET /api/mon-projet-de-vie/periods/by-date : cycle configuré, hors cycle (futur), cycle non configuré et date invalide.
  const dansCycle = bpm.periodOfDate(ctx, '2026-11-15');
  assert.equal(dansCycle.configured, true);
  assert.equal(dansCycle.inCycle, true);
  assert.equal(dansCycle.period.key, '2026-11');
  assert.equal(dansCycle.period.status, 'current');

  const futur = bpm.periodOfDate(ctx, '2027-02-10');
  assert.equal(futur.configured, true);
  assert.equal(futur.inCycle, false);
  assert.equal(futur.period.key, '2027-02');
  assert.equal(futur.period.status, 'future');

  await rejects(() => bpm.periodOfDate(ctx, '2026-02-31'), 'VALIDATION');

  const { ctx: nouveauCtx } = await makeUser(socle, { label: 'Sans cycle' });
  const nonConfig = bpm.periodOfDate(nouveauCtx, '2026-11-15');
  assert.deepEqual(nonConfig, { date: '2026-11-15', configured: false, inCycle: false, period: null });

  // 2. ?period= sur directives() et events() (additif, défaut inchangé).
  await operation(socle, ctx, { direction: 'income', amount: 2200, date: '2026-09-05' });
  await operation(socle, ctx, { direction: 'charge', amount: 700, date: '2026-09-10', costCenterRef: 'std:logement', label: 'Loyer sept' });
  await operation(socle, ctx, { direction: 'charge', amount: 800, date: '2026-11-02', costCenterRef: 'std:logement', label: 'Loyer nov' });
  await bpm.createGoal(ctx, { requestKey: key('goal'), label: 'Voiture', date: '2027-09-01', targetToday: 12000, type: 'achat' });

  const dirCourant = bpm.reads.directives(ctx);
  const dirSept = bpm.reads.directives(ctx, { periodKey: '2026-09' });
  assert.equal(dirCourant.context.period.key, '2026-11');
  assert.equal(dirSept.context.period.key, '2026-09');

  const evSept = bpm.reads.events(ctx, { periodKey: '2026-09' });
  assert.equal(evSept.context.period.key, '2026-09');
  assert.equal(evSept.rows.length, 1);

  // 3. ?future= sur history() : strictement additif (`futureRows` absent par défaut).
  const histDefaut = bpm.reads.history(ctx, { limit: 4 });
  assert.equal('futureRows' in histDefaut, false);
  const histFutur = bpm.reads.history(ctx, { limit: 4, future: 3 });
  assert.equal(histFutur.rows.length, histDefaut.rows.length);
  assert.deepEqual(
    histFutur.futureRows.map((r) => [r.periodKey, r.status, r.recorded]),
    [
      ['2026-12', 'future', false],
      ['2027-01', 'future', false],
      ['2027-02', 'future', false],
    ],
  );

  // 4. `branches` sur centerDetail() : budget de vie + projet financé sur le même poste.
  const prj = await bpm.projects.createProject(ctx, { requestKey: key('prj'), title: 'Travaux', amount: 1500 });
  const task = await bpm.projects.createTask(ctx, { requestKey: key('tsk'), title: 'Peinture', projectId: prj.coreProjectId });
  await bpm.projects.setTaskShare(ctx, prj.budgetId, task.task.id, { amount: 200, expectedRevision: prj.detail.budget.revision });
  await socle.modules.budget.createOperation(ctx, {
    requestKey: key('op-prj'),
    budgetId: prj.budgetId,
    taskId: task.task.id,
    direction: 'charge',
    label: 'Pot peinture',
    costCenterRef: 'std:logement',
    status: 'realized',
    date: TODAY,
    amount: 120,
  });
  const detailLogement = bpm.reads.centerDetail(ctx, 'std:logement', { period: '2026-11' });
  assert.ok(Array.isArray(detailLogement.branches), 'branches présentes sur centerDetail');
  assert.equal(detailLogement.branches.length, 2);
  assert.ok(detailLogement.branches.some((b) => b.role === 'life' && b.lineCount === 1));
  assert.ok(detailLogement.branches.some((b) => b.budgetId === prj.budgetId && b.role === 'standard' && b.lineCount === 1));

  // 5. setupProject : édition complète d'une récurrence existante (cadence, costCenterRef, note, expectedRevision).
  const cree = await bpm.setupProject(ctx, {
    requestKey: key('setup-create'),
    mode: 'principal',
    entries: [{ direction: 'charge', label: 'Internet', amount: 35, cadence: 'monthly', firstDate: '2026-11-10', costCenterRef: 'std:logement' }],
  });
  const recId = cree.created[0];
  const recAvant = socle.stateOf(ctx).recurrences[recId];
  assert.equal(recAvant.revision, 1);

  // Révision périmée refusée par expectedRevision par entrée.
  await rejects(
    () => bpm.setupProject(ctx, {
      requestKey: key('setup-stale'),
      mode: 'principal',
      entries: [{ recurrenceId: recId, expectedRevision: 99, label: 'Fibre', amount: 45 }],
    }),
    'STALE_VERSION',
  );

  // Mise à jour complète acceptée (label, amount, cadence, costCenterRef, note).
  const maj = await bpm.setupProject(ctx, {
    requestKey: key('setup-edit'),
    mode: 'principal',
    entries: [{
      recurrenceId: recId,
      expectedRevision: 1,
      label: 'Fibre optique',
      amount: 45,
      cadence: 'yearly',
      costCenterRef: 'std:divers',
      note: 'Contrat annuel',
    }],
  });
  assert.deepEqual(maj.updated, [recId]);
  const recApres = socle.stateOf(ctx).recurrences[recId];
  assert.equal(recApres.label, 'Fibre optique');
  assert.equal(recApres.amountCents, 4500);
  assert.equal(recApres.cadence, 'yearly');
  assert.equal(recApres.standardCostCenter, 'divers');
  assert.equal(recApres.note, 'Contrat annuel');
});
