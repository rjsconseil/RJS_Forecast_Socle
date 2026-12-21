// Le catalogue des textes embarqué par le site (clé → texte, sans les familles) est tiré de textes-du-site.json :
// un texte ajouté ou modifié dans le catalogue doit être repris par « npm run textes:site ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CATALOGUE, CATALOGUE_DU_SITE, CATALOGUE_INITIAL, catalogueInitial, catalogueDuSite } from '../src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';

test('catalogue des textes du site : à jour avec textes-du-site.json', () => {
  assert.equal(fs.readFileSync(CATALOGUE_INITIAL, 'utf8'), catalogueInitial());
  assert.equal(fs.readFileSync(CATALOGUE_DU_SITE, 'utf8'), catalogueDuSite(), 'catalogue changé : lancer « npm run textes:site »');
});

test('catalogue des textes du site : les mêmes clés et les mêmes textes, sans les familles', () => {
  const source = JSON.parse(fs.readFileSync(CATALOGUE, 'utf8'));
  const site = JSON.parse(catalogueDuSite(source));
  assert.deepEqual(Object.keys(site.textes), source.textes.map((t) => t.cle));
  for (const t of source.textes) assert.equal(site.textes[t.cle], t.texte, t.cle);
  assert.ok(!JSON.stringify(site.textes).includes('"famille"'));
});
