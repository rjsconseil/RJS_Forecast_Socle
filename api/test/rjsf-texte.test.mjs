// RJSF Texte Management : le moteur des phrases à trous (valeurs, termes du dictionnaire du socle, accords), le
// dictionnaire transverse (clés stables, genre, pluriel), l'inventaire des situations et la page de réglage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle, rejects } from './helpers.mjs';
import { composer, ecrireTerme, plurielDe, trousDe, cleDeMot } from '../src/socle/rjsf-texte/moteur.mjs';
import {
  accord, declarerSituation, DICTIONNAIRE_ORIGINE, phrase, situation, SITUATIONS, terme, TEXTES_ORIGINE, validateTextes,
} from '../src/socle/rjsf-texte/index.mjs';
import { declarerTermesEmployes, MOTS_ORIGINE, motsComplets, validateMots } from '../src/socle/vocabulaire.mjs';

const T = {
  poste: { mot: 'Poste', genre: 'm' },
  echeance: { mot: 'Échéance', genre: 'f' },
  periode: { mot: 'Période', genre: 'f' },
  'projet-de-vie': { mot: 'Projet de vie', genre: 'm' },
  'grand-noyau': { mot: 'Grand noyau', genre: 'm' },
  cheval: { mot: 'Cheval', genre: 'm', pluriel: 'Chevaux' },
};

test('moteur : valeurs, termes et leurs formes, accords, majuscule de début de phrase', () => {
  assert.equal(composer('{terme:poste|un} de dépenses', {}, T), 'Un poste de dépenses');
  assert.equal(composer('Sans {terme:poste|les} ni {terme:echeance|le}.', {}, T), 'Sans les postes ni l’échéance.');
  assert.equal(composer('Fin. {terme:periode|le} suivante', {}, T), 'Fin. La période suivante');
  assert.equal(composer('Ajouter {terme:periode|au} cycle, {terme:echeance|du} jour, {terme:poste|du} mois, {terme:echeance|de} demain', {}, T),
    'Ajouter à la période cycle, de l’échéance jour, du poste mois, d’échéance demain');
  assert.equal(composer('{terme:projet-de-vie|pluriel}, {terme:grand-noyau|pluriel}, {terme:cheval|des}', {}, T), 'Projets de vie, grands noyaux, des chevaux');
  for (const [n, attendu] of [[0, '0 plafond dépassé'], [1, '1 plafond dépassé'], [2, '2 plafonds dépassés'], [-3, '-3 plafonds dépassés']]) {
    assert.equal(composer('{n} {accord:n|plafond dépassé|plafonds dépassés}', { n }, T), attendu);
  }
  assert.equal(composer('{n} {accord:n|plafond|plafonds}', { n: 0 }, T, { accordZero: 'pluriel' }), '0 plafonds');
  assert.equal(composer('{n} {terme:poste|#n}', { n: '1 234' }, T), '1 234 postes');
  assert.equal(composer('{n} {terme:poste|#n}', { n: 1 }, T), '1 poste');
  // Valeur absente : le trou reste écrit ; valeur vide : rien ; nombre illisible : le pluriel ; terme inconnu : le trou.
  assert.equal(composer('{a}|{b}|{accord:c|x|xs}|{terme:zz}', { b: null }, T), '{a}||xs|{terme:zz}');
  assert.deepEqual([...trousDe('{a} {terme:poste|#b} {accord:c|x|y} {terme:poste|zz}').valeurs], ['a', 'b', 'c']);
  assert.deepEqual(trousDe('{terme:poste|zz}').formesInconnues, ['zz']);
  assert.equal(plurielDe({ mot: 'Jour d’ancrage' }), 'Jours d’ancrage');
  assert.equal(ecrireTerme({ mot: 'CAF', genre: 'f' }, 'le'), 'la CAF');
  assert.equal(cleDeMot('Jour d’ancrage'), 'jour-d-ancrage');
});

test('dictionnaire du socle : clés stables, genre, mots anciens complétés, terme employé jamais retiré', () => {
  assert.equal(DICTIONNAIRE_ORIGINE.poste.mot, 'Poste');
  assert.equal(DICTIONNAIRE_ORIGINE.echeance.genre, 'f');
  assert.equal(new Set(MOTS_ORIGINE.map((m) => m.cle)).size, MOTS_ORIGINE.length);
  assert.equal(terme('poste', 'le'), 'le poste');
  assert.equal(terme('epargne-visee', 'du'), 'de l’épargne visée');
  assert.throws(() => terme('inconnu'));
  assert.equal(accord(1, 'tâche', 'tâches'), 'tâche');
  assert.equal(accord(4, 'tâche', 'tâches'), 'tâches');
  // Un réglage enregistré avant les phrases à trous n'a ni clé ni genre : le dictionnaire les retrouve par le nom.
  const anciens = MOTS_ORIGINE.map(({ cle, genre, ...m }) => m);
  assert.deepEqual(motsComplets(anciens).map((m) => [m.cle, m.genre]), MOTS_ORIGINE.map((m) => [m.cle, m.genre]));
  validateMots(anciens);
  // Renommer un mot garde sa clé ; une clé en double ou un genre inconnu sont refusés.
  validateMots(MOTS_ORIGINE.map((m) => (m.cle === 'poste' ? { ...m, mot: 'Rubrique' } : m)));
  assert.throws(() => validateMots([...MOTS_ORIGINE, { ...MOTS_ORIGINE[0], mot: 'Autre', cle: MOTS_ORIGINE[0].cle }]), /figure deux fois/);
  assert.throws(() => validateMots(MOTS_ORIGINE.map((m, i) => (i === 0 ? { ...m, genre: 'n' } : m))), /genre/);
  // Un terme employé par les phrases d'origine ne peut pas être retiré.
  declarerTermesEmployes(() => new Set(['poste']));
  try {
    assert.throws(() => validateMots(MOTS_ORIGINE.filter((m) => m.cle !== 'poste')), /renommé, pas retiré/);
  } finally {
    declarerTermesEmployes(() => new Set());
  }
});

