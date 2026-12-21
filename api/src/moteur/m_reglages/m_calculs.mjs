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
// Source des lignes : chaque forme de ligne a un nom (`cle`), un libellé et l'objet qu'elle lit (ligne de budget,
// bilan de cycle, projet…). Quand plusieurs formes lisent le même objet, la source d'un agrégat se choisit parmi
// elles depuis Réglages (paramètre administré `calcul-source.<clé>`), sans toucher au code qui passe les lignes.
//
// Tables vivantes, comme les listes système : les formules en vigueur sont relues quand le réglage change (une
// comparaison de révisions à chaque lecture de l'état), donc aucun état à passer au code qui calcule.
import { fail } from '../m_erreurs.mjs';
import { nombreDeLigne, nombreOuNull } from '../m_validation.mjs';
import { evaluate, parseFormula, referencesOf, substitute } from '../m_validation.mjs';
import { nombre } from './m_format_chiffres.mjs';
import { currentRuntime, m_cacheParametre } from '../m_contexte.mjs';
import { versSql } from '../../../../shared/moteur/m_formules_sql.mjs';

export const CALCUL_PARAM_PREFIX = 'calcul.';
/** Préfixe des paramètres administrés des métriques (MetricEngine), unifiées dans `PARAM_formules`. */
const METRIC_PARAM_PREFIX = 'metric.';
/** Source des lignes d'un agrégat (forme de ligne choisie parmi celles qui lisent le même objet). */
export const CALCUL_SOURCE_PREFIX = 'calcul-source.';

/** Familles des calculs du serveur (extensible par le produit et les modules via `m_declarerFamillesCalculs`). */
export const FAMILLES_CALCULS = ['Applications autonomes'];

export function m_declarerFamillesCalculs(familles) {
  const aut = FAMILLES_CALCULS.indexOf('Applications autonomes');
  const pos = aut === -1 ? FAMILLES_CALCULS.length : aut;
  let offset = 0;
  for (const f of familles) {
    if (!FAMILLES_CALCULS.includes(f)) {
      FAMILLES_CALCULS.splice(pos + offset, 0, f);
      offset += 1;
    }
  }
}

const CALCULS = new Map();
/** Formes de ligne déclarées, par nom (`cle`). */
const FORMES = new Map();
/** Formule en vigueur et son arbre par défaut (hors instance `socle`), surchargés par `currentRuntime().calculs`. */
const EN_VIGUEUR = new Map();

function origineEnBaseDe(key) {
  const row = currentRuntime()?.catalogues?.formulesOrigine?.get(key);
  if (!row) return null;
  const d = CALCULS.get(key);
  return {
    formule: row.formule,
    ast: row.ast,
    ...(d?.sorte === 'agregat' ? { forme: d.forme } : {}),
  };
}

const m_cache = m_cacheParametre('m_calculs', { creer: () => new Map(), reinitialiser: (m) => m.clear() });
const enVigueurDe = (key) => m_cache.get().get(key) ?? origineEnBaseDe(key) ?? EN_VIGUEUR.get(key);
const decimalesDe = (d) => currentRuntime()?.catalogues?.formulesOrigine?.get(d.key)?.decimales ?? d.decimales;

const KEY_RE = /^(?:[a-z]+|aa\.[a-z][a-z0-9-]*)\.[A-Za-z]+$/;

