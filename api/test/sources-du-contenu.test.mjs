// Sources du contenu (Réglages › RJSF TM › Sources du contenu) : d'où vient chaque trou d'un texte du catalogue
// (statique, terme standard, saisie, base, calcul, écran, liste, format, accord), tiré du dépôt à chaque lecture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entreesDeLObjet, rangerLaValeur, SOURCES, sourcesDesTextes } from '../src/socle/rjsf-texte/sources.mjs';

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
