// Classement de tous les éléments du budget (bpm/familles.mjs) : chaque élément tombe dans une case, et une seule.
// Dépenses : récurrente ou non × essentielle ou non (poste indispensable, ou projet de la vie marqué essentiel).
// Revenus : base récurrente ou ponctuels. Les cases forment ensemble tout le budget (partage complet).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, key, makeSocle, operation, rejects, TODAY } from './helpers.mjs';
import { FAMILLES, FAMILLES_DEPENSES, FAMILLES_REVENUS, FAMILLE_LABEL, familleOf } from '../src/modules/mon-projet-de-vie/familles.mjs';

const P = (socle) => socle.modules['mon-projet-de-vie'].projects;

test('les cases du budget : 2 pour les revenus, 4 pour les dépenses, chacune nommée par la liste du site', () => {
  assert.deepEqual(FAMILLES_REVENUS, ['revenu.recurrent', 'revenu.ponctuel']);
  assert.equal(FAMILLES_DEPENSES.length, 4);
  for (const f of FAMILLES) assert.ok(FAMILLE_LABEL[f], f);
  const ess = new Set(['std:logement']);
  const state = {
    budgets: { b1: { id: 'b1', coreProjectId: 'p1' }, b2: { id: 'b2', coreProjectId: 'p2' } },
    coreProjects: { p1: { id: 'p1', envelopeId: 'e1' }, p2: { id: 'p2', envelopeId: 'e2' } },
    envelopes: { e1: { id: 'e1', essential: true }, e2: { id: 'e2', essential: false } },
  };
  const cas = [
    [{ direction: 'income', recurrenceId: 'rec_1' }, 'revenu.recurrent'],
    [{ direction: 'income' }, 'revenu.ponctuel'],
    [{ direction: 'charge', recurrenceId: 'rec_2', costCenterRef: 'std:logement' }, 'depense.recurrente.essentielle'],
    [{ direction: 'charge', recurrenceId: 'rec_3', costCenterRef: 'std:loisirs' }, 'depense.recurrente.non-essentielle'],
    [{ direction: 'charge', costCenterRef: 'std:logement' }, 'depense.ponctuelle.essentielle'],
    [{ direction: 'charge', costCenterRef: 'std:loisirs' }, 'depense.ponctuelle.non-essentielle'],
    [{ direction: 'charge', projectCharge: true, budgetId: 'b1', costCenterRef: 'std:loisirs' }, 'depense.ponctuelle.essentielle'],
    [{ direction: 'charge', projectCharge: true, budgetId: 'b2', costCenterRef: 'std:logement' }, 'depense.ponctuelle.non-essentielle'],
  ];
  for (const [line, attendu] of cas) assert.equal(familleOf(line, ess, state), attendu, JSON.stringify(line));
});

test('registre du cycle : chaque élément a sa case, les cases couvrent tout le budget, filtre et regroupement par case', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const budget = socle.modules.budget;
  const rec = (input) => budget.createRecurrence(ctx, { requestKey: key('rec'), cadence: 'monthly', firstDate: '2026-11-01', ...input });
  await rec({ direction: 'income', label: 'Salaire', amount: 2500, costCenterRef: 'std:salaires' });
  await rec({ direction: 'charge', label: 'Loyer', amount: 900, costCenterRef: 'std:logement', firstDate: '2026-11-05' });
  await rec({ direction: 'charge', label: 'Streaming', amount: 12, costCenterRef: 'std:loisirs', firstDate: '2026-11-08' });
  await operation(socle, ctx, { direction: 'charge', label: 'Pharmacie', amount: 30, date: TODAY, costCenterRef: 'std:sante' });
  await operation(socle, ctx, { direction: 'charge', label: 'Cinéma', amount: 15, date: TODAY, costCenterRef: 'std:loisirs' });
  await operation(socle, ctx, { direction: 'income', label: 'Remboursement', amount: 40, date: TODAY });

  const reg = socle.modules['mon-projet-de-vie'].reads.register(ctx, { period: '2026-11', groupBy: 'famille' });
  const parLibelle = Object.fromEntries(reg.lines.map((l) => [l.label, l.famille]));
  assert.deepEqual(parLibelle, {
    Salaire: 'revenu.recurrent', Remboursement: 'revenu.ponctuel',
    Loyer: 'depense.recurrente.essentielle', Streaming: 'depense.recurrente.non-essentielle',
    Pharmacie: 'depense.ponctuelle.essentielle', 'Cinéma': 'depense.ponctuelle.non-essentielle',
  });
  // Complétude : chaque ligne dans une case connue, et les groupes reprennent toutes les lignes, une fois chacune.
  for (const l of reg.lines) assert.ok(FAMILLES.includes(l.famille), l.label);
  const regroupees = reg.groups.flatMap((g) => g.lineIds);
  assert.equal(regroupees.length, reg.lines.length);
  assert.equal(new Set(regroupees).size, reg.lines.length);
  assert.deepEqual(reg.groups.map((g) => g.key), FAMILLES, 'dans l’ordre de la liste');
  assert.equal(reg.groups[0].label, FAMILLE_LABEL['revenu.recurrent']);

  const filtre = socle.modules['mon-projet-de-vie'].reads.register(ctx, { period: '2026-11', famille: 'depense.recurrente.essentielle' });
  assert.deepEqual(filtre.lines.map((l) => l.label), ['Loyer']);
  assert.equal(filtre.filters.famille, 'depense.recurrente.essentielle');
  assert.throws(() => socle.modules['mon-projet-de-vie'].reads.register(ctx, { period: '2026-11', famille: 'autre' }), (e) => e.code === 'VALIDATION');
});

test('projet de la vie : non essentiel par défaut, essentiel s’il est choisi, et ses dépenses suivent ce choix', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const created = await P(socle).createProject(ctx, { requestKey: key('prj'), title: 'Réparer la toiture', essential: true, amount: 2000 });
  const autre = await P(socle).createProject(ctx, { requestKey: key('prj'), title: 'Voyage', amount: 1000 });
  const envCreated = socle.state.envelopes[socle.state.coreProjects[created.coreProjectId].envelopeId];
  const envAutre = socle.state.envelopes[socle.state.coreProjects[autre.coreProjectId].envelopeId];
  assert.equal(envCreated.rules.essential, true);
  assert.equal(envAutre.rules.essential, false, 'non essentiel par défaut');
  assert.equal(socle.state.budgets[autre.budgetId].essential, undefined, 'aucune colonne financement dupliquée sur MB_budgets');
  assert.equal(created.detail.budget.essential, true);
  assert.equal(autre.detail.budget.essential, false);
  await rejects(P(socle).createProject(ctx, { requestKey: key('prj'), title: 'X', essential: 'oui' }), 'VALIDATION');

  // Le choix se change avec les réglages du projet (comme le taux horaire).
  const rev = P(socle).projectDetail(ctx, autre.coreProjectId).budget.revision;
  await P(socle).setTaskCost(ctx, autre.budgetId, { expectedRevision: rev, essential: true });
  assert.equal(P(socle).projectDetail(ctx, autre.coreProjectId).budget.essential, true);
});
