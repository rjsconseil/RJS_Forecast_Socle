// Deux serveurs sur la même base : une écriture faite par l'un entre les deux lectures de l'autre (les données, puis les
// chiffres calculés par la base) ne doit ni faire échouer l'autre, ni mélanger deux états du même profil.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, makeSocle, operation } from './helpers.mjs';

async function deuxServeurs(t) {
  const { socle: un, pgUrl } = await makeSocle();
  const { ctx } = await camille(un);
  const deux = await createSocle({ pgUrl, modules: SOCLE_MODULES });
  t.after(() => deux.close());
  const depenser = (socle, label) => operation(socle, ctx, { direction: 'charge', label, amount: 10, date: '2026-11-02' });
  /** Le second serveur écrit juste avant que le premier ne lise ses chiffres, `fois` fois. */
  const intercaler = (fois) => {
    const lire = un.store.engine.readScreens.bind(un.store.engine);
    let n = 0;
    t.mock.method(un.store.engine, 'readScreens', async (...args) => {
      if (n < fois) { n += 1; await depenser(deux, `Intercalée ${n}`); }
      return lire(...args);
    });
  };
  const ecran = (pendant = async () => {}) => un.store.within(ctx.userId, async () => {
    const avant = un.store.stateOf(ctx).revision;
    await pendant();
    const { operations } = un.modules['mon-projet-de-vie'].dashboard(ctx);
    return { avant, apres: un.store.stateOf(ctx).revision, libelles: operations.map((o) => o.label) };
  }, { screens: '/api/mon-projet-de-vie/dashboard' });
  return { un, deux, ctx, depenser, intercaler, ecran };
}

test('deux serveurs · un écran lu pendant une écriture ailleurs relit le nouvel état', async (t) => {
  const { un, deux, depenser, intercaler, ecran } = await deuxServeurs(t);
  await depenser(deux, 'Avant');
  intercaler(2);
  const { libelles } = await ecran();
  for (const l of ['Avant', 'Intercalée 1', 'Intercalée 2']) assert.ok(libelles.includes(l), l);
  assert.ok(un.store.stats.retries >= 2);
});

test('deux serveurs · un écran garde le même état du début à la fin, la lecture suivante voit la nouveauté', async (t) => {
  const { un, ctx, depenser, ecran } = await deuxServeurs(t);
  // L'écriture vient d'une autre demande : elle est lancée hors du contexte de la lecture.
  let ecrire;
  const ecrite = new Promise((resolve) => { ecrire = resolve; }).then(() => depenser(un, 'Pendant'));
  const pendant = await ecran(async () => {
    ecrire();
    await ecrite;
    assert.equal(un.store.viewOf(ctx.userId).revision > un.store.stateOf(ctx).revision, true);
  });
  assert.equal(pendant.avant, pendant.apres);
  assert.equal(pendant.libelles.includes('Pendant'), false);
  assert.ok((await ecran()).libelles.includes('Pendant'));
});

test('deux serveurs · une lecture qui écrit elle-même relit ce qu’elle a écrit', async (t) => {
  const { un, depenser, ecran } = await deuxServeurs(t);
  const { avant, apres, libelles } = await ecran(() => depenser(un, 'Dans la lecture'));
  assert.notEqual(avant, apres);
  assert.ok(libelles.includes('Dans la lecture'));
});

test('deux serveurs · une commande dont les données viennent de changer repart du nouvel état', async (t) => {
  const { un, deux, depenser, intercaler, ecran } = await deuxServeurs(t);
  await depenser(deux, 'Avant');
  intercaler(1);
  await depenser(un, 'La mienne');
  const { libelles } = await ecran();
  for (const l of ['Avant', 'Intercalée 1', 'La mienne']) assert.equal(libelles.filter((x) => x === l).length, 1, l);
});