function verifierCommun(def) {
  if (!KEY_RE.test(def.key ?? '')) throw new Error(`Calcul du serveur : nom technique invalide (${def.key}).`);
  if (CALCULS.has(def.key)) throw new Error(`Calcul du serveur déjà déclaré : ${def.key}`);
  if (typeof def.famille !== 'string' || !def.famille.trim()) throw new Error(`Calcul du serveur ${def.key} : famille attendue.`);
  if (!FAMILLES_CALCULS.includes(def.famille)) m_declarerFamillesCalculs([def.famille]);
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
 * `lire(ligne)` → { nom: nombre | booléen | null }. Un booléen compte 1 ou 0 dans la formule. `meta` { cle, label,
 * objet } : une forme nommée est déclarée une fois ; les formes du même `objet` sont les sources possibles des
 * agrégats qui lisent cet objet. Sans nom, la forme est nommée par l'agrégat qui la déclare (seule source possible).
 */
/** @param {{cle?:string, label?:string, objet?:string}} [meta] */
export function formeDeLigne(entrees, lire, meta = {}) {
  const f = { entrees, lire, cle: meta.cle ?? null, label: meta.label ?? null, objet: meta.objet ?? null };
  if (f.cle) enregistrerForme(f);
  return f;
}

function enregistrerForme(f) {
  if (!/^[a-z][A-Za-z0-9.-]*$/.test(f.cle)) throw new Error(`Forme de ligne : nom invalide (${f.cle}).`);
  if (FORMES.has(f.cle) && FORMES.get(f.cle) !== f) throw new Error(`Forme de ligne déjà déclarée : ${f.cle}`);
  if (!f.label || !f.objet) throw new Error(`Forme de ligne ${f.cle} : libellé et objet attendus.`);
  FORMES.set(f.cle, f);
}

/** Les formes qui lisent le même objet que la forme d'origine de l'agrégat (elle comprise, en premier). */
export function sourcesPossibles(key) {
  const d = definition(key, 'agregat');
  const origine = FORMES.get(d.forme);
  return [origine, ...[...FORMES.values()].filter((f) => f !== origine && f.objet === origine.objet)];
}

/** La forme en vigueur d'un agrégat (sa source des lignes). */
export const sourceEnVigueur = (key) => FORMES.get(enVigueurDe(key)?.forme ?? definition(key, 'agregat').forme);

/**
 * Déclare un agrégat : la somme, sur les lignes lues, de `formule` évaluée sur chaque ligne lue selon `ligne` (une
 * forme de ligne). Une ligne dont le résultat est inconnu compte 0. `regle` dit la règle d'origine en clair.
 */
export function declarerAgregat(def) {
  verifierCommun(def);
  if (!def.ligne?.entrees || typeof def.ligne.lire !== 'function' || !def.formule || !def.regle) throw new Error(`Agrégat ${def.key} : forme de ligne, formule et règle attendues.`);
  if (!def.ligne.cle) {
    const [premiere] = Object.values(def.ligne.entrees);
    Object.assign(def.ligne, { cle: def.key, label: premiere?.label ?? def.label, objet: `agregat:${def.key}` });
    enregistrerForme(def.ligne);
  }
  const entrees = def.ligne.entrees;
  const ast = parseFormula(def.formule);
  for (const r of referencesOf(ast)) if (!Object.hasOwn(entrees, r)) throw new Error(`Agrégat ${def.key} : valeur de ligne inconnue « ${r} ».`);
  const d = { sorte: 'agregat', unite: 'EUR', decimales: 0, champs: [], ...def, entrees, forme: def.ligne.cle };
  CALCULS.set(def.key, d);
  EN_VIGUEUR.set(def.key, { formule: def.formule, ast, forme: d.forme });
  return d;
}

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
  const { ast } = enVigueurDe(key);
  const v = evaluate(ast, (name) => nombreOuNull(valeurs[name]));
  return v === null ? null : arrondir(v, decimalesDe(d));
}

/** Évalue un agrégat déclaré sur des lignes. */
export function agregat(key, lignes) {
  const d = definition(key, 'agregat');
  const { ast } = enVigueurDe(key);
  const forme = sourceEnVigueur(key);
  let total = 0;
  for (const l of lignes ?? []) {
    const valeurs = forme.lire(l);
    const v = evaluate(ast, (name) => nombreDeLigne(valeurs[name]));
    total += v ?? 0;
  }
  return arrondir(total, decimalesDe(d));
}

export const calculsDeclares = () => [...CALCULS.values()];
export const estCalculServeur = (key) => CALCULS.has(key);

/** Les entrées admises dans la formule : celles du calcul, ou celles de la source des lignes en vigueur. */
/** @param {{entrees:object}|null} [forme] */
const entreesDe = (d, forme = null) => (d.sorte === 'agregat' ? (forme ?? sourceEnVigueur(d.key)).entrees : d.entrees);

function verifierReferences(formule, entrees, autre = '') {
  for (const r of referencesOf(parseFormula(formule))) {
    if (!Object.hasOwn(entrees, r)) fail('FORMULA_INVALID', `Référence inconnue : ${r}. Entrées admises${autre} : ${Object.keys(entrees).join(', ')}.`, { reference: r, known: Object.keys(entrees) });
  }
}

