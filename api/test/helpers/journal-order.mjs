import assert from 'node:assert/strict';
import { camille } from '../helpers.mjs';

/** Une même milliseconde dans trois partitions, dans un ordre différent de l'ordre des partitions. */
export async function checkJournalOrder(t, socle, reopen) {
  t.after(() => socle.close());
  const { ctx: a } = await camille(socle);
  const { ctx: b } = await camille(socle, { label: 'Bruno' });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 1000 });
  await socle.om.command('première', b, {}, () => ({}));
  await socle.om.command('deuxième', a, {}, () => ({}));
  await socle.om.command('dernière', null, {}, () => ({}), { anonymous: true });
  const check = (s) => s.store.within(null, () => {
    const entries = s.modules.administration.journal(null, 3);
    assert.equal(new Set(entries.map((e) => e.at)).size, 1);
    assert.deepEqual(entries.map((e) => e.command), ['dernière', 'deuxième', 'première']);
    assert.ok(entries.every((e) => !Object.hasOwn(e, 'seq')));
  });
  await check(socle);
  const restarted = await reopen();
  t.after(() => restarted.close());
  await check(restarted);
}
