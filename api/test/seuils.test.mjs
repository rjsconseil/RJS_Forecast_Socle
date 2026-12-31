// Seuils et règles (Réglages › Paramètres du site) : paramètres globaux du grand noyau, lus par le serveur et le site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSocle, makeUser, rejects } from './helpers.mjs';
import { DEFAULT_PROJECTION } from '../src/modules/patrimoine/objectives.mjs';
import { jaugesOf } from '../../m_moteur/api/m_settings/m_thresholds.mjs';
import { capLevelOf, capReport, isNearCap } from '../src/modules/budget/lines.mjs';
import { weatherOf, weatherRule } from '../src/modules/mon-projet-de-vie/meteo.mjs';

test('seuils : valeurs d’origine, réglage global, garde-fous des jauges et retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const seuils = () => admin.seuils({}).seuils;
  assert.deepEqual(seuils(), { jauges: { mid: 50, high: 75, near: 90 }, meteoOrage: 2, horizonPrevisions: 30, horizonObjectifs: 365, retardEcart: 25, clotureProche: 3, epargneAtteinte: 100,
    borneRendement: { min: -50, max: 50 }, borneInflation: { min: -20, max: 50 }, borneHorizon: { min: 1, max: 80 }, defautHorizon: 20, defautInflation: 2, reportCycles: 24, horizonEngage: 365, fenetreCalendrier: 400,
    couleurs: { succes: '', attention: '', danger: '' },
    couleursJauges: { bas: '', moyen: '', haut: '', proche: '', depasse: '' },
    couleursSections: { quotidien: '', projets: '', budget: '', patrimoine: '', cycles: '' },
    couleursCalendrier: { positif: '', negatif: '', neutre: '' }, couleursPalette: {} });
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

test('couleurs des niveaux, des sections et du calendrier : chaque palette se règle, couleur par couleur', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  for (const [key, champs] of [['couleur.jauges', ['bas', 'moyen', 'haut', 'proche', 'depasse']], ['couleur.sections', ['quotidien', 'projets', 'budget', 'patrimoine', 'cycles']], ['couleur.calendrier', ['positif', 'negatif', 'neutre']]]) {
    const vide = Object.fromEntries(champs.map((c) => [c, '']));
    await rejects(admin.setParameter(key, { value: { ...vide, [champs[0]]: 'bleu' }, expectedRevision: 0 }), 'VALIDATION');
    await rejects(admin.setParameter(key, { value: { [champs[0]]: '' }, expectedRevision: 0 }), 'VALIDATION');
    await admin.setParameter(key, { value: { ...vide, [champs[1]]: '#1A2B3C' }, expectedRevision: 0 });
    assert.equal(socle.parameters.effective(socle.stateOf({}), key).group, 'Couleurs');
  }
  const s = admin.seuils({}).seuils;
  assert.equal(s.couleursJauges.moyen, '#1A2B3C');
  assert.equal(s.couleursSections.projets, '#1A2B3C');
  assert.equal(s.couleursCalendrier.negatif, '#1A2B3C');
});