/** `formeDe(state)` : la source des lignes réglée dans l'état écrit (null : celle en vigueur). */
/** @param {(state:object) => {entrees:object}|null} [formeDe] */
function validateur(d, formeDe = () => null) {
  return (value, state) => verifierReferences(value, entreesDe(d, state ? formeDe(state) : null));
}

/** Nom affiché d'un calcul du serveur : paramètre administré `metric-label.<clé>`, comme une métrique du moteur. */
export const CALCUL_LABEL_PREFIX = 'metric-label.';

/** Chaque calcul (à formule ou agrégat) devient un paramètre administré `calcul.<clé>` ; chaque calcul a son nom réglable. */
export function registerCalculsServeur(parameters) {
  for (const d of CALCULS.values()) {
    const choix = d.sorte === 'agregat' ? sourcesPossibles(d.key) : [];
    const sourceKey = CALCUL_SOURCE_PREFIX + d.key;
    const formeDe = (state) => (parameters.defs.has(sourceKey) ? FORMES.get(parameters.value(state, sourceKey)) ?? null : null);
    if (choix.length > 1) {
      parameters.register({
        key: sourceKey,
        module: 'administration',
        group: `Calcul du serveur · ${d.famille}`,
        label: `Source des lignes : ${d.label}`,
        description: `Forme de ligne lue par l’agrégat ${d.key}, au choix parmi celles qui lisent le même objet : ${choix.map((f) => `« ${f.label} »`).join(', ')}.`,
        type: 'text',
        default: d.forme,
        choices: choix.map((f) => f.cle),
        validate: (value, state) => {
          const f = choix.find((x) => x.cle === value);
          if (!f) fail('VALIDATION', `Source inconnue : ${value}. Sources possibles : ${choix.map((x) => x.cle).join(', ')}.`, { key: sourceKey });
          const formule = state && parameters.defs.has(CALCUL_PARAM_PREFIX + d.key) ? parameters.value(state, CALCUL_PARAM_PREFIX + d.key) : enVigueurDe(d.key).formule;
          verifierReferences(formule, f.entrees, ` par la source « ${f.label} » (modifiez d’abord la formule par ligne)`);
        },
      });
    }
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
      validate: validateur(d, formeDe),
    });
  }
}

/** Aligne les formules en vigueur sur les réglages de l'état lu (scopées à l'instance active). */
export function synchroniserCalculs(parameters, state) {
  const formules = calculsDeclares().filter((d) => parameters.defs.has(CALCUL_PARAM_PREFIX + d.key));
  const rev = (k) => state.parameters?.[k]?.revision ?? 0;
  const sig = formules.map((d) => `${d.key}:${rev(CALCUL_PARAM_PREFIX + d.key)}:${rev(CALCUL_SOURCE_PREFIX + d.key)}`).join('|');
  m_cache.synchroniser(sig, (targetMap) => {
    for (const d of formules) {
      const formule = parameters.value(state, CALCUL_PARAM_PREFIX + d.key);
      const choisie = d.sorte === 'agregat' && parameters.defs.has(CALCUL_SOURCE_PREFIX + d.key) ? parameters.value(state, CALCUL_SOURCE_PREFIX + d.key) : null;
      const forme = d.sorte === 'agregat' ? (FORMES.has(choisie) ? choisie : d.forme) : undefined;
      try {
        const ast = parseFormula(formule);
        if (forme) verifierReferences(formule, FORMES.get(forme).entrees);
        targetMap.set(d.key, { formule, ast, forme });
      } catch {
        targetMap.set(d.key, { formule: d.formule, ast: parseFormula(d.formule), ...(d.sorte === 'agregat' ? { forme: d.forme } : {}) });
      }
    }
  });
}

/**
 * Les formules en vigueur des calculs à formule, pour le site (GET /api/reglages/calculs) : le site les évalue avec le
 * même langage (web core/calculs-du-site.ts) pour les chiffres qu'il calcule pendant une saisie ou sur ses lignes.
 */
export function formulesDuSite(parameters, state) {
  synchroniserCalculs(parameters, state);
  return calculsDeclares()
    .filter((d) => d.sorte === 'formule')
    .map((d) => ({ key: d.key, formule: enVigueurDe(d.key).formule, decimales: d.decimales, unite: d.unite, entrees: Object.keys(d.entrees) }));
}

