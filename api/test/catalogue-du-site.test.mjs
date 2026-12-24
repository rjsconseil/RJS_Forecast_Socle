// Les fichiers tirés du catalogue des textes et du code du site : le catalogue embarqué (clé → texte, sans les familles), les
// textes de la coquille et l'index des textes de chaque interface. Un texte ajouté, modifié ou employé ailleurs doit être
// repris par « npm run textes:site ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CATALOGUE, catalogueDuSite, projectionsPerimees } from '../src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';

test('textes du site : les fichiers tirés du catalogue et du code sont à jour', () => {
  assert.deepEqual(projectionsPerimees().map(([fichier]) => path.basename(fichier)), [], 'textes ou écrans changés : lancer « npm run textes:site »');
});

test('catalogue des textes du site : les mêmes clés et les mêmes textes, sans les familles', () => {
  const source = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8'));
  const site = JSON.parse(catalogueDuSite(source));
  assert.deepEqual(Object.keys(site.textes), source.textes.map((t) => t.cle));
  for (const t of source.textes) assert.equal(site.textes[t.cle], t.texte, t.cle);
  assert.ok(!JSON.stringify(site.textes).includes('"famille"'));
});
