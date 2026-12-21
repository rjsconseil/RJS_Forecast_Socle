// Carte des réglages : chaque page du site, son écran, et les réglages qui la pilotent ; pour chaque réglage, ses pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carteDuDepot } from '../../scripts/controle-carte.mjs';
import { routesDuSite } from '../src/moteur/m_services/m_introspection/m_carte_reglages.mjs';
import { camille, makeSocle } from './helpers.mjs';
import fs from 'node:fs';
import path from 'node:path';

const carte = await carteDuDepot();
const page = (url) => carte.pages.find((p) => p.url === url);

test('carte : chaque page du menu a son écran, nommé comme dans le menu', () => {
  assert.deepEqual(carte.pagesSansEcran, []);
  for (const url of ['/bpm-astra', '/bpm-astra/mouvements', '/bpm-astra/calendrier', '/bpm-astra/projets', '/bpm-astra/bilans', '/reglages/formats']) {
    assert.ok(page(url), `page ${url} absente de la carte`);
  }
  const reglages = carte.pages.filter((p) => p.section === 'reglages');
  assert.ok(reglages.every((p) => p.url.startsWith('/reglages/') && p.ecran.startsWith('reglages/pages/')));
  assert.equal(page('/reglages/textes').label, 'RJSF TM');
  assert.equal(page('/bpm-astra/bilans').label, 'Bilans');
  assert.equal(page('/bpm-astra/bilans').section, 'cycles');
  assert.equal(page('/bpm-astra/plafonds/postes').label, 'Plafonds', 'un écran secondaire porte le nom de sa page');
  assert.equal(page('/bpm-astra/pilotage').application, true, 'les pages des applications autonomes sont comptées');
});

test('carte : les pages de Mon projet de vie, nommées par leurs clés de texte, avec leur écran propre ou partagé', () => {
  const accueil = page('/mon-projet-de-vie');
  assert.equal(accueil.label, 'Mon quotidien', 'le nom vient du catalogue des textes (RJSF TM)');
  assert.equal(accueil.section, 'mon-projet-de-vie');
  assert.equal(accueil.ecran, 'mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.ts', 'un écran propre, copié dans l’interface');
  assert.equal(page('/mon-projet-de-vie/bilans').ecran, 'mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts', 'la copie de l’étape remplace l’écran partagé');
  for (const p of carte.pages.filter(x => x.section === 'mon-projet-de-vie')) {
    assert.ok(p.ecran?.startsWith('mon-projet-de-vie/pages/'), `${p.url} : écran propre requis`);
    assert.ok(!p.url.includes('/plafonds'), p.url);
  }
  const mouvements = page('/mon-projet-de-vie/mouvements');
  for (const ecran of ['mpv-plafonds.page.ts', 'mpv-postes.page.ts', 'mpv-poste.page.ts']) {
    assert.ok(mouvements.composants.some((file) => file.endsWith('/' + ecran)), ecran + ' est piloté depuis Mouvements');
  }
  assert.ok(page('/mon-projet-de-vie/projets/:id'), 'les fiches sont des pages de la carte');
  assert.ok(accueil.reglages.textes.includes('libelle.site.journey.mon-parcours'), 'les textes de l’écran propre sont reliés à sa page');
});

test('carte : une route écrite sur plusieurs lignes est résolue', () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.carte-'));
  try {
    const f = path.join(dir, 'routes.ts');
    fs.writeFileSync(path.join(dir, 'ecran.ts'), '');
    fs.writeFileSync(f, "const charge = () => import('./ecran').then(m => m.E);\nexport const R = [{\n  path: 'a/b',\n  title: 'x',\n  loadComponent: charge,\n}];\n");
    assert.equal(routesDuSite([f]).get('a/b'), path.join(dir, 'ecran.ts'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('carte : les réglages employés par une page, et les pages de chaque réglage', () => {
  const bilans = page('/bpm-astra/bilans');
  assert.ok(bilans.reglages.seuils.includes('seuil.epargne.atteinte'), 'Bilans juge l’épargne avec le seuil réglé');
  assert.ok(bilans.reglages.formats.includes('format.pourcentage.decimales'));
  assert.ok(bilans.reglages.textes.length > 10);
  assert.ok(bilans.reglages.termes.includes('TS_Cycle'), 'les termes du dictionnaire viennent des textes de la page');
  // Sens inverse : la carte dit où agit le réglage.
  assert.ok(carte.reglages.seuils['seuil.epargne.atteinte'].includes('/bpm-astra/bilans'));
  for (const [fam, map] of Object.entries(carte.reglages)) {
    for (const [cle, urls] of Object.entries(map)) for (const url of urls) assert.ok(page(url).reglages[fam].includes(cle), `${fam} ${cle} ↔ ${url}`);
  }
  assert.ok(carte.totaux.textes > 1000, 'la plupart des textes du catalogue sont reliés à une page');
});

test('carte : servie à l’administration par GET /api/admin/reglages/carte', async () => {
  const { socle } = await makeSocle();
  await camille(socle);
  const servie = socle.modules.administration.carteDesReglages();
  assert.equal(servie.totaux.pages, carte.totaux.pages);
  assert.deepEqual(Object.keys(servie.reglages), carte.familles.map((f) => f.cle));
});
