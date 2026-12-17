// P5 · Données gérées — LECTURES NOMMÉES : le seul point d'accès aux données préparées par la base.
//
// Une lecture nommée est déclarée une fois, par le module qui en possède les règles (champ `lectures` du module) :
//   { nom, cle, pages, cles(state, jour), ligne(state, cle, jour) }
// - `nom` : son nom, qui est aussi celui de son lot SQL (en-tête `-- lecture <nom>` de engines/sql/03-lectures.sql) ;
// - `cle` : le champ qui identifie une ligne (une ligne par clé) ;
// - `pages` : les adresses de l'API qui en ont besoin (« /api/bpm/register » couvre aussi ses sous-adresses) ;
// - `cles` et `ligne` : le calcul sur brouillon, en JavaScript, sur l'état du contexte. Il sert quand la base n'a pas
//   préparé le lot : brouillon d'une commande (pas encore enregistré), révision différente, lecture hors page. Il rend les mêmes champs, les mêmes
//   valeurs et les mêmes nulls que la requête SQL : un test de concordance le vérifie sur PostgreSQL.
//
// Un module lit toujours de la même façon, que le lot vienne de la base ou du brouillon :
//   socle.lecture(state, 'operations').get(operationId)     une ligne, ou undefined si la clé n'existe pas
//   socle.lecture(state, 'postings').par('budgetId', id)    les lignes dont un champ vaut une valeur
//   socle.lecture(state, 'monthly').toutes()                toutes les lignes (Map clé → ligne)
import { today } from '../clock.mjs';
import { screenData } from './screen-data.mjs';

const VIDE = Object.freeze([]);
/** Lignes calculées en JS mémorisées par vue publiée (gelée) ; un brouillon est recalculé à chaque appel. */
const CALCULS_JS = new WeakMap();

function memoire(state, nom, jour, calcul) {
  if (!state || !Object.isFrozen(state)) return calcul();
  let parVue = CALCULS_JS.get(state);
  if (!parVue) CALCULS_JS.set(state, (parVue = new Map()));
  const cle = `${nom}\0${jour}`;
  if (!parVue.has(cle)) parVue.set(cle, calcul());
  return parVue.get(cle);
}

function grouper(lignes, champ) {
  const index = new Map();
  for (const ligne of lignes.values()) {
    const valeur = ligne[champ];
    const liste = index.get(valeur);
    if (liste) liste.push(ligne); else index.set(valeur, [ligne]);
  }
  return index;
}

/**
 * Catalogue des lectures déclarées par les modules.
 * @param {Array<{ module: string, nom: string, cle: string, pages?: string[], cles: Function, ligne: Function }>} declarations
 */
export function createLectures(declarations) {
  const catalogue = new Map();
  for (const d of declarations) {
    if (!/^[a-zA-Z]+$/.test(d.nom ?? '')) throw new Error(`Lecture nommée invalide : ${d.nom}`);
    if (catalogue.has(d.nom)) throw new Error(`Lecture nommée déclarée deux fois : ${d.nom} (${catalogue.get(d.nom).module}, ${d.module})`);
    if (typeof d.cles !== 'function' || typeof d.ligne !== 'function' || typeof d.cle !== 'string') {
      throw new Error(`Lecture ${d.nom} : clé, cles(state) et ligne(state, cle, jour) sont obligatoires.`);
    }
    catalogue.set(d.nom, Object.freeze({ ...d, pages: Object.freeze([...(d.pages ?? [])]) }));
  }

  /** Lignes calculées en JS d'une lecture : toutes, calculées en JavaScript sur l'état. */
  const calculJs = (d, state, jour) => memoire(state, d.nom, jour, () => {
    const lignes = new Map();
    for (const cle of d.cles(state, jour)) {
      const ligne = d.ligne(state, cle, jour);
      if (ligne) lignes.set(cle, ligne);
    }
    return lignes;
  });

  function lecture(state, nom) {
    const d = catalogue.get(nom);
    if (!d) throw new Error(`Lecture nommée inconnue : ${nom}`);
    const prepare = screenData(state);
    const jour = prepare?.day ?? today();
    const base = prepare?.[nom];
    const toutes = () => base ?? calculJs(d, state, jour);
    const groupes = new Map();
    return Object.freeze({
      nom,
      /** Jour de la lecture (celui des lots préparés par la base, sinon aujourd'hui). */
      jour,
      /** Vrai quand la base a préparé ce lot pour cette révision (sinon : calcul sur brouillon). */
      enBase: Boolean(base),
      get(cle) {
        if (cle === undefined || cle === null) return undefined;
        if (base) return base.get(cle);
        // Brouillon : une seule ligne calculée, sans parcourir toute la collection.
        if (!Object.isFrozen(state)) return d.ligne(state, cle, jour) ?? undefined;
        return calculJs(d, state, jour).get(cle);
      },
      toutes,
      par(champ, valeur) {
        if (!groupes.has(champ)) groupes.set(champ, grouper(toutes(), champ));
        return groupes.get(champ).get(valeur) ?? VIDE;
      },
    });
  }

  /** Les lots qu'une requête GET doit préparer en base, d'après les pages déclarées (`true` : tous). */
  function lotsDe(path) {
    if (path === true) return null;
    if (typeof path !== 'string') return [];
    return [...catalogue.values()]
      .filter((d) => d.pages.some((p) => path === p || path.startsWith(p + '/')))
      .map((d) => d.nom);
  }

  return { lecture, lotsDe, catalogue };
}