/** Remet les formules d'origine (nouveau socle, tests). */
export function reinitialiserCalculs() {
  m_cache.reinitialiser();
  for (const d of CALCULS.values()) EN_VIGUEUR.set(d.key, { formule: d.formule, ast: parseFormula(d.formule), ...(d.sorte === 'agregat' ? { forme: d.forme } : {}) });
}

const fmt = (v) => (v === null ? 'inconnu' : nombre(v, 2));

/**
 * L'évaluation d'un calcul du serveur sur son exemple (même forme que l'évaluation d'une métrique, pour la carte de
 * Réglages › Calculs de base). `formule` : une formule à essayer (aperçu non enregistré).
 */
export function exempleDe(key, formule = null) {
  const d = definition(key);
  const f = formule ?? enVigueurDe(key).formule;
  const ast = parseFormula(f);
  if (formule) validateur(d)(formule);
  const entrees = entreesDe(d);
  // Les exemples sont écrits en euros (le code calcule en centimes : même formule, au centime près).
  const decimales = d.unite === 'EUR' ? 2 : d.decimales ?? 4;
  const valeurOf = (n) => entrees[n]?.exemple ?? null;
  const raw = evaluate(ast, valeurOf);
  const value = raw === null ? null : arrondir(raw, decimales);
  const inputs = Object.entries(entrees).map(([name, e]) => ({ name, type: 'variable', label: e.label, unit: e.unite ?? d.unite, module: 'administration', description: 'Valeur d’exemple', value: e.exemple ?? null, status: e.exemple === null || e.exemple === undefined ? 'unavailable' : 'ok', note: 'Exemple', sources: [] }));
  const ligne = d.sorte === 'agregat' ? 'Pour une ligne d’exemple (l’agrégat additionne ce résultat sur toutes les lignes lues) : ' : '';
  return { key, label: d.label, unit: d.unite, decimals: decimales, description: d.description, module: 'administration', value, status: value === null ? 'unavailable' : 'ok',
    unavailableReason: value === null ? 'Calcul impossible sur l’exemple.' : null, formula: f,
    parameter: formule ? { key: CALCUL_PARAM_PREFIX + key, revision: null, origin: 'aperçu non enregistré', updatedAt: null, isDefault: false } : { key: CALCUL_PARAM_PREFIX + key, revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true }, explanation: `${ligne}${substitute(ast, valeurOf, fmt)} = ${fmt(value)}`, inputs, period: null };
}

// ---------- Formules en base ----------
// Les procédures de calcul en base appliquent les formules en vigueur, traduites en SQL (shared/calc/formula-sql.mjs).
// Catalogue PARAM_formules (installé par base-de-donnees/) : une ligne par (calcul, texte de formule) avec sa
// traduction ; `origine` marque la formule du code. La formule en vigueur se lit en base : celle réglée dans
// REG_parameters (`calcul.<clé>`, hors défaut), sinon l'origine (outils."FUNC_formule"). Le site écrit les
// traductions : celles d'origine à l'ouverture, celle d'une formule réglée dans la transaction qui l'enregistre.

const INSERER_FORMULE = `INSERT INTO "M_formules" (cle, formule, "sql", origine, sorte, decimales, entrees)
  VALUES ($1::text, $2::text, $3::text, $4::boolean, $5::text, $6::integer, $7::text[])
  ON CONFLICT (cle, formule) DO UPDATE SET "sql" = excluded."sql", origine = excluded.origine OR "M_formules".origine,
    sorte = excluded.sorte, decimales = excluded.decimales, entrees = excluded.entrees`;

function objetDeFormule(d, formule, origine) {
  const entrees = Object.keys(d.sorte === 'agregat' ? (FORMES.get(d.forme)?.entrees ?? d.entrees) : d.entrees);
  return {
    cle: d.key,
    formule,
    sql: versSql(parseFormula(formule)),
    origine,
    sorte: d.sorte,
    decimales: d.decimales ?? null,
    entrees,
  };
}

