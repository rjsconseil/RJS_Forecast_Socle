// Les noms d'origine des chiffres affichés d'emblée par le site (web/src/app/core/figure-labels.ts) sont ceux du
// moteur : un seul nom par chiffre, sur toutes les pages (registre des chiffres clés).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { METRICS } from '../src/modules/mon-projet-de-vie/metrics.mjs';
import { makeSocle } from './helpers.mjs';

test('noms des chiffres : le site part des noms du moteur', async () => {
  const source = await readFile(new URL('../../web/src/app/core/figure-labels.ts', import.meta.url), 'utf8');
  const block = /LIBELLES_CHIFFRES[^{]*\{([\s\S]*?)\n\};/.exec(source)[1];
  const site = Object.fromEntries([...block.matchAll(/'([^']+)':\s*'([^']*)'/g)].map((m) => [m[1], m[2]]));
  assert.ok(Object.keys(site).length >= 10);
  const engine = Object.fromEntries(METRICS.map((d) => [d.key, d.label]));
  for (const [key, label] of Object.entries(site)) assert.equal(label, engine[key], key);
});

test('noms des chiffres : lecture ouverte, renommage pris en compte', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  assert.equal(admin.metricLabels(null)['bpm.revenus'], 'Reçu');
  await admin.setParameter('metric-label.bpm.revenus', { value: 'Entrées reçues', expectedRevision: 0 });
  assert.equal(admin.metricLabels(null)['bpm.revenus'], 'Entrées reçues');
  await socle.close();
});
