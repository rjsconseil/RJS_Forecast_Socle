// Concordance JavaScript ↔ SQL des formules de Réglages : chaque calcul et chaque agrégat déclarés donnent le même
// résultat dans le moteur JavaScript (formula.mjs) et dans sa traduction SQL (formula-sql.mjs), sur leurs valeurs
// d'exemple, des valeurs inconnues, des zéros et des valeurs tirées au hasard ; plus les cas limites du langage.
// Base de test seulement (SOCLE_PG_URL_ESSAIS), aucune table : de simples SELECT.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, parseFormula, referencesOf } from '../../m_moteur/shared/m_formulas.mjs';
import { avecReferences, versSql } from '../../m_moteur/shared/m_formulas_sql.mjs';
import { calculsDeclares } from '../src/produit/calculs/index.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

let client;
before(async () => {
  const pg = (await import('pg')).default;
  client = new pg.Client({ connectionString: adresseDesEssais() });
  await client.connect();
});
after(() => client?.end());

/** Évalue la formule en SQL, chaque référence passée en paramètre typé numeric. */
async function enSql(formule, valeurs) {
  const ast = parseFormula(formule);
  const noms = [...referencesOf(ast)];
  const expr = avecReferences(versSql(ast), (nom) => `$${noms.indexOf(nom) + 1}::numeric`);
  const { rows } = await client.query(`SELECT (${expr})::text AS v`, noms.map((n) => valeurs[n] ?? null));
  return rows[0].v === null ? null : Number(rows[0].v);
}
const enJs = (formule, valeurs) => evaluate(parseFormula(formule), (n) => valeurs[n] ?? null);

function pareil(js, sql, quoi) {
  if (js === null || sql === null) return assert.equal(sql, js, quoi);
  assert.ok(Math.abs(js - sql) <= 1e-9 * Math.max(1, Math.abs(js)), `${quoi} : JS ${js}, SQL ${sql}`);
}

// Tirage reproductible (entiers, comme des centimes, et quelques petites valeurs pour les indicateurs).
let graine = 20261217;
const hasard = () => ((graine = (graine * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
// Montants en centimes ; taux en % et durées en années dans des plages réalistes (au-delà, puissance() déborde :
// le JavaScript rend « inconnu », PostgreSQL une erreur 22003).
const tirage = (unite) => {
  if (unite === '%') return Math.round((hasard() - 0.3) * 400) / 10;
  if (unite === 'nombre') return Math.floor(hasard() * 60);
  return hasard() < 0.3 ? Math.floor(hasard() * 3) : Math.round((hasard() - 0.3) * 200000);
};

function jeux(entrees) {
  const noms = Object.keys(entrees);
  const de = (f) => Object.fromEntries(noms.map((n) => [n, f(n)]));
  return [
    ['exemple', de((n) => entrees[n].exemple ?? null)],
    ['inconnues', de(() => null)],
    ['zéros', de(() => 0)],
    ...Array.from({ length: 8 }, (_, i) => [`hasard ${i + 1}`, de((n) => tirage(entrees[n].unite))]),
    ...noms.map((m) => [`${m} inconnue`, de((n) => (n === m ? null : entrees[n].exemple ?? 1))]),
  ];
}

test('chaque calcul et agrégat déclaré : même résultat en JavaScript et en SQL', async () => {
  const calculs = calculsDeclares();
  assert.ok(calculs.length > 50, 'catalogue des calculs chargé');
  let cas = 0;
  for (const d of calculs) {
    for (const [nom, valeurs] of jeux(d.entrees)) {
      pareil(enJs(d.formule, valeurs), await enSql(d.formule, valeurs), `${d.key} (${nom})`);
      cas += 1;
    }
  }
  assert.ok(cas > 500);
});

test('cas limites du langage', async () => {
  const cas = [
    ['a / b', { a: 5, b: 0 }],
    ['a / b', { a: 7, b: 2 }],
    ['arrondi(a)', { a: -2.5 }],
    ['arrondi(a)', { a: 2.5 }],
    ['arrondi(a, 2)', { a: 1.2345 }],
    ['arrondi(a, 1)', { a: -0.05 }],
    ['arrondiSup(a) + arrondiInf(b)', { a: -1.5, b: -1.5 }],
    ['min(a, b, 3)', { a: 1, b: null }],
    ['max(a, b, 3)', { a: 9, b: 4 }],
    ['si(a > b, a, b)', { a: 3, b: 4 }],
    ['si(a, 1, 2)', { a: null }],
    ['si(a, 1, 2)', { a: 0 }],
    ['si(a, 1, b)', { a: 1, b: null }],
    ['siInconnu(a, 0) + 1', { a: null }],
    ['pourcentage(a, b)', { a: 1, b: 0 }],
    ['pourcentage(a, b)', { a: 1, b: 3 }],
    ['puissance(a, 2) - -a', { a: 3 }],
    ['a == b', { a: 2, b: 2 }],
    ['a != b', { a: 2, b: 2 }],
    ['a <= b + inconnu()', { a: 1, b: 2 }],
    ['abs(a) * -1', { a: -4 }],
  ];
  for (const [formule, valeurs] of cas) pareil(enJs(formule, valeurs), await enSql(formule, valeurs), formule);
});

test('une référence au nom douteux est refusée', () => {
  assert.throws(() => versSql({ type: 'ref', name: 'a}; DROP' }), /Référence invalide/);
});
