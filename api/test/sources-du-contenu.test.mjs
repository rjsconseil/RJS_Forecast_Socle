// Sources du contenu (Réglages › RJSF TM › Sources du contenu) : d'où vient chaque trou d'un texte du catalogue
// (statique, terme standard, saisie, base, calcul, écran, liste, format, accord), tiré du dépôt à chaque lecture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../../shared/produit/diagnostics.mjs';
import '../src/produit/champs.mjs';
import { appelsDesTextes, entreesDeLObjet, rangerLaValeur, SOURCES, sourcesDesTextes } from '../../m_moteur/api/m_services/m_text/m_sources.mjs';

test('sources du contenu : les entrées d’un objet de valeurs', () => {
  assert.deepEqual(entreesDeLObjet('{ nom: a.b, total: x | cents, n }'), [
    { nom: 'nom', expression: 'a.b' }, { nom: 'total', expression: 'x | cents' }, { nom: 'n', expression: 'n' },
  ]);
  // Une virgule dans un appel ou un objet imbriqué ne coupe pas l'entrée.
  assert.equal(entreesDeLObjet('{ a: f(x, y), b: { c: 1, d: 2 } }').length, 2);
});

test('sources du contenu : chaque valeur est rangée avec ses formats', () => {
  assert.deepEqual(rangerLaValeur('amountCents | cents').formats, ['montant']);
  assert.equal(rangerLaValeur('amountCents | cents').source, 'saisi');
  assert.equal(rangerLaValeur('label').source, 'saisi');
  assert.deepEqual(rangerLaValeur('percentText(taux)').formats, ['pourcentage']);
  assert.equal(rangerLaValeur('items().length').source, 'ecran');
  assert.equal(rangerLaValeur('reste', 'const reste = a - b;', 'serveur').source, 'calcule');
  assert.equal(rangerLaValeur('quelqueChose').source, 'base');
});

test('sources du contenu : tout le catalogue est rangé et chaque source mène à une page de Réglages', () => {
  const r = sourcesDesTextes();
  assert.ok(r.totaux.textes > 0);
  assert.equal(r.totaux.valeursSansAppel, 0, 'chaque texte à valeurs est appelé quelque part');
  for (const [cle, s] of Object.entries(SOURCES)) assert.ok(s.reglage && s.label, `source ${cle}`);
  for (const t of r.textes) for (const s of t.sources) assert.ok(Object.hasOwn(SOURCES, s), `${t.cle} : ${s}`);
  assert.ok(r.textes.some((t) => t.sources.includes('terme')));
});

test('sources du contenu : un texte à valeurs est trouvé dans le code du site et quand sa clé est choisie', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sources-'));
  const web = path.join(dir, 'web');
  const api = path.join(dir, 'api');
  fs.mkdirSync(web);
  fs.mkdirSync(api);
  // Un gabarit qui choisit sa clé selon l'état, puis un fichier qui appelle texteDuSite sous un alias.
  fs.writeFileSync(path.join(web, 'essai.page.ts'), [
    "import { Component } from '@angular/core';",
    "@Component({ selector: 'x-essai', template: `<p>{{ (enRetard() ? 'essai.en-retard' : 'essai.tous') | texte: { total: items().length } }}</p>` })",
    'export class Essai {}',
  ].join('\n'));
  fs.writeFileSync(path.join(web, 'essai.ts'), [
    "import { texteDuSite } from './textes';",
    'const t = texteDuSite;',
    "export const a = (n: number) => texteDuSite('essai.compte', { nombre: n });",
    "export const b = (ok: boolean, objectif: number) => t(ok ? 'essai.tenu' : 'essai.manque', { objectif });",
    "export const c = () => t('essai.sans-valeur');",
  ].join('\n'));
  try {
    const appels = appelsDesTextes({ webDir: web, apiDir: api });
    for (const cle of ['essai.en-retard', 'essai.tous']) {
      assert.deepEqual(appels.get(cle)?.map((a) => [a.composant, a.ligne, a.valeurs.map((v) => [v.nom, v.source])]), [['Essai', 2, [['total', 'ecran']]]], cle);
    }
    assert.deepEqual(appels.get('essai.compte')?.map((a) => [a.fichier.endsWith('web/essai.ts'), a.ligne, a.valeurs.map((v) => v.nom)]), [[true, 3, ['nombre']]]);
    for (const cle of ['essai.tenu', 'essai.manque']) assert.deepEqual(appels.get(cle)?.map((a) => [a.ligne, a.valeurs.map((v) => v.nom)]), [[4, ['objectif']]], cle);
    // Sans objet de valeurs, ce n'est pas un appel à valeurs.
    assert.equal(appels.has('essai.sans-valeur'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
