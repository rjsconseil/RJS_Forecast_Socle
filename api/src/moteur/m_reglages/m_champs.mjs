// Moteur pur du dictionnaire des champs affichés (M5) :
// enregistre les champs déclarés par le produit/les modules (`m_enregistrerChamps`), retrouve leurs sources dans
// le code (serveur, SQL, site) et compose le rapport de couverture. Zéro catalogue produit ici.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FICHES, lirePiece } from '../../../../shared/moteur/m_inscriptions.mjs';
import { calculsDeclares } from './m_calculs.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const API_DIRS = ['api/src/modules', 'api/src/moteur'].map((d) => path.join(root, d));
const WEB_DIR = path.join(root, 'web/src/app');
const SQL_DIR = path.join(root, 'base-de-donnees/objets');
/** Les dictionnaires des applications nomment des champs : ils ne leur donnent pas de valeur. */
const DICTIONNAIRES = new Set(FICHES.filter((f) => f.champs).map((f) => fileURLToPath(lirePiece(f.champs).url)));

/** Nom affiché d'un champ : paramètre administré `metric-label.champ.<champ>`. */
export const CHAMP_LABEL_PREFIX = 'metric-label.champ.';

/** Nature d'un champ : d'où vient la valeur affichée. */
export const NATURES = {
  registre: 'Calcul de base du registre',
  serveur: 'Calculé par le serveur',
  site: 'Calculé par les fonctionnalités du site',
  saisi: 'Saisi',
  cloture: 'Figé à la clôture',
  ecran: 'Valeur de l’écran',
  inconnue: 'Source introuvable',
};

/** Registre vivant des champs déclarés par le produit / les modules (peuplé par `m_enregistrerChamps`). */
export const CHAMPS = {};

/** Enregistre un dictionnaire de champs `{ champ: { nom, nature } }`. */
export function m_enregistrerChamps(dict) {
  Object.assign(CHAMPS, dict);
}

/** Constantes du code nommant une métrique du registre (peuplé par `m_enregistrerConstantesRegistre`). */
const CONSTANTES_DU_REGISTRE = {};

export function m_enregistrerConstantesRegistre(map) {
  Object.assign(CONSTANTES_DU_REGISTRE, map);
}

/** Clés de formules déléguées en SQL à un moteur externe branché (ex. moteur de Financement). */
const FORMULES_DELEGUEES = new Set();

export function m_enregistrerFormulesDeleguees(cles) {
  for (const cle of cles) FORMULES_DELEGUEES.add(cle);
}

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const REGISTRE_RE = /\b(?:f|c|fig|metric|figure|calcul|agregat)\(\s*['"]([a-z]+\.[A-Za-z]+)['"]|figures\[\s*['"]([a-z]+\.[A-Za-z]+)['"]\s*\]/g;

/** Le texte d'une valeur jusqu'à la première virgule ou au premier point-virgule hors parenthèses (140 caractères au plus). */
export function valeurJusquALaVirgule(texte) {
  let depth = 0;
  let fin = texte.length;
  for (let i = 0; i < texte.length; i += 1) {
    const c = texte[i];
    if ('([{'.includes(c)) depth += 1;
    else if (')]}'.includes(c)) { if (depth === 0) { fin = i; break; } depth -= 1; }
    else if ((c === ',' || c === ';') && depth === 0) { fin = i; break; }
  }
  const v = texte.slice(0, fin).trim();
  return v.length > 140 ? v.slice(0, 139) + '…' : v;
}

/** Les lignes de code qui donnent leur valeur aux champs demandés : `champ: …` ou `champ = …`, hors commentaires. */
export function definitionsDe(champs, dirs, ext) {
  const wanted = new Set(champs);
  const out = new Map(champs.map((c) => [c, []]));
  const files = dirs.filter((d) => fs.existsSync(d)).flatMap(walk).filter((f) => f.endsWith(ext) && !f.endsWith('.spec.ts') && !f.endsWith('m_champs.mjs') && !f.endsWith('m_controle_ecrans.mjs') && !DICTIONNAIRES.has(f));
  const re = /(?:^|[\s{,(])([A-Za-z_$][\w$]*)\s*(?::(?!:)|=(?![=>]))\s*/g;
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const m of line.matchAll(re)) {
        if (!wanted.has(m[1])) continue;
        const expression = valeurJusquALaVirgule(line.slice(m.index + m[0].length)) || valeurJusquALaVirgule(lines[i + 1] ?? '');
        if (!expression) continue;
        if (/^(number|string|boolean|readonly|Record|\w+\[\])\b/.test(expression) || /^\w+;?$/.test(expression) && expression === m[1]) continue;
        out.get(m[1]).push({ fichier: path.relative(root, file).split(path.sep).join('/'), ligne: i + 1, expression });
      }
    });
  }
  return out;
}

