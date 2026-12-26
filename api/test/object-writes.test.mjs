// P2 : une transaction peut lire plusieurs domaines, chaque mutation persistée reste imputable à son propriétaire.
import test from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle } from './helpers.mjs';

async function fixture(t) {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { ctx, bundle } = await camille(socle);
  return { socle, ctx, id: bundle.budgetId, budget: socle.scopeOf('budget').om, bpm: socle.scopeOf('mon-projet-de-vie').om };
}

const untracked = (err) => err.code === 'UNTRACKED_WRITE' && err.details?.principle === 'P2';

test('P2 · une mutation directe d’un objet existant annule toute la commande, journal compris', async (t) => {
  const { socle, ctx, id, bpm } = await fixture(t);
  const before = socle.stateOf(ctx);
  for (const bypass of [
    (tx) => { tx.draft.budgets[id].provenance.command = 'intrusion'; },
    (tx) => { tx.draft.budgets[id] = { ...tx.draft.budgets[id], name: 'Autre' }; },
    (tx) => { tx.draft.budgets = { [id]: { ...tx.draft.budgets[id], name: 'Autre' } }; },
    (tx) => { tx.draft.budgets[id].name = 'Autre'; tx.updated.push({ kind: 'budget', id }); },
    (tx) => { delete tx.draft.budgets; },
  ]) {
    await assert.rejects(bpm.command('intrusion', ctx, {}, (tx) => {
      socle.modules.core.buildProject(tx, { title: 'Ne doit pas survivre' });
      bypass(tx);
      return {};
    }), untracked);
    assert.equal(socle.stateOf(ctx), before);
  }
});

test('P2 · une écriture autorisée ne couvre ni un changement direct, ni une substitution d’identité', async (t) => {
  const { socle, ctx, id, budget } = await fixture(t);
  const before = socle.stateOf(ctx);
  for (const bypass of [
    (tx, obj) => { obj.name = 'Avant'; budget.update(tx, obj, { savingsTargetCents: 100 }); },
    (tx, obj) => { budget.update(tx, obj, { name: 'Prévu' }); obj.provenance.command = 'intrusion'; },
    (tx, obj) => { budget.update(tx, { ...obj }, { name: 'Copie détachée' }); },
    (tx, obj) => { budget.update(tx, obj, { id: 'bud_autre' }); },
    (tx, obj) => { budget.update(tx, obj, { revision: 0 }); },
    (tx) => { const p = socle.modules.core.buildProject(tx, { title: 'Absent' }); delete tx.draft.coreProjects[p.id]; },
  ]) {
    await assert.rejects(budget.command('écriture partielle', ctx, {}, (tx) => {
      bypass(tx, tx.draft.budgets[id]);
      return {};
    }), untracked);
    assert.equal(socle.stateOf(ctx), before);
  }
});

test('P2 · une commande composée autorise plusieurs modifications du même objet et garde un seul identifiant au journal', async (t) => {
  const { socle, ctx, id, budget } = await fixture(t);
  const before = socle.stateOf(ctx);
  await budget.command('deux modifications', ctx, {}, (tx) => {
    assert.equal(tx.before, before);
    const b = tx.draft.budgets[id];
    budget.update(tx, b, { name: 'Nouveau' });
    budget.update(tx, b, { savingsTargetCents: 12300 });
    return {};
  });
  const after = socle.stateOf(ctx);
  assert.equal(after.budgets[id].revision, before.budgets[id].revision + 2);
  assert.equal(after.budgets[id].name, 'Nouveau');
  assert.equal(after.budgets[id].savingsTargetCents, 12300);
  assert.deepEqual(after.journal.at(-1).updated, [id]);
});

test('P2 · les portées des modules métier ne donnent ni écrivain brut ni changement de portée', async (t) => {
  const { socle, bpm } = await fixture(t);
  const scope = socle.scopeOf('mon-projet-de-vie');
  assert.equal(scope.data, scope.store);
  assert.equal(scope.data.mutate, undefined);
  assert.equal(bpm.store, undefined);
  assert.equal(bpm.for, undefined);
  assert.equal(scope.scopeOf, undefined);
  assert.equal(scope.registry.scopes, undefined);
  for (const service of [scope.parameters, scope.metrics, scope.inspector]) assert.equal(service.socle, undefined);
  assert.equal(scope.resetData, undefined);
  assert.equal(typeof socle.scopeOf('object-management').resetData, 'function');
});

test('P2 · la création par un autre domaine ne permet pas de réécrire ses données ni leur provenance', async (t) => {
  const { socle, ctx, bpm } = await fixture(t);
  const before = socle.stateOf(ctx);
  for (const change of [
    (project) => { project.title = 'Autre'; },
    (project) => { project.provenance.command = 'Autre'; },
    (project, tx) => { project.title = 'Autre'; socle.scopeOf('core').om.update(tx, project, {}); },
    (project, tx) => { socle.scopeOf('core').om.completeReference(tx, project, 'title', project.id); },
  ]) {
    await assert.rejects(bpm.command('création', ctx, {}, (tx) => {
      change(socle.modules.core.buildProject(tx, { title: 'Initial' }), tx);
    }), untracked);
    assert.equal(socle.stateOf(ctx), before);
  }
});

test('P2 · compléter un lien de création ne permet pas de remplacer une référence déjà attribuée', async (t) => {
  const { socle, ctx } = await fixture(t);
  const core = socle.scopeOf('core').om;
  const before = socle.stateOf(ctx);
  await assert.rejects(core.command('substitution', ctx, {}, (tx) => {
    const a = socle.modules.core.buildProject(tx, { title: 'Source' });
    const b = socle.modules.core.buildProject(tx, { title: 'Autre' });
    const task = core.create(tx, 'task', { projectId: a.id });
    task.projectId = null;
    core.completeReference(tx, task, 'projectId', b.id);
  }), untracked);
  assert.equal(socle.stateOf(ctx), before);
});

test('P2 · un traitement asynchrone ne peut pas continuer une écriture après le contrôle', async (t) => {
  const { socle, ctx, budget, id } = await fixture(t);
  const before = socle.stateOf(ctx);
  const differe = async (tx) => {
    const obj = tx.draft.budgets[id];
    budget.update(tx, obj, { name: 'Avant' });
    await Promise.resolve();
    obj.name = 'Après';
  };
  await assert.rejects(budget.command('différé', ctx, {}, differe), /synchrone/);
  await assert.rejects(() => budget.simulate('différé', ctx, {}, differe), /synchrone/);
  assert.equal(socle.stateOf(ctx), before);
});
