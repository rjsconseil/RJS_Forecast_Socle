// RJSF Texte Management : le moteur des phrases à trous (valeurs, termes du dictionnaire du socle, accords), le
// dictionnaire transverse (clés stables, genre, pluriel), l'inventaire des situations et la page de réglage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle, rejects } from './helpers.mjs';
import { composer, ecrireTerme, plurielDe, trousDe, cleDeMot, cleGenerique, cleEnVigueur, migrerTrous } from '../../m_moteur/shared/m_text.mjs';
import {
  accord, AMBIGUITES, declarerSituation, DICTIONNAIRE_ORIGINE, phrase, situation, SITUATIONS, terme, TEXTES_ORIGINE, validateTextes,
} from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import { formesDuDictionnaire, remplacerTermes, termesInconnus } from '../../scripts/rjsf-termes.mjs';
import { readFileSync } from 'node:fs';
import { CLES_RENOMMEES, declarerTermesEmployes, MOTS_ORIGINE, motsComplets, validateMots } from '../../m_moteur/api/m_settings/m_vocabulary.mjs';

const T = {
  poste: { mot: 'Poste', genre: 'm' },
  echeance: { mot: 'Échéance', genre: 'f' },
  periode: { mot: 'Période', genre: 'f' },
  'projet-de-vie': { mot: 'Projet de vie', genre: 'm' },
  'grand-noyau': { mot: 'Grand noyau', genre: 'm' },
  cheval: { mot: 'Cheval', genre: 'm', pluriel: 'Chevaux' },
};