/** Les calculs de base cités par une définition (`f('…')`, `figures['…']`, `calcul('…')`…). */
export function calculsCites(definitions) {
  const keys = new Set();
  const nomsConst = Object.keys(CONSTANTES_DU_REGISTRE);
  const constRe = nomsConst.length ? new RegExp(`(?<![.\\w$])(${nomsConst.join('|')})\\b`, 'g') : null;
  for (const d of definitions) {
    for (const m of d.expression.matchAll(REGISTRE_RE)) keys.add(m[1] ?? m[2]);
    if (constRe) for (const m of d.expression.matchAll(constRe)) keys.add(CONSTANTES_DU_REGISTRE[m[1]]);
  }
  return [...keys].sort();
}

/**
 * Champ servi → calculs du serveur qui le déclarent parmi leurs champs et que le code appelle par leur nom
 * (JS `calcul()`/`agregat()` ou SQL `@formule(...)`/`M_FUNC_formule_*`).
 */
export function champsDesCalculsAppeles(apiDirs = API_DIRS, sqlDir = SQL_DIR) {
  const sources = apiDirs.flatMap(walk).filter((f) => f.endsWith('.mjs') && !f.includes(`${path.sep}calculs${path.sep}`)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    + (fs.existsSync(sqlDir) ? fs.readdirSync(sqlDir).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(sqlDir, f), 'utf8')).join('\n') : '');
  const out = new Map();
  for (const d of calculsDeclares()) {
    const appelee = FORMULES_DELEGUEES.has(d.key) || new RegExp(`(?:\\b(?:calcul|agregat)\\(|"(?:M_)?FUNC_formule_(?:appliquee|arrondie)"\\(|@(?:formule|formule_brute|somme|somme_brute|somme_filtre)\\()\\s*['"]?${d.key.replace('.', '\\.')}['"]?\\b`).test(sources);
    if (!appelee) continue;
    for (const ch of d.champs) out.set(ch, [...(out.get(ch) ?? []), d.key]);
  }
  return out;
}

/**
 * Le dictionnaire des champs affichés : pour chaque champ relevé par le contrôle des écrans, son nom, sa nature, les
 * calculs de base qu'il reprend et les lignes qui le calculent (trois au plus par côté).
 */
export function dictionnaireDesChamps(champsAffiches, { apiDirs = API_DIRS, webDir = WEB_DIR } = {}) {
  const noms = champsAffiches.map((c) => c.champ);
  const serveur = definitionsDe(noms, apiDirs, '.mjs');
  const site = definitionsDe(noms, [webDir], '.ts');
  const declares = champsDesCalculsAppeles(apiDirs);
  const lignes = champsAffiches.map((c) => {
    const declare = Object.hasOwn(CHAMPS, c.champ) ? CHAMPS[c.champ] : null;
    const defsServeur = serveur.get(c.champ) ?? [];
    const defsSite = (site.get(c.champ) ?? []).filter((d) => !/^(input|signal|model)\b/.test(d.expression));
    const calculs = [...new Set([...calculsCites(defsServeur), ...(declares.get(c.champ) ?? [])])].sort();
    const nature = declare?.nature ?? (calculs.length ? 'registre' : defsServeur.length ? 'serveur' : defsSite.length ? 'site' : 'inconnue');
    return {
      champ: c.champ,
      nom: declare?.nom ?? null,
      nature,
      natureLabel: NATURES[nature],
      calculs,
      definitions: [...defsServeur.filter((d) => calculsCites([d]).length), ...defsServeur.filter((d) => !calculsCites([d]).length), ...defsSite].slice(0, 3),
      occurrences: c.occurrences,
      ecrans: c.ecrans,
    };
  });
  const compte = (pred) => lignes.filter(pred).reduce((s, l) => s + l.occurrences, 0);
  return {
    champs: lignes,
    totaux: {
      champs: lignes.length,
      nommes: lignes.filter((l) => l.nom).length,
      sansNom: lignes.filter((l) => !l.nom).length,
      sansSource: lignes.filter((l) => l.nature === 'inconnue').length,
      parNature: Object.fromEntries(Object.keys(NATURES).map((k) => [k, compte((l) => l.nature === k)])),
    },
  };
}
