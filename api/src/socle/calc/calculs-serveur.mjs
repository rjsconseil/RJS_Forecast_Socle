// Calculs du serveur (Réglages › Calculs de base) : les chiffres que le serveur calcule ligne à ligne (une ligne de
// budget, un projet, un cycle, un objectif…) sont déclarés ici une fois, avec un nom technique, un nom lisible, une
// famille et leur règle. Le code les appelle par leur nom : `calcul('budget.marge', { plafond, paye, aPayer })` ou
// `agregat('budget.paye', lignes)`. Ils apparaissent ainsi dans le registre des calculs, au même titre que les
// métriques de la période.
//
// Deux sortes :
//   - un calcul a une formule (langage de formula.mjs) sur des entrées nommées. Sa formule est un paramètre
//     administré `calcul.<clé>` : elle se modifie depuis Réglages, pour tout le site, avec un aperçu sur un exemple ;
//   - un agrégat additionne, sur toutes les lignes lues, une formule par ligne écrite dans le même langage. Chaque ligne
//     est d'abord lue en valeurs nommées (sa « forme » : montants, et indicateurs 1/0 comme estRegle ou estEntree) ;
//     la formule choisit ce qu'elle compte avec si(…) : `si(estRegle, montantRegle, 0)`. Elle est, elle aussi, un
//     paramètre administré `calcul.<clé>` : la règle d'un agrégat se modifie donc depuis Réglages, avec un aperçu sur
//     une ligne d'exemple. `regle` garde la règle d'origine écrite en clair.
//
// Tables vivantes, comme les listes système : les formules en vigueur sont relues quand le réglage change (une
// comparaison de révisions à chaque lecture de l'état), donc aucun état à passer au code qui calcule.
import { fail } from '../errors.mjs';
import { evaluate, parseFormula, referencesOf, substitute } from './formula.mjs';
import { nombre } from '../format-chiffres.mjs';

export const CALCUL_PARAM_PREFIX = 'calcul.';

/** Familles des calculs du serveur, dans l'ordre de la page. */
export const FAMILLES_CALCULS = ['Budget', 'Patrimoine', 'Mes projets', 'Cycle', 'Applications autonomes'];

const CALCULS = new Map();
/** Formule en vigueur et son arbre, par clé (tables vivantes). */
const EN_VIGUEUR = new Map();

const KEY_RE = /^(?:[a-z]+|aa\.[a-z][a-z0-9-]*)\.[A-Za-z]+$/;

function verifierCommun(def) {
  if (!KEY_RE.test(def.key ?? '')) throw new Error(`Calcul du serveur : nom technique invalide (${def.key}).`);
  if (CALCULS.has(def.key)) throw new Error(`Calcul du serveur déjà déclaré : ${def.key}`);
  if (!FAMILLES_CALCULS.includes(def.famille)) throw new Error(`Calcul du serveur ${def.key} : famille inconnue (${def.famille}).`);
  if (!def.label || !def.description) throw new Error(`Calcul du serveur ${def.key} : nom et description attendus.`);
}

/**
 * Déclare un calcul à formule. `entrees` : { nom: { label, exemple } } (les seuls noms admis dans la formule) ;
 * `decimales` : arrondi du résultat (0 pour des centimes) ; `champs` : les champs servis qui portent ce chiffre.
 */
export function declarerCalcul(def) {
  verifierCommun(def);
  const entrees = def.entrees ?? {};
  const ast = parseFormula(def.formule);
  for (const r of referencesOf(ast)) if (!Object.hasOwn(entrees, r)) throw new Error(`Calcul du serveur ${def.key} : entrée inconnue « ${r} ».`);
  const d = { sorte: 'formule', unite: 'EUR', decimales: 0, champs: [], ...def, entrees };
  CALCULS.set(def.key, d);
  EN_VIGUEUR.set(def.key, { formule: def.formule, ast });
  return d;
}

/**
 * Déclare (ou redéclare) le calcul à formule d'une application autonome (`reglages.calculs` de son donnees.json) :
 * clé `aa.<appli>.<clé>`, famille « Applications autonomes ». Même paramètre `calcul.<clé>` que les autres calculs.
 */
export function declarerCalculDApplication(def) {
  if (!/^aa\./.test(def.key ?? '')) throw new Error(`Calcul d'application : la clé commence par « aa. » (${def.key}).`);
  CALCULS.delete(def.key);
  EN_VIGUEUR.delete(def.key);
  return declarerCalcul({ ...def, famille: 'Applications autonomes' });
}

