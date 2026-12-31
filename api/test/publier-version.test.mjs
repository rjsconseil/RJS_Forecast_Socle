// Publication d'une version sur GitHub (scripts/livraison/publier-version.mjs) : GitHub est simulé, rien n'est publié.
import assert from 'node:assert/strict';
import test from 'node:test';
import { decrireVersion, preparerNotes, publier, trouverNotes } from '../../scripts/livraison/publier-version.mjs';

const demande = { version: '1.1.0', texte: '# Titre\n\nContenu.', depot: 'essai/depot', commit: 'abc', jeton: 'jeton' };
const github = (...reponses) => {
  const appels = [];
  return { appels, appeler: async (url, options) => { appels.push({ url, ...options }); return reponses.shift(); } };
};

test('une version donne son étiquette et son fichier de notes', () => {
  assert.deepEqual(decrireVersion('1.1.0'), { etiquette: 'v1.1.0', titre: 'RJS Forecast 1.1', notes: 'docs/VERSION-1.1.md' });
  assert.equal(decrireVersion('1.1.2').notes, 'docs/VERSION-1.1.2.md');
  assert.throws(() => decrireVersion('1.1'), /mal formée/);
});

test('les notes d’une ancienne version se lisent dans docs/archives/versions', () => {
  const dans = (...fichiers) => (f) => fichiers.includes(f);
  assert.equal(trouverNotes('docs/VERSION-1.3.md', dans('docs/VERSION-1.3.md')), 'docs/VERSION-1.3.md');
  assert.equal(trouverNotes('docs/VERSION-1.3.md', dans('docs/archives/versions/VERSION-1.3.md')), 'docs/archives/versions/VERSION-1.3.md');
  assert.equal(trouverNotes('docs/VERSION-9.9.md', dans()), null);
});

test('les notes perdent leur titre et leurs liens pointent vers la version', () => {
  const notes = preparerNotes('# Titre\n\n[a](../README.md) [b](socle/X.md#y) [c](https://exemple.fr) [d](#ici)', { depot: 'e/d', etiquette: 'v1.1.0', fichier: 'docs/VERSION-1.1.md' });
  assert.equal(notes, '[a](https://github.com/e/d/blob/v1.1.0/README.md) [b](https://github.com/e/d/blob/v1.1.0/docs/socle/X.md#y) [c](https://exemple.fr) [d](#ici)');
});

test('une version déjà étiquetée n’est pas republiée', async () => {
  const { appels, appeler } = github({ ok: true, status: 200 });
  assert.equal(await publier({ ...demande, appeler }), 'existante');
  assert.equal(appels.length, 1);
});

test('une version nouvelle est publiée sur le commit fusionné', async () => {
  const { appels, appeler } = github({ ok: false, status: 404 }, { ok: true, status: 201 });
  assert.equal(await publier({ ...demande, appeler }), 'publiee');
  assert.equal(appels[1].method, 'POST');
  assert.deepEqual(JSON.parse(appels[1].body), { tag_name: 'v1.1.0', target_commitish: 'abc', name: 'RJS Forecast 1.1', body: 'Contenu.' });
});

test('un refus de GitHub arrête la publication', async () => {
  await assert.rejects(publier({ ...demande, appeler: github({ ok: false, status: 403 }).appeler }), /refusée par GitHub \(403\)/);
  await assert.rejects(publier({ ...demande, appeler: github({ ok: false, status: 404 }, { ok: false, status: 422, text: async () => 'refus' }).appeler }), /422\) : refus/);
});