test('textes réglés : un terme inconnu ou une forme inconnue sont refusés, un terme connu est admis', () => {
  const origine = () => TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte }));
  const avec = (cle, texte) => origine().map((x) => (x.cle === cle ? { cle, texte } : x));
  validateTextes(avec('meteo.plafond.sans', 'Dans le cadre de {terme:plafond|le}.'));
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{terme:licorne}')), /pas dans le dictionnaire/);
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{terme:plafond|xyz}')), /forme « xyz »/);
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{accord:n|a|b}')), /\{n\} n’existe pas/);
});

test('accords appliqués : les phrases du serveur s’accordent au nombre (plus de « (s) »)', () => {
  assert.equal(phrase('message.sante.entrees.retard', { nombre: 1 }), '1 entrée attendue en retard.');
  assert.equal(phrase('message.sante.entrees.retard', { nombre: 3 }), '3 entrées attendues en retard.');
  assert.equal(phrase('message.sante.resultats.aCloturer', { nombre: 1 }), '1 période terminée à clôturer : son résultat n’est pas encore capitalisé.');
  assert.ok(!TEXTES_ORIGINE.some((t) => /\((s|x|nt)\)/.test(t.texte) && t.texte.startsWith('{nombre} ')), 'un texte « {nombre} …(s) » reste à accorder');
});

test('situations : inventaire complet des phrases de situation, moteur du premier cas qui s’applique', () => {
  const cles = new Set(TEXTES_ORIGINE.map((t) => t.cle));
  const citees = new Set(SITUATIONS.flatMap((s) => s.inventaire.filter((c) => c.texte).map((c) => c.texte)));
  for (const c of citees) assert.ok(cles.has(c), `situation : la phrase ${c} n’existe pas`);
  for (const t of TEXTES_ORIGINE.filter((x) => /^(meteo|message)\./.test(x.cle))) assert.ok(citees.has(t.cle), `la phrase ${t.cle} n’appartient à aucune situation`);
  for (const s of SITUATIONS) for (const c of s.inventaire) assert.ok(['alert', 'watch', 'unknown', 'ok'].includes(c.ton), `${s.cle} : ton ${c.ton}`);

  declarerSituation('essai.solde', [
    { si: (c) => c.solde < 0, texte: 'message.sante.solde.negatif', ton: 'alert' },
    { si: (c) => c.retard > 0, texte: 'message.sante.entrees.retard', ton: 'watch', valeurs: (c) => ({ nombre: c.retard }) },
  ]);
  assert.deepEqual(situation('essai.solde', { solde: -1, retard: 2 }), { cas: 'message.sante.solde.negatif', ton: 'alert', texte: phrase('message.sante.solde.negatif') });
  assert.equal(situation('essai.solde', { solde: 5, retard: 1 }).texte, '1 entrée attendue en retard.');
  assert.equal(situation('essai.solde', { solde: 5, retard: 0 }), null);
  assert.throws(() => declarerSituation('essai.vide', [{ si: () => true, texte: 'pas.une.phrase' }]), /phrase du catalogue/);
  assert.throws(() => situation('inconnue'));
});

test('page RJSF Texte Management : chiffres, situations, réglage de l’accord du zéro et dictionnaire renommé', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  await camille(socle);
  const d = admin.rjsfTexte({});
  assert.equal(d.textesDeLInterface.textes.length, TEXTES_ORIGINE.length);
  assert.equal(d.situations.length, SITUATIONS.length);
  assert.ok(d.chiffres.accords >= 90);
  assert.equal(d.termes.find((t) => t.cle === 'echeance').formes.le, 'l’échéance');
  const r = d.reglages[0];
  assert.equal(r.key, 'rjsf.texte.accordZero');
  assert.equal(phrase('message.sante.entrees.retard', { nombre: 0 }), '0 entrée attendue en retard.');
  await rejects(admin.setParameter(r.key, { value: 'duel', expectedRevision: r.revision }), 'VALIDATION');
  await admin.setParameter(r.key, { value: 'pluriel', expectedRevision: r.revision });
  admin.rjsfTexte({});
  assert.equal(phrase('message.sante.entrees.retard', { nombre: 0 }), '0 entrées attendues en retard.');
  assert.deepEqual(admin.textes({}).reglages, { accordZero: 'pluriel' });

  // Un mot renommé dans le Vocabulaire change le terme partout, sa clé reste.
  const v = admin.vocabulaire({});
  const mots = v.mots.map((m) => (m.cle === 'poste' ? { ...m, mot: 'Rubrique', genre: 'f' } : m));
  await admin.setParameter('vocabulaire.mots', { value: mots, expectedRevision: v.parameters[0].revision });
  admin.rjsfTexte({});
  assert.equal(terme('poste', 'le'), 'la rubrique');
  assert.equal(admin.textes({}).termes.poste.mot, 'Rubrique');
});