/**
 * Forme d'une ligne lue par des agrégats : `entrees` { nom: { label, exemple } } (les noms admis dans leur formule) et
 * `lire(ligne)` → { nom: nombre | booléen | null }. Un booléen compte 1 ou 0 dans la formule.
 */
export function formeDeLigne(entrees, lire) {
  return { entrees, lire };
}

/**
 * Déclare un agrégat : la somme, sur les lignes lues, de `formule` évaluée sur chaque ligne lue selon `ligne` (une
 * forme de ligne). Une ligne dont le résultat est inconnu compte 0. `regle` dit la règle d'origine en clair.
 */
export function declarerAgregat(def) {
  verifierCommun(def);
  if (!def.ligne?.entrees || typeof def.ligne.lire !== 'function' || !def.formule || !def.regle) throw new Error(`Agrégat ${def.key} : forme de ligne, formule et règle attendues.`);
  const entrees = def.ligne.entrees;
  const ast = parseFormula(def.formule);
  for (const r of referencesOf(ast)) if (!Object.hasOwn(entrees, r)) throw new Error(`Agrégat ${def.key} : valeur de ligne inconnue « ${r} ».`);
  const d = { sorte: 'agregat', unite: 'EUR', decimales: 0, champs: [], ...def, entrees };
  CALCULS.set(def.key, d);
  EN_VIGUEUR.set(def.key, { formule: def.formule, ast });
  return d;
}

const nombreDeLigne = (x) => (typeof x === 'boolean' ? (x ? 1 : 0) : x === undefined || x === null || !Number.isFinite(x) ? null : x);

/** `n` null : pas d'arrondi (taux, indices). */
const arrondir = (x, n) => {
  if (n === null) return x;
  const f = 10 ** n;
  return Math.round(x * f) / f;
};

function definition(key, sorte) {
  const d = CALCULS.get(key);
  if (!d) throw new Error(`Calcul du serveur inconnu : ${key}`);
  if (sorte && d.sorte !== sorte) throw new Error(`${key} n'est pas un ${sorte === 'formule' ? 'calcul à formule' : 'agrégat'}.`);
  return d;
}

/** Évalue un calcul déclaré sur des valeurs (nombre ou null) ; une entrée absente vaut null. Résultat arrondi. */
export function calcul(key, valeurs = {}) {
  const d = definition(key, 'formule');
  const { ast } = EN_VIGUEUR.get(key);
  const v = evaluate(ast, (name) => {
    const x = valeurs[name];
    return x === undefined || x === null || !Number.isFinite(x) ? null : x;
  });
  return v === null ? null : arrondir(v, d.decimales);
}

/** Évalue un agrégat déclaré sur des lignes. */
export function agregat(key, lignes) {
  const d = definition(key, 'agregat');
  const { ast } = EN_VIGUEUR.get(key);
  let total = 0;
  for (const l of lignes ?? []) {
    const valeurs = d.ligne.lire(l);
    const v = evaluate(ast, (name) => nombreDeLigne(valeurs[name]));
    total += v ?? 0;
  }
  return arrondir(total, d.decimales);
}

export const calculsDeclares = () => [...CALCULS.values()];
export const estCalculServeur = (key) => CALCULS.has(key);

function validateur(d) {
  return (value) => {
    const refs = referencesOf(parseFormula(value));
    for (const r of refs) {
      if (!Object.hasOwn(d.entrees, r)) fail('FORMULA_INVALID', `Référence inconnue : ${r}. Entrées admises : ${Object.keys(d.entrees).join(', ')}.`, { reference: r, known: Object.keys(d.entrees) });
    }
  };
}

/** Nom affiché d'un calcul du serveur : paramètre administré `metric-label.<clé>`, comme une métrique du moteur. */
export const CALCUL_LABEL_PREFIX = 'metric-label.';

