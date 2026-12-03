// Seuils et règles (Réglages › Paramètres du site) : paramètres globaux du grand noyau, lus par le serveur et le site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, rejects } from './helpers.mjs';
import { jaugesOf } from '../src/socle/seuils.mjs';
import { capLevelOf, capReport, isNearCap } from '../src/modules/budget/lines.mjs';
import { weatherOf, weatherRule } from '../src/modules/bpm/meteo.mjs';

test('seuils : valeurs d’origine, réglage global, garde-fous des jauges et retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const seuils = () => admin.seuils({}).seuils;
  assert.deepEqual(seuils(), { jauges: { mid: 50, high: 75, near: 90 }, meteoOrage: 2, horizonPrevisions: 30, horizonObjectifs: 365, retardEcart: 25, epargneAtteinte: 100, couleurs: { succes: '', attention: '', danger: '' } });
  const rev = (k) => admin.seuils({}).parameters.find((p) => p.key === k).revision;

  await rejects(admin.setParameter('seuil.jauges', { value: { mid: 80, high: 75, near: 90 }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('seuil.jauges', { value: { mid: 0, high: 75, near: 90 }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('seuil.jauges', { value: { mid: 50, high: 75 }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('seuil.meteo.orage', { value: 0, expectedRevision: 0 }), 'VALIDATION');
  await admin.setParameter('seuil.jauges', { value: { mid: 40, high: 60, near: 80 }, expectedRevision: rev('seuil.jauges') });
  await admin.setParameter('seuil.meteo.orage', { value: 3, expectedRevision: rev('seuil.meteo.orage') });
  assert.deepEqual(seuils().jauges, { mid: 40, high: 60, near: 80 });
  assert.deepEqual(jaugesOf(socle, socle.stateOf({})), { mid: 40, high: 60, near: 80 });

  // Réglage global : il survit au rechargement ; on revient ensuite aux valeurs d'origine.
  const after = (await reload()).modules.administration;
  assert.equal(after.seuils({}).seuils.meteoOrage, 3);
  const r = after.seuils({}).parameters.find((p) => p.key === 'seuil.jauges').revision;
  await after.resetParameter('seuil.jauges', { expectedRevision: r });
  assert.deepEqual(after.seuils({}).seuils.jauges, { mid: 50, high: 75, near: 90 });
});

test('seuils : les niveaux réglés colorent les plafonds, la météo suit le nombre d’alertes réglé', () => {
  const levels = { mid: 40, high: 60, near: 80 };
  assert.equal(capLevelOf(10000, 7000), 'mid');
  assert.equal(capLevelOf(10000, 7000, levels), 'high');
  assert.equal(capLevelOf(10000, 8500, levels), 'near');
  assert.equal(capLevelOf(10000, 6500, levels), 'high');
  assert.equal(isNearCap(10000, 8500), false);
  assert.equal(isNearCap(10000, 8500, levels), true);
  const report = capReport({ centers: [{ ref: 'std:a', label: 'A', direction: 'charge' }], caps: { 'std:a': 10000 }, realized: [], planned: [], levels });
  assert.deepEqual(report.levels, levels);

  const sig = (...hs) => hs.map((health) => ({ health }));
  assert.equal(weatherOf(sig('alert', 'alert')).key, 'orage');
  assert.equal(weatherOf(sig('alert', 'alert'), 3).key, 'nuages');
  assert.equal(weatherOf(sig('alert', 'alert', 'alert'), 3).key, 'orage');
  assert.equal(weatherOf(sig('alert'), 1).key, 'orage');
  assert.equal(weatherRule(3)[0].when, 'Trois signaux en alerte ou plus.');
  assert.equal(weatherRule(1).some((r) => r.weather === 'nuages'), false);
});

test('couleurs des signaux : « #rrggbb » ou rien (couleur d’origine), réglées pour tout le site', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const p = () => admin.seuils({}).parameters.find((x) => x.key === 'couleur.signaux');
  assert.equal(p().label, 'Couleurs des signaux');
  assert.equal(socle.parameters.effective(socle.stateOf({}), 'couleur.signaux').group, 'Couleurs des signaux');
  await rejects(admin.setParameter('couleur.signaux', { value: { succes: 'vert', attention: '', danger: '' }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('couleur.signaux', { value: { succes: '' }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('couleur.signaux', { value: { succes: '#12345', attention: '', danger: '' }, expectedRevision: 0 }), 'VALIDATION');
  await admin.setParameter('couleur.signaux', { value: { succes: '#0a7f5a', attention: '', danger: '#C0392B' }, expectedRevision: 0 });
  assert.deepEqual(admin.seuils({}).seuils.couleurs, { succes: '#0a7f5a', attention: '', danger: '#C0392B' });
});