test('palette du site : chaque couleur se règle par son jeton, « #rrggbb » ou « #rrggbbaa »', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  assert.deepEqual(admin.seuils({}).seuils.couleursPalette, {});
  await rejects(admin.setParameter('couleur.palette', { value: { 'palette-gris-96': 'gris' }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('couleur.palette', { value: { '--palette-gris-96': '#123456' }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('couleur.palette', { value: { 'status-danger': '#123456' }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('couleur.palette', { value: [], expectedRevision: 0 }), 'VALIDATION');
  await admin.setParameter('couleur.palette', { value: { 'palette-gris-96': '#123456', 'palette-noir-a20': '#00000033' }, expectedRevision: 0 });
  assert.deepEqual(admin.seuils({}).seuils.couleursPalette, { 'palette-gris-96': '#123456', 'palette-noir-a20': '#00000033' });
  assert.equal(socle.parameters.effective(socle.stateOf({}), 'couleur.palette').group, 'Couleurs');
});

test('contrôle des couleurs : aucune couleur écrite en dur hors des jetons au-delà du plafond', async () => {
  const { releveCouleurs, verifier, plafond } = await import('../../scripts/controle-couleurs.mjs');
  const releve = releveCouleurs();
  assert.deepEqual(verifier(releve), []);
  assert.ok(releve.length <= plafond());
  assert.ok(!releve.some((r) => r.fichier === 'web/src/app/core/seuils.ts'), 'les palettes d’origine ne sont pas comptées');
  assert.ok(!releve.some((r) => r.fichier === 'web/src/app/bpm/life/closing-journal.ts' && /data-part/.test(r.code)), 'les teintes de section passent par leurs jetons');
  assert.ok(!releve.some((r) => /^\s*--[\w-]+\s*:/.test(r.code)), 'une définition de jeton n’est pas comptée');
  const { lirePalette, paletteTs, PALETTE_TS } = await import('../../scripts/controle-couleurs.mjs');
  const palette = lirePalette();
  assert.ok(palette.length > 100 && palette.every((p) => /^#[0-9a-f]{6}$/.test(p.hex) && /^(?:[0-9a-f]{2})?$/.test(p.alpha) && p.famille));
  assert.equal(new Set(palette.map((p) => p.nom)).size, palette.length, 'un nom par couleur');
  assert.equal(fs.readFileSync(PALETTE_TS, 'utf8'), paletteTs(palette), 'core/palette.ts suit la palette du site');
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
});

test('bornes de saisie : rendement, inflation et horizon réglés pour tout le site, appliqués aux hypothèses', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await makeUser(socle, { anchorDay: 1, cycleStartDate: '2026-08-01' });
  const rev = (k) => admin.seuils({}).parameters.find((p) => p.key === k).revision;

  await rejects(socle.modules['mon-projet-de-vie'].updateVision(ctx, { expectedRevision: 1, annualReturnPct: 60 }), 'VALIDATION');
  await rejects(admin.setParameter('borne.rendement', { value: { min: 10, max: 5 }, expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('borne.rendement', { value: { min: -200, max: 5 }, expectedRevision: 0 }), 'VALIDATION');
  await admin.setParameter('borne.rendement', { value: { min: -50, max: 80 }, expectedRevision: rev('borne.rendement') });
  await admin.setParameter('borne.horizon', { value: { min: 1, max: 10 }, expectedRevision: rev('borne.horizon') });
  socle.stateOf({});
  await socle.modules['mon-projet-de-vie'].updateVision(ctx, { expectedRevision: 1, annualReturnPct: 60 });
  await rejects(socle.modules['mon-projet-de-vie'].updateVision(ctx, { expectedRevision: 2, horizonYears: 20 }), 'VALIDATION');

  // Valeurs par défaut des hypothèses : celles du réglage, lues à chaque usage.
  await admin.setParameter('defaut.projection.horizon', { value: 7, expectedRevision: 0 });
  socle.stateOf({});
  assert.deepEqual({ ...DEFAULT_PROJECTION }.horizonYears, 7);
  assert.equal(DEFAULT_PROJECTION.inflationPct, 2);
});

test('limites de structure : gardées dans le code, appliquées aux saisies et montrées avec les seuils', async () => {
  const { LIMITES_DE_STRUCTURE, limiteDeStructure } = await import('../../m_moteur/api/m_settings/m_thresholds.mjs');
  const { cycleFields } = await import('../src/modules/cycle/cycle-policy.mjs');
  assert.deepEqual(LIMITES_DE_STRUCTURE.map((l) => [l.cle, l.min, l.max]), [['cycle.jourDAncrage', 1, 28], ['objectif.periodesSurplus', 1, 600]]);
  assert.throws(() => limiteDeStructure('inconnue'), /Limite de structure inconnue/);
  assert.equal(cycleFields({ anchorDay: 28, startDate: '2026-01-28' }).anchorDay, 28);
  assert.throws(() => cycleFields({ anchorDay: 29, startDate: '2026-01-29' }), /anchorDay/);
  const { socle } = await makeSocle();
  try {
    const r = socle.modules.administration.seuils({});
    assert.deepEqual(r.limites.map((l) => l.cle), ['cycle.jourDAncrage', 'objectif.periodesSurplus']);
    assert.ok(r.limites.every((l) => l.label && l.raison && l.unit));
  } finally {
    await socle.close();
  }
});
