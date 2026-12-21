// Listes système du site (Réglages › Formats et listes › Listes système) : les listes de valeurs dont le code dépend
// (statuts, cadences, natures…). Leurs clés sont fixes — on ne peut ni en ajouter ni en retirer —, mais leur libellé
// et leur ordre se règlent pour tout le site. Un seul mécanisme pour toutes : chaque liste est déclarée ici une fois,
// avec ses valeurs d'origine ; les modules lisent la table vivante `listeSysteme(clé)` (mêmes objets partout, mis à
// jour quand le réglage change), le site lit `GET /api/reglages/listes` au démarrage.
// Les listes que l'on peut allonger (postes standard, indispensables) restent dans Listes du site ; une nouvelle liste
// de code s'ajoute ici, sans autre écriture.
import { fail } from './errors.mjs';
import { currentRuntime } from './runtime-context.mjs';
import { CATALOGUE_LISTES } from '../../../shared/listes.mjs';

const v = (cle, libelle) => ({ cle, libelle });

/** Les 22 listes système du socle (source unique : `shared/listes.mjs` → table PostgreSQL `PARAM_listes`). */
export const LISTES_SYSTEME = Object.freeze(
  CATALOGUE_LISTES.map(({ key, famille, label, valeurs }) => ({
    key,
    famille,
    label,
    valeurs: valeurs.map((x) => ({ cle: x.cle, libelle: x.libelle })),
  })),
);

export const LISTE_PREFIX = 'liste.';
const parametre = (key) => LISTE_PREFIX + key;
/**
 * Listes déclarées par les applications autonomes (`reglages.listes` de leur donnees.json) : clé `aa.<appli>.<clé>`,
 * même mécanisme que les listes du socle (paramètre `liste.aa.<appli>.<clé>`, table vivante, page Formats et listes).
 */
const DES_APPLICATIONS = new Map();
/** Toutes les listes : lues depuis `PARAM_listes` en base à l'exécution, sinon catalogue statique (`sansBase`). */
export const toutesLesListes = () => currentRuntime()?.catalogues?.listes ?? [...LISTES_SYSTEME, ...DES_APPLICATIONS.values()];
const definition = (key) => {
  const fromDb = currentRuntime()?.catalogues?.listesParCle?.get(key);
  if (fromDb) return fromDb;
  const d = toutesLesListes().find((l) => l.key === key);
  if (!d) throw new Error(`Liste système inconnue : ${key}`);
  return d;
};

/** Tables vivantes par défaut (fallback hors instance `socle`) et façades Proxy scopées à `currentRuntime()`. */
const TABLES = new Map(LISTES_SYSTEME.map((l) => [l.key, Object.fromEntries(l.valeurs.map((x) => [x.cle, x.libelle]))]));
const PROXIES = new Map();

const tableActive = (key) =>
  currentRuntime()?.listes.get(key)
  ?? currentRuntime()?.catalogues?.tablesListesOrigine?.get(key)
  ?? TABLES.get(key);

function proxyDe(key) {
  if (!PROXIES.has(key)) {
    PROXIES.set(key, new Proxy({}, {
      get(_t, prop) { return Reflect.get(tableActive(key), prop); },
      has(_t, prop) { return Reflect.has(tableActive(key), prop); },
      ownKeys() { return Reflect.ownKeys(tableActive(key)); },
      getOwnPropertyDescriptor(_t, prop) { return Reflect.getOwnPropertyDescriptor(tableActive(key), prop); },
    }));
  }
  return PROXIES.get(key);
}

/**
 * Déclare (ou redéclare) la liste d'une application autonome. Sa table vivante est créée aux valeurs d'origine ; le
 * paramètre qui la porte est enregistré par `registerListesSysteme` (ou tout de suite si `parameters` est donné).
 */
/** @param {import("./parameters.mjs").Parameters|null} [parameters] */
export function declarerListeDApplication(def, parameters = null) {
  if (!/^aa\.[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9]*$/.test(def.key ?? '')) throw new Error(`Liste d'application : clé invalide (${def.key}).`);
  if (LISTES_SYSTEME.some((l) => l.key === def.key)) throw new Error(`Liste d'application : la clé ${def.key} est prise par le socle.`);
  const d = { key: def.key, famille: def.famille, label: def.label, valeurs: def.valeurs.map((x) => v(x.cle, x.libelle)), application: def.application };
  DES_APPLICATIONS.set(d.key, d);
  if (!TABLES.has(d.key)) TABLES.set(d.key, {});
  remplirDans(TABLES, d.key, d.valeurs);
  if (parameters && !parameters.defs.has(parametre(d.key))) enregistrer(parameters, d);
  return d;
}

