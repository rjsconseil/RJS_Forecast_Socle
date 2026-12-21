// Vocabulaire de RJS_Forecast (Réglages › Vocabulaire) : mots du site et verbes des boutons, paramètres globaux
// du grand noyau ; aucun mot refusé ni verbe écarté dans les sources du site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeSocle, rejects } from './helpers.mjs';
import { MOTS_ORIGINE, VERBES_ORIGINE } from '../src/moteur/m_reglages/m_vocabulaire.mjs';
import { releveVocabulaire } from '../../scripts/vocabulaire.mjs';

test('vocabulaire : valeurs d’origine, réglage global, garde-fous et retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const v = () => admin.vocabulaire({});
  assert.ok(v().mots.length >= 25);
  assert.equal(v().mots.find((m) => m.mot === 'Poste').refuses.includes('centre de coût'), true);
  assert.equal(v().verbes.find((x) => x.verbe === 'Ouvrir').ecartes.includes('Voir'), true);
  assert.deepEqual(v().familles, [...new Set(MOTS_ORIGINE.map((m) => m.famille))]);
  const rev = (k) => v().parameters.find((p) => p.key === k).revision;

  const mots = structuredClone(v().mots);
  await rejects(admin.setParameter('vocabulaire.mots', { value: [...mots, { ...mots[0] }], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('vocabulaire.mots', { value: [{ ...mots[0], famille: 'Inconnue' }], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('vocabulaire.mots', { value: [{ ...mots[0], refuses: [mots[1].mot] }, mots[1]], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('vocabulaire.verbes', { value: [{ verbe: 'ouvrir', sens: 'x', ecartes: [] }], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('vocabulaire.verbes', { value: [{ verbe: 'Ouvrir', sens: 'x', ecartes: ['Créer'] }, { verbe: 'Créer', sens: 'y', ecartes: [] }], expectedRevision: 0 }), 'VALIDATION');

  mots[0] = { ...mots[0], definition: 'Une définition réglée.' };
  await admin.setParameter('vocabulaire.mots', { value: mots, expectedRevision: rev('vocabulaire.mots') });
  const after = (await reload()).modules.administration;
  assert.equal(after.vocabulaire({}).mots[0].definition, 'Une définition réglée.');
  const r = after.vocabulaire({}).parameters.find((p) => p.key === 'vocabulaire.mots').revision;
  await after.resetParameter('vocabulaire.mots', { expectedRevision: r });
  assert.equal(after.vocabulaire({}).mots[0].definition, MOTS_ORIGINE[0].definition);
});

test('vocabulaire : le lexique du site (lexicon.ts) suit les verbes du grand noyau', async () => {
  const lexicon = await readFile(new URL('../../web/src/app/bpm/ui/lexicon.ts', import.meta.url), 'utf8');
  const verbs = [.../BPM_VERBS = \[([\s\S]*?)\]/.exec(lexicon)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(verbs, VERBES_ORIGINE.map((v) => v.verbe));
  const block = /BPM_RETIRED_VERBS[^{]*\{([\s\S]*?)\};/.exec(lexicon)[1];
  const retired = [...block.matchAll(/'?([A-ZÀ-Ü][\p{L} ]*?)'?\s*:/gu)].map((m) => m[1]).sort();
  assert.deepEqual(retired, VERBES_ORIGINE.flatMap((v) => v.ecartes).sort());
});

test('vocabulaire : aucun mot refusé ni verbe écarté dans les textes du site', async () => {
  const r = await releveVocabulaire();
  assert.ok(r.refuses >= 1 && r.ecartes >= 10);
  assert.deepEqual(r.trouves.map((t) => `${t.ou} ${t.texte}`), []);
});