/** Chaque calcul (à formule ou agrégat) devient un paramètre administré `calcul.<clé>` ; chaque calcul a son nom réglable. */
export function registerCalculsServeur(parameters) {
  for (const d of CALCULS.values()) {
    parameters.register({
      key: CALCUL_LABEL_PREFIX + d.key,
      module: 'administration',
      group: `Libellé · Calcul du serveur · ${d.famille}`,
      label: `Libellé : ${d.label}`,
      description: `Nom affiché du calcul ${d.key}, partout où le site le montre.`,
      type: 'text',
      default: d.label,
    });
    parameters.register({
      key: CALCUL_PARAM_PREFIX + d.key,
      module: 'administration',
      group: `Calcul du serveur · ${d.famille}`,
      label: d.sorte === 'agregat' ? `Formule par ligne : ${d.label}` : `Formule : ${d.label}`,
      description: d.sorte === 'agregat' ? `${d.description} Règle d’origine : ${d.regle}` : d.description,
      type: 'formula',
      unit: d.unite,
      default: d.formule,
      validate: validateur(d),
    });
  }
}

let signature = null;
/** Aligne les formules en vigueur sur les réglages de l'état lu (sans travail tant qu'aucune révision ne change). */
export function synchroniserCalculs(parameters, state) {
  const formules = calculsDeclares().filter((d) => parameters.defs.has(CALCUL_PARAM_PREFIX + d.key));
  const s = formules.map((d) => `${d.key}:${state.parameters?.[CALCUL_PARAM_PREFIX + d.key]?.revision ?? 0}`).join('|');
  if (s === signature) return;
  signature = s;
  for (const d of formules) {
    const formule = parameters.value(state, CALCUL_PARAM_PREFIX + d.key);
    try {
      EN_VIGUEUR.set(d.key, { formule, ast: parseFormula(formule) });
    } catch {
      EN_VIGUEUR.set(d.key, { formule: d.formule, ast: parseFormula(d.formule) });
    }
  }
}

/**
 * Les formules en vigueur des calculs à formule, pour le site (GET /api/reglages/calculs) : le site les évalue avec le
 * même langage (web core/calculs-du-site.ts) pour les chiffres qu'il calcule pendant une saisie ou sur ses lignes.
 */
export function formulesDuSite(parameters, state) {
  synchroniserCalculs(parameters, state);
  return calculsDeclares()
    .filter((d) => d.sorte === 'formule')
    .map((d) => ({ key: d.key, formule: EN_VIGUEUR.get(d.key).formule, decimales: d.decimales, unite: d.unite, entrees: Object.keys(d.entrees) }));
}

/** Remet les formules d'origine (nouveau socle, tests). */
export function reinitialiserCalculs() {
  signature = null;
  for (const d of CALCULS.values()) EN_VIGUEUR.set(d.key, { formule: d.formule, ast: parseFormula(d.formule) });
}

const fmt = (v) => (v === null ? 'inconnu' : nombre(v, 2));

/**
 * L'évaluation d'un calcul du serveur sur son exemple (même forme que l'évaluation d'une métrique, pour la carte de
 * Réglages › Calculs de base). `formule` : une formule à essayer (aperçu non enregistré).
 */
export function exempleDe(key, formule = null) {
  const d = definition(key);
  const f = formule ?? EN_VIGUEUR.get(key).formule;
  const ast = parseFormula(f);
  if (formule) validateur(d)(formule);
  // Les exemples sont écrits en euros (le code calcule en centimes : même formule, au centime près).
  const decimales = d.unite === 'EUR' ? 2 : d.decimales ?? 4;
  const valeurOf = (n) => d.entrees[n]?.exemple ?? null;
  const raw = evaluate(ast, valeurOf);
  const value = raw === null ? null : arrondir(raw, decimales);
  const inputs = Object.entries(d.entrees).map(([name, e]) => ({ name, type: 'variable', label: e.label, unit: e.unite ?? d.unite, module: 'administration', description: 'Valeur d’exemple', value: e.exemple ?? null, status: e.exemple === null || e.exemple === undefined ? 'unavailable' : 'ok', note: 'Exemple', sources: [] }));
  const ligne = d.sorte === 'agregat' ? 'Pour une ligne d’exemple (l’agrégat additionne ce résultat sur toutes les lignes lues) : ' : '';
  return { key, label: d.label, unit: d.unite, decimals: decimales, description: d.description, module: 'administration', value, status: value === null ? 'unavailable' : 'ok',
    unavailableReason: value === null ? 'Calcul impossible sur l’exemple.' : null, formula: f,
    parameter: formule ? { key: CALCUL_PARAM_PREFIX + key, revision: null, origin: 'aperçu non enregistré', updatedAt: null, isDefault: false } : { key: CALCUL_PARAM_PREFIX + key, revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true }, explanation: `${ligne}${substitute(ast, valeurOf, fmt)} = ${fmt(value)}`, inputs, period: null };
}
