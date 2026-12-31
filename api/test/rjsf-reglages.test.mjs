// RJSF TM branché sur les autres réglages : un trou de phrase peut demander un format (Formats et listes), le nom
// réglé d'un champ, d'un calcul ou d'une saisie (Calculs) et le libellé réglé d'une valeur de liste (Listes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle } from './helpers.mjs';
import { composer, FORMATS_DE_VALEUR, trousDe } from '../../m_moteur/shared/m_text.mjs';
import { composerEnVigueur, TEXTES_ORIGINE, validateTextes } from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import { sourcesDesTextes } from '../../m_moteur/api/m_services/m_text/m_sources.mjs';

test('moteur : trous de format, de nom et de liste, avec et sans outils', () => {
  const outils = {
    formater: (f, v) => `${f}(${v})`,
    nom: (c) => ({ 'champ.paidCents': 'montant réglé' })[c],
    liste: (c, v) => ({ 'recurrences.cadence': { monthly: 'Mensuelle' } })[c]?.[v],
  };
  const t = '{reste|montant} · {Nom:champ.paidCents} · {nom:champ.paidCents} · {liste:recurrences.cadence|cadence} · {nom:inconnu}';
  assert.equal(composer(t, { reste: 1250, cadence: 'monthly' }, {}, undefined, outils),
    'montant(1250) · Montant réglé · montant réglé · Mensuelle · {nom:inconnu}');
  // Sans outils : la valeur telle quelle, le nom reste écrit (l'erreur se voit), la valeur de liste brute.
  assert.equal(composer(t, { reste: 1250, cadence: 'monthly' }), '1250 · {Nom:champ.paidCents} · {nom:champ.paidCents} · monthly · {nom:inconnu}');
  // Valeur vide : rien ; valeur absente : le trou reste écrit.
  assert.equal(composer('[{a|montant}][{b|montant}]', { a: null }, {}, undefined, outils), '[][{b|montant}]');
  const tr = trousDe('{a|montant} {b|zzz} {nom:champ.x} {liste:l|c}');
  assert.deepEqual([...tr.valeurs], ['a', 'b', 'c']);
  assert.equal(tr.formats.get('a'), 'montant');
  assert.deepEqual(tr.formatsInconnus, ['zzz']);
  assert.deepEqual([...tr.noms], ['champ.x']);
  assert.equal(tr.listes.get('c'), 'l');
  assert.ok(FORMATS_DE_VALEUR.includes('pourcentage'));
});

test('serveur : formats, noms et listes en vigueur, réglages suivis ; textes réglés validés', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  await camille(socle);
  socle.stateOf({});
  const t = '{a|montant} · {p|pourcentage} · {d|date} · {Nom:champ.paidCents} · {nom:saisie.label} · {liste:recurrences.cadence|c} · {x|montant}';
  const avant = composerEnVigueur(t, { a: 123456, p: 20.5, d: '2026-11-03', c: 'monthly', x: 'Inconnu' });
  assert.equal(avant.replace(/[\u00a0\u202f]/g, ' '), '1 234,56 € · 20,5 % · 3 nov. 2026 · Payé · libellé · Mensuelle · Inconnu');

  // Les réglages changent la phrase : format des %, nom du champ, libellé de la liste.
  await admin.setParameter('format.pourcentage.decimales', { value: 0, expectedRevision: 0 });
  await admin.setParameter('metric-label.champ.paidCents', { value: 'Déjà payé', expectedRevision: 0 });
  const cadences = admin.listesSysteme({}).listes.find((l) => l.key === 'recurrences.cadence').valeurs.map((x) => (x.cle === 'monthly' ? { ...x, libelle: 'Chaque mois' } : x));
  await admin.setParameter('liste.recurrences.cadence', { value: cadences, expectedRevision: 0 });
  socle.stateOf({});
  const apres = composerEnVigueur('{p|pourcentage} · {Nom:champ.paidCents} · {liste:recurrences.cadence|c}', { p: 20.5, c: 'monthly' });
  assert.equal(apres.replace(/[\u00a0\u202f]/g, ' '), '21 % · Déjà payé · Chaque mois');

  // Un texte réglé ne peut nommer qu'un champ, un calcul ou une saisie connus, une liste connue et un format connu.
  const origine = () => TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte }));
  const avec = (cle, texte) => origine().map((x) => (x.cle === cle ? { cle, texte } : x));
  validateTextes(avec('meteo.plafond.sans', '{Nom:champ.paidCents} et {nom:bpm.revenus}.'));
  assert.throws(() => validateTextes(avec('meteo.plafond.sans', '{nom:licorne}')), /ne nomme aucun/);
  assert.throws(() => validateTextes(avec('meteo.cycle.etat', '{recu|devise}')), /format « devise »/);
  assert.throws(() => validateTextes(avec('meteo.cycle.etat', '{liste:licornes|recu}')), /liste « licornes »/);
  // Le nom d'une saisie est servi au site avec les noms des chiffres.
  assert.ok(Object.keys(admin.metricLabels({})).some((k) => k.startsWith('saisie.')));
});

test('sources du contenu : les trous branchés disent leur format, leur liste et leurs noms', () => {
  const r = sourcesDesTextes([{ cle: 'essai', famille: 'x', texte: '{a|montant} {Nom:saisie.label} {liste:recurrences.cadence|c}' }], new Map());
  const l = r.textes[0];
  assert.deepEqual(l.valeurs.find((v) => v.nom === 'a').formats, ['montant']);
  assert.equal(l.valeurs.find((v) => v.nom === 'c').liste, 'recurrences.cadence');
  assert.deepEqual(l.noms, [{ cle: 'saisie.label', source: 'saisi' }]);
  for (const s of ['format', 'liste', 'saisi']) assert.ok(l.sources.includes(s), s);
});

test('noms d’origine : chaque {nom:} des textes d’origine nomme un champ, un calcul ou une saisie de Réglages › Calculs', async () => {
  const { socle } = await makeSocle();
  socle.stateOf({});
  const { parametreDuNomDe } = await import('../../m_moteur/api/m_services/m_text/m_catalog.mjs');
  const noms = TEXTES_ORIGINE.flatMap((x) => [...trousDe(x.texte).noms].map((n) => [x.cle, n]));
  assert.ok(noms.length > 0);
  for (const [cle, n] of noms) assert.ok(parametreDuNomDe(n), `${cle} : {nom:${n}} ne nomme rien`);
});