/** Ligne `PARAM_formules` pour une métrique déclarée dans `MetricEngine` (`sorte = 'metrique'`). */
export function objetDeMetrique(def, formule, origine) {
  const ast = parseFormula(formule);
  return {
    cle: def.key,
    formule,
    sql: versSql(ast),
    origine,
    sorte: 'metrique',
    decimales: def.decimals ?? 2,
    entrees: [...new Set(referencesOf(ast))],
  };
}

function ligneDeFormule(d, formule, origine) {
  const f = objetDeFormule(d, formule, origine);
  return { text: INSERER_FORMULE, values: [f.cle, f.formule, f.sql, f.origine, f.sorte, f.decimales, f.entrees] };
}

function ligneDeMetrique(def, formule, origine) {
  const f = objetDeMetrique(def, formule, origine);
  return { text: INSERER_FORMULE, values: [f.cle, f.formule, f.sql, f.origine, f.sorte, f.decimales, f.entrees] };
}

/**
 * Traductions SQL des formules d'origine (`calcul.*` + `metric.*`) et des formules réglées `reglees`
 * (`[[clé, formule]]`) pour peupler `PARAM_formules` à l'installation / mise à jour.
 */
export function requetesDesFormulesDOrigine(reglees = [], { calculs = calculsDeclares(), metriques = [] } = {}) {
  const parCle = new Map();
  const calculsParCle = new Map();
  for (const d of calculs) {
    calculsParCle.set(d.key, d);
    const f = objetDeFormule(d, d.formule, true);
    parCle.set(`${f.cle}\0${f.formule}`, f);
  }
  const metriquesParCle = new Map();
  for (const m of metriques) {
    metriquesParCle.set(m.key, m);
    const f = objetDeMetrique(m, m.formula, true);
    parCle.set(`${f.cle}\0${f.formule}`, f);
  }
  for (const [cle, formule] of reglees) {
    if (typeof formule !== 'string') continue;
    const d = calculsParCle.get(cle) ?? CALCULS.get(cle);
    const m = !d ? metriquesParCle.get(cle) : null;
    if (!d && !m) continue;
    try {
      const f = d ? objetDeFormule(d, formule, false) : objetDeMetrique(m, formule, false);
      const id = `${f.cle}\0${f.formule}`;
      if (!parCle.has(id)) parCle.set(id, f);
    } catch { /* formule devenue invalide : l'origine s'applique */ }
  }
  const lignes = [...parCle.values()];
  /** @type {{text:string, values:string[]}[]} */
  const requetes = [{ text: 'UPDATE "M_formules" SET origine = false WHERE origine', values: [] }];
  if (lignes.length) {
    requetes.push({
      text: `INSERT INTO "M_formules" (cle, formule, "sql", origine, sorte, decimales, entrees)
        SELECT f.cle, f.formule, f."sql", f.origine, f.sorte, f.decimales, f.entrees
        FROM jsonb_to_recordset($1::jsonb)
          AS f(cle text, formule text, "sql" text, origine boolean, sorte text, decimales integer, entrees text[])
        ON CONFLICT (cle, formule) DO UPDATE SET "sql" = excluded."sql", origine = excluded.origine OR "M_formules".origine,
          sorte = excluded.sorte, decimales = excluded.decimales, entrees = excluded.entrees`,
      values: [JSON.stringify(lignes)],
    });
  }
  return requetes;
}

/** Écriture dérivée (sgbd.ecrituresDerivees) : toute formule réglée (`calcul.*` ou `metric.*`) s'enregistre avec sa traduction SQL. */
/** @param {ReadonlyMap<string,object> | null} [metricDefs] */
export function requetesDesFormulesReglees(change, metricDefs = null) {
  const requetes = [];
  for (const [collection, id, objet] of change.upserts ?? []) {
    if (collection !== 'parameters' || objet?.isDefault || typeof objet?.value !== 'string') continue;
    if (id.startsWith(CALCUL_PARAM_PREFIX)) {
      const d = CALCULS.get(id.slice(CALCUL_PARAM_PREFIX.length));
      if (d) requetes.push(ligneDeFormule(d, objet.value, false));
    } else if (metricDefs && id.startsWith(METRIC_PARAM_PREFIX)) {
      const m = metricDefs.get(id.slice(METRIC_PARAM_PREFIX.length));
      if (m) requetes.push(ligneDeMetrique(m, objet.value, false));
    }
  }
  return requetes;
}