test('moteur : valeurs, termes et leurs formes, accords, majuscule de début de phrase', () => {
  assert.equal(composer('{Terme:poste|un} de dépenses', {}, T), 'Un poste de dépenses');
  assert.equal(composer('{terme:poste|un} de dépenses', {}, T), 'un poste de dépenses');
  assert.equal(composer('Sans {terme:poste|les} ni {terme:echeance|le}.', {}, T), 'Sans les postes ni l’échéance.');
  assert.equal(composer('Fin. {Terme:periode|le} suivante, {Terme:echeance|le}', {}, T), 'Fin. La période suivante, L’échéance');
  assert.equal(composer('Ajouter {terme:periode|au} cycle, {terme:echeance|du} jour, {terme:poste|du} mois, {terme:echeance|de} demain', {}, T),
    'Ajouter à la période cycle, de l’échéance jour, du poste mois, d’échéance demain');
  assert.equal(composer('{Terme:projet-de-vie|pluriel}, {terme:grand-noyau|pluriel}, {terme:cheval|des}', {}, T), 'Projets de vie, grands noyaux, des chevaux');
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

test('mots du dictionnaire en trous sur demande : article, nombre, casse gardée, ambiguïtés de genre ; la langue courante reste en clair', () => {
  const mots = Object.entries(T).map(([cle, m]) => ({ cle, ...m }));
  const d = formesDuDictionnaire(mots);
  const r = (x) => remplacerTermes(x, d);
  assert.equal(r('Le poste et les postes, l’échéance, d’échéance, à la période, aux postes').texte,
    '{Terme:poste|le} et {terme:poste|les}, {terme:echeance|le}, {terme:echeance|de}, {terme:periode|au}, aux {terme:poste|pluriel}');
  assert.equal(r('Projets de vie : 2 postes').texte, '{Terme:projet-de-vie|pluriel} : 2 {terme:poste|pluriel}');
  // Un trou existant n'est pas touché ; un mot en majuscule après un article garde l'article en clair (noté).
  assert.equal(r('{accord:n|poste|postes} {terme:poste}').texte, '{accord:n|poste|postes} {terme:poste}');
  const p = r('le Poste de sa période');
  assert.equal(p.texte, 'le {Terme:poste} de sa {terme:periode}');
  assert.deepEqual(p.articlesEnClair, [['poste', 'le Poste'], ['periode', 'sa période']]);
  // L'affichage avec le dictionnaire d'origine est celui d'avant.
  for (const x of ['Le poste et les postes', 'L’échéance du Grand noyau', 'Sans plafond ni échéances']) {
    assert.equal(composer(r(x).texte, {}, T), x);
  }
  // Tout le catalogue : chaque trou de terme nomme une clé générique du dictionnaire (npm run rjsf:termes -- --verifier).
  const dictionnaire = JSON.parse(readFileSync(new URL('../../shared/rjsf-texte/dictionnaire-du-socle.json', import.meta.url), 'utf8'));
  const cles = new Set(dictionnaire.mots.map((m) => m.cle));
  assert.deepEqual(TEXTES_ORIGINE.flatMap((t) => termesInconnus(t.texte, cles).map((c) => `${t.cle} : ${c}`)), [], 'npm run rjsf:termes -- --verifier');
  // Un mot écrit en clair est de la langue courante : le moteur ne le remplace jamais, même si le terme standard change.
  const renomme = { TS_Poste: { mot: 'Rubrique', genre: 'f' } };
  assert.equal(composer('Le poste de travail, {terme:TS_Poste|le} du budget.', {}, renomme), 'Le poste de travail, la rubrique du budget.');
  assert.ok(AMBIGUITES.length > 0 && AMBIGUITES.every((a) => ['sens', 'genre', 'affichage'].includes(a.raison)));
});

test('dictionnaire du socle : clés génériques TS_, genre, mots anciens complétés, terme employé jamais retiré', () => {
  assert.equal(DICTIONNAIRE_ORIGINE.TS_Poste.mot, 'Poste');
  assert.equal(DICTIONNAIRE_ORIGINE.TS_Echeance.genre, 'f');
  assert.equal(new Set(MOTS_ORIGINE.map((m) => m.cle)).size, MOTS_ORIGINE.length);
  // Chaque terme standard a une clé générique : TS_ + le mot d'origine, sans accent ni espace.
  for (const m of MOTS_ORIGINE) assert.equal(m.cle, cleGenerique(m.mot), m.mot);
  assert.equal(terme('TS_Poste', 'le'), 'le poste');
  assert.equal(terme('TS_EpargneVisee', 'du'), 'de l’épargne visée');
  // Une ancienne clé (réglage ou code d'avant les clés génériques) suit la clé en vigueur.
  assert.equal(terme('poste', 'le'), 'le poste');
  assert.equal(cleEnVigueur('jour-d-ancrage', CLES_RENOMMEES), 'TS_JourDAncrage');
  assert.throws(() => terme('inconnu'));
  assert.equal(accord(1, 'tâche', 'tâches'), 'tâche');
  assert.equal(accord(4, 'tâche', 'tâches'), 'tâches');
  // Un réglage enregistré avant les phrases à trous n'a ni clé ni genre : le dictionnaire les retrouve par le nom.
  const anciens = MOTS_ORIGINE.map(({ cle, genre, ...m }) => m);
  assert.deepEqual(motsComplets(anciens).map((m) => [m.cle, m.genre]), MOTS_ORIGINE.map((m) => [m.cle, m.genre]));
  validateMots(anciens);
  // Un réglage enregistré avec les anciennes clés (avant TS_) les voit suivre les clés génériques, valeur réglée gardée.
  const avecAnciennesCles = MOTS_ORIGINE.map((m) => ({ ...m, cle: Object.keys(CLES_RENOMMEES).find((a) => CLES_RENOMMEES[a] === m.cle) }));
  assert.equal(avecAnciennesCles.find((m) => m.mot === 'Cycle').cle, 'cycle');
  validateMots(avecAnciennesCles);
  assert.deepEqual(motsComplets(avecAnciennesCles.map((m) => (m.cle === 'cycle' ? { ...m, mot: 'Révolution' } : m))).find((m) => m.cle === 'TS_Cycle').mot, 'Révolution');
  // Renommer un mot garde sa clé ; une clé en double ou un genre inconnu sont refusés.
  validateMots(MOTS_ORIGINE.map((m) => (m.cle === 'TS_Poste' ? { ...m, mot: 'Rubrique' } : m)));
  assert.throws(() => validateMots([...MOTS_ORIGINE, { ...MOTS_ORIGINE[0], mot: 'Autre', cle: MOTS_ORIGINE[0].cle }]), /figure deux fois/);
  assert.throws(() => validateMots(MOTS_ORIGINE.map((m, i) => (i === 0 ? { ...m, genre: 'n' } : m))), /genre/);
  // Un terme employé par les phrases d'origine ne peut pas être retiré.
  declarerTermesEmployes(() => new Set(['TS_Poste']));
  try {
    assert.throws(() => validateMots(MOTS_ORIGINE.filter((m) => m.cle !== 'TS_Poste')), /renommé, pas retiré/);
  } finally {
    declarerTermesEmployes(() => new Set());
  }
});

test('textes réglés : un terme inconnu ou une forme inconnue sont refusés, un terme connu est admis', () => {
  const origine = () => TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte }));
  const avec = (cle, texte) => origine().map((x) => (x.cle === cle ? { cle, texte } : x));
  validateTextes(avec('meteo.plafond.sans', 'Dans le cadre de {terme:TS_Plafond|le}.'));
  // Un texte réglé avec une ancienne clé (avant les clés génériques) reste admis : il suit la clé en vigueur.
  validateTextes(avec('meteo.plafond.sans', 'Dans le cadre de {terme:plafond|le}.'));
  assert.equal(migrerTrous('{Terme:plafond|le} et {terme:TS_Cycle}', CLES_RENOMMEES), '{Terme:TS_Plafond|le} et {terme:TS_Cycle}');
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{terme:licorne}')), /pas dans le dictionnaire/);
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{terme:TS_Plafond|xyz}')), /forme « xyz »/);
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
  assert.equal(d.debug.length, AMBIGUITES.length);
  assert.ok(d.chiffres.termesEmployes >= 28, 'les mots du dictionnaire sont employés par les phrases');
  assert.ok(d.chiffres.accords >= 90);
  assert.equal(d.termes.find((t) => t.cle === 'TS_Echeance').formes.le, 'l’échéance');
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
  const mots = v.mots.map((m) => (m.cle === 'TS_Poste' ? { ...m, mot: 'Rubrique', genre: 'f' } : m));
  await admin.setParameter('vocabulaire.mots', { value: mots, expectedRevision: v.parameters[0].revision });
  admin.rjsfTexte({});
  assert.equal(terme('TS_Poste', 'le'), 'la rubrique');
  assert.ok(TEXTES_ORIGINE.some((t) => /\{[Tt]erme:TS_Poste/.test(t.texte) && /Rubrique|rubrique/.test(phrase(t.cle, {}))), 'un texte qui emploie {terme:poste} écrit « rubrique »');
  assert.equal(admin.textes({}).termes.TS_Poste.mot, 'Rubrique');
});