/** La table vivante d'une liste système : `{ clé: libellé }`, scopée à l'instance `socle` active. */
export function listeSysteme(key) {
  definition(key);
  return proxyDe(key);
}

/** Réécrit une table dans la map cible, dans l'ordre donné. */
function remplirDans(map, key, valeurs) {
  let table = map.get(key);
  if (!table) { table = {}; map.set(key, table); }
  for (const k of Object.keys(table)) delete table[k];
  for (const x of valeurs) table[x.cle] = x.libelle;
}

/**
 * Une liste réglée, alignée sur les valeurs du code : une valeur retirée du code disparaît (même si un réglage
 * l'avait gardée), une valeur ajoutée prend son libellé d'origine. L'ordre réglé est conservé.
 */
export function alignerSurLOrigine(valeurs, origine) {
  const cles = new Set(origine.map((x) => x.cle));
  const gardees = (Array.isArray(valeurs) ? valeurs : []).filter((x) => x && cles.has(x.cle));
  const vues = new Set(gardees.map((x) => x.cle));
  return [...gardees, ...origine.filter((x) => !vues.has(x.cle))];
}

function validateur(key) {
  return (value) => {
    const cles = definition(key).valeurs.map((x) => x.cle);
    const ok = Array.isArray(value) && value.length === cles.length
      && value.every((x) => x && typeof x === 'object' && typeof x.cle === 'string' && typeof x.libelle === 'string' && x.libelle.trim() && x.libelle.length <= 80)
      && new Set(value.map((x) => x.cle)).size === cles.length && cles.every((c) => value.some((x) => x.cle === c));
    if (!ok) fail('VALIDATION', 'Liste système : les mêmes valeurs qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacune avec un libellé de 80 caractères au plus.', { field: 'value', cles });
  };
}

function enregistrer(parameters, l) {
  parameters.register({ key: parametre(l.key), type: 'list', default: l.valeurs, validate: validateur(l.key), module: l.application ? 'applications' : 'administration', group: 'Listes système',
    label: l.label, description: `Liste système « ${l.label} » : libellés et ordre réglables, valeurs fixes (le code en dépend).` });
}

export function registerListesSysteme(parameters) {
  for (const l of toutesLesListes()) enregistrer(parameters, l);
}

let fallbackSignature = null;
/**
 * Aligne les tables vivantes sur les réglages de l'état lu (scopées à l'instance `socle` active).
 */
export function synchroniserListes(parameters, state) {
  if (!parameters.defs.has(parametre(LISTES_SYSTEME[0].key))) return;
  const listes = toutesLesListes().filter((l) => parameters.defs.has(parametre(l.key)));
  const s = listes.map((l) => `${l.key}:${state.parameters?.[parametre(l.key)]?.revision ?? 0}`).join('|');
  const rt = currentRuntime();
  if (rt) {
    if (s === rt.listesSig) return;
    rt.listesSig = s;
    for (const l of listes) remplirDans(rt.listes, l.key, alignerSurLOrigine(parameters.value(state, parametre(l.key)), l.valeurs));
    return;
  }
  if (s === fallbackSignature) return;
  fallbackSignature = s;
  for (const l of listes) remplirDans(TABLES, l.key, alignerSurLOrigine(parameters.value(state, parametre(l.key)), l.valeurs));
}

/** Remet les tables d'origine (nouveau socle, tests). */
export function reinitialiserListes() {
  const rt = currentRuntime();
  if (rt) {
    rt.listesSig = null;
    rt.listes.clear();
    return;
  }
  fallbackSignature = null;
  for (const l of toutesLesListes()) remplirDans(TABLES, l.key, l.valeurs);
}

/** Les listes système en vigueur, et les paramètres qui les portent (pour la page de réglage et le site). */
export function listesSystemeOf(parameters, state) {
  return {
    listes: toutesLesListes().filter((l) => parameters.defs.has(parametre(l.key))).map((l) => {
      const p = parameters.effective(state, parametre(l.key));
      return { key: l.key, famille: l.famille, label: l.label, valeurs: alignerSurLOrigine(p.value, l.valeurs), origine: l.valeurs, parameter: { key: p.key, revision: p.revision, origin: p.origin } };
    }),
  };
}
