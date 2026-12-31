import test from 'node:test';
import assert from 'node:assert/strict';
import { configurationEssais } from '../../scripts/essais-api.mjs';
import { ouvrirBaseEssai, purgerPoolEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('les lanceurs purgent uniquement les pools dont ils sont propriétaires', () => {
  assert.equal(configurationEssais({ SOCLE_ESSAI_POOL: 'externe' }).aPurger, null);
  assert.equal(configurationEssais({ SOCLE_ESSAI_POOL: '0' }).aPurger, null);
  const propre = configurationEssais({});
  assert.equal(propre.aPurger, propre.env.SOCLE_ESSAI_POOL);
  assert.throws(() => configurationEssais({ SOCLE_TEST_CONCURRENCY: '1.5' }), /entier positif/);
});

test('pool désactivé et purge isolée même si deux identifiants se recouvrent', async t => {
  const original = process.env.SOCLE_ESSAI_POOL;
  const id = 'isolation' + process.pid;
  const autre = id + '_bis';
  t.after(async () => {
    if (original === undefined) delete process.env.SOCLE_ESSAI_POOL;
    else process.env.SOCLE_ESSAI_POOL = original;
    await purgerPoolEssais(id);
    await purgerPoolEssais(autre);
  });
  process.env.SOCLE_ESSAI_POOL = '0';
  const frais = await ouvrirBaseEssai();
  await frais.supprimer();
  assert.doesNotMatch(frais.schema, /^essai_pool_/);
  process.env.SOCLE_ESSAI_POOL = autre;
  const premier = await ouvrirBaseEssai();
  await premier.supprimer();
  assert.equal(await purgerPoolEssais(id), 0);
  const second = await ouvrirBaseEssai();
  await second.supprimer();
  assert.equal(second.schema, premier.schema);
  assert.equal(await purgerPoolEssais(autre), 1);
});