test('clé générique renommée (version majeure) : dictionnaire, catalogue et anciennes clés suivent', async () => {
  const { renommer } = await import('../../scripts/rjsf-renommer-cle.mjs');
  const dictionnaire = { mots: [{ cle: 'TS_Cycle', mot: 'Cycle', genre: 'm' }, { cle: 'TS_Poste', mot: 'Poste', genre: 'm' }], clesRenommees: { cycle: 'TS_Cycle' } };
  const catalogue = { textes: [{ cle: 'a', texte: '{Terme:TS_Cycle|le} et {terme:TS_Poste}' }] };
  const r = renommer({ dictionnaire, catalogue, ambiguites: { ambiguites: [{ cle: 'a', terme: 'TS_Cycle', raison: 'sens' }] } }, { TS_Cycle: 'TS_Revolution' });
  assert.deepEqual(r.dictionnaire.mots.map((m) => m.cle), ['TS_Revolution', 'TS_Poste']);
  assert.deepEqual(r.dictionnaire.clesRenommees, { cycle: 'TS_Revolution', TS_Cycle: 'TS_Revolution' });
  assert.equal(r.catalogue.textes[0].texte, '{Terme:TS_Revolution|le} et {terme:TS_Poste}');
  assert.equal(r.ambiguites.ambiguites[0].terme, 'TS_Revolution');
  assert.throws(() => renommer({ dictionnaire, catalogue, ambiguites: { ambiguites: [] } }, { TS_Cycle: 'revolution' }), /clé générique/);
  assert.throws(() => renommer({ dictionnaire, catalogue, ambiguites: { ambiguites: [] } }, { TS_Cycle: 'TS_Poste' }), /déjà prise/);
  assert.equal(cleGenerique('Jour d’ancrage'), 'TS_JourDAncrage');
});
