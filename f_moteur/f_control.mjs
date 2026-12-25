// MOTEUR DE FINANCEMENT — Contrôle des sources : le préfixe du moteur n'est qu'à lui, et tout ce qui est à lui le porte.
//
// Un hôte lance ce contrôle sur son dépôt, à chaque changement. Dans la base, la vue F_VIEW_integrity tient la même règle.
//
// Hors du moteur :
//   1. aucun nom ne commence par « F_ » ou « f_ » : ni dans le code, ni parmi les fichiers et les dossiers. Seuls sont permis les
//      branchements F_EXT_* d'un module de l'hôte, écrits selon la grammaire ;
//   2. ceux qui parlent au moteur (`callers` : le relais, un outil) emploient ses noms, sans en déclarer aucun ;
//   3. personne d'autre ne nomme son schéma.
// Dans le moteur :
//   4. les fichiers, les dossiers, ce qu'un fichier déclare et ce qu'il crée dans une base portent le préfixe, et seul
//      `base-de-donnees/` change la forme de la base ;
//   5. il n'importe que lui-même et Node ; la partie générale n'emploie rien de l'autre partie ;
//   6. aucun mot de l'hôte (`hostWords`) n'y entre ;
//   7. un piston d'étage k ne lit que les étages j < k, et aucune pièce ne tourne à vide.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { basename, dirname, extname, join, posix, relative, sep } from 'node:path';
import { F_DEFAULT_SCHEMA } from './base-de-donnees/f_names.mjs';
import { F_ENGINE_PREFIX, f_isExtensionName, f_stageOf, f_stageViolations } from './shared/f_grammar.mjs';
import { F_ENGINE_ORGANS, F_FORECAST_ORGANS, F_GENERAL_ORGANS, f_assembleCatalog } from './shared/f_manifest.mjs';

const F_HOME = dirname(fileURLToPath(import.meta.url));
const F_CODE = new Set(['.mjs', '.cjs', '.js', '.mts', '.ts', '.tsx', '.sql', '.json', '.html', '.css', '.scss']);
const F_IGNORED = new Set(['node_modules', 'dist', '.git', '.angular']);

const F_NAME = /(?<![\w$])[Ff]_\w*/g;
const F_DECLARED = /\b(?:function\*?|class|const|let|var)\s+([Ff]_\w+)/g;
const F_CREATED = /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE)\s+(?:IF\s+NOT\s+EXISTS\s+)?(\S+)/g;
const F_SHAPING = /\b(?:CREATE|ALTER|DROP|TRUNCATE)\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE|SCHEMA)\b/;
const F_TOP_LEVEL = /^(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm;
const F_IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*['"`]([^'"`]+)['"`]/g;

const f_namesIn = (text, pattern, group = 0) => [...new Set([...text.matchAll(pattern)].map((m) => m[group]))];

/** Texte d'une source sans ses commentaires. */
function f_codeOf(path) {
  const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
  return extname(path) === '.sql' ? text.replace(/--[^\n]*/g, '') : text.replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

/** Sources d'un dossier : `{ path, code }`, chemin depuis `root`, barres obliques partout. */
function f_sourcesOf(root, folder, skip = '', ignored = []) {
  const found = [];
  const walk = (dir) => {
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      const full = join(dir, entry.name);
      if (F_IGNORED.has(entry.name) || ignored.includes(entry.name) || full === skip) continue;
      if (entry.isDirectory()) walk(full);
      else if (F_CODE.has(extname(entry.name))) found.push({ path: relative(root, full).split(sep).join('/'), code: f_codeOf(full) });
    }
  };
  walk(join(root, folder));
  return found;
}

/** Règles 1 à 3, sur une source de l'hôte. */
function* f_hostProblems({ path, code }, { callers, schema, engineFolder }) {
  const caller = callers.some((place) => (place.endsWith('/') ? path.startsWith(place) : path === place));
  const reserved = path.split('/').find((part) => F_ENGINE_PREFIX.test(part));
  if (reserved) yield `le nom « ${reserved} » est réservé au moteur de financement.`;
  for (const name of f_namesIn(code, F_NAME)) {
    if (/^F_EXT_/.test(name) ? f_isExtensionName(name) : name === engineFolder) continue;
    if (/^F_EXT_/.test(name)) yield `« ${name} » ne suit pas la grammaire des pistons (F_EXT_<bus>, F_EXT_<0-9>_<nom>, F_EXT_<C|G|H|L|T>_<Nom>).`;
    else if (!caller) yield `« ${name} » : ce préfixe est réservé au moteur de financement.`;
  }
  if (!caller) {
    if (new RegExp(`"${schema}"\\s*\\.`).test(code)) yield `seul le relais nomme le schéma « ${schema} ».`;
    return;
  }
  for (const name of [...f_namesIn(code, F_DECLARED, 1).filter((n) => !f_isExtensionName(n)), ...f_namesIn(code, F_CREATED, 1).filter((n) => /^["`]?[Ff]_/.test(n))]) {
    yield `« ${name.replaceAll('"', '')} » : le relais emploie le moteur, il n’y ajoute rien.`;
  }
}

/** Règles 4 à 6, sur une source du moteur. */
function* f_engineProblems({ path, code }, { hostWords }) {
  const parts = path.split('/');
  const outside = parts.slice(1, -1).find((part, i) => i > 0 && !F_ENGINE_PREFIX.test(part) && part !== 'pistons');
  if (outside || !F_ENGINE_PREFIX.test(basename(path))) yield `« ${outside ?? basename(path)} » : dans le moteur, tout porte son préfixe.`;
  for (const name of f_namesIn(code, F_TOP_LEVEL, 1)) if (!F_ENGINE_PREFIX.test(name)) yield `« ${name} » : dans le moteur, tout porte son préfixe.`;
  // Un nom composé (%I, ${…}) est contrôlé dans la base, une fois créé ; « "( » ouvre un motif de lecture, pas un nom.
  for (const name of f_namesIn(code, F_CREATED, 1)) if (!/^(?:"F_|"\(|%|\$\{)/.test(name)) yield `« ${name} » : dans le moteur, tout porte son préfixe.`;
  if (parts[1] !== 'base-de-donnees' && F_SHAPING.test(code)) yield 'change la forme de la base : seule l’installation le fait (base-de-donnees/).';
  for (const target of extname(path) === '.mjs' ? f_namesIn(code, F_IMPORT, 1) : []) {
    const inside = target.startsWith('.') && posix.normalize(posix.join(posix.dirname(path), target)).startsWith(`${parts[0]}/`);
    if (!inside && !target.startsWith('node:')) yield `importe « ${target} » : le moteur ne s’appuie que sur lui-même et sur Node.`;
  }
  for (const name of f_namesIn(code, F_NAME)) if (/^F_EXT_\w*[A-Za-z0-9]$/.test(name) && !f_isExtensionName(name)) yield `« ${name} » ne suit pas la grammaire des pistons.`;
  const word = hostWords?.exec(code);
  if (word) yield `« ${word[0]} » vient de l’hôte : le moteur ne le connaît pas.`;
}

/** Règle 5, seconde moitié : ce qu'une partie générale nommerait de l'autre. */
function* f_partProblems(sources) {
  const belongs = (/** @type {any} */ organ) => ({ path }) => (
    path.includes(`/f_${organ.id}/`) || path.endsWith(`/f_organs/f_${organ.id}.mjs`) || Object.values(organ.scripts ?? {}).some((file) => path.endsWith(`/${file}.sql`)));
  const forecast = F_FORECAST_ORGANS.flatMap((/** @type {any} */ { id, kinds = {}, buses = {}, pistons = [], filters = {} }) => (
    [`f_${id}`, ...Object.values(kinds).map((kind) => kind.table), ...Object.keys(buses), ...pistons, ...Object.keys(filters)]));
  for (const organ of F_GENERAL_ORGANS) {
    for (const { path, code } of sources.filter(belongs(organ))) {
      const named = new Set(f_namesIn(code, F_NAME));
      for (const name of forecast) if (named.has(name)) yield `${path} : la partie générale ne connaît pas « ${name} ».`;
    }
  }
}

/** Règle 7 : l'ordre des étages, et ce qu'aucune autre pièce n'emploie. */
function* f_assemblyProblems(sources) {
  const catalog = f_assembleCatalog(F_ENGINE_ORGANS);
  const isPiston = ({ path }) => f_stageOf(basename(path, '.sql')) !== null;
  for (const { path, code } of sources.filter(isPiston)) {
    const name = basename(path, '.sql');
    if (!catalog.pistons.some((piston) => piston.name === name)) yield `${path} : ce piston n’est dans aucune fiche d’organe.`;
    for (const other of f_stageViolations(name, f_namesIn(code, F_NAME))) yield `${path} : l’étage ${f_stageOf(name)} ne lit pas « ${other} ».`;
  }
  // Une fiche déclare une pièce ; ce qui l'emploie est ailleurs : le code, un piston, un script.
  const texts = sources.filter(({ path }) => !path.includes('/f_organs/'));
  const users = (word, except) => texts.some(({ path, code }) => basename(path, extname(path)) !== except && word.test(code));
  const named = (name) => new RegExp(`(?<!\\w)${name.replaceAll('.', '\\.')}(?!\\w)`);
  const served = new Set(Object.values(catalog.readings).map((reading) => reading.piston));
  const rules = catalog.kinds.envelope.details.rules.fieldsByName;
  const unused = [
    ...catalog.pistons.filter(({ name }) => !served.has(name) && !users(named(name), name)).map(({ name }) => name),
    ...['buses', 'sockets', 'filters', 'formulas', 'messages'].flatMap((section) => Object.keys(catalog[section]).filter((name) => !users(named(name)))),
    ...Object.entries(catalog.settings).filter(([key, { rule }]) => (rule ? !rules.has(rule) : !users(named(key)))).map(([key]) => key),
  ];
  for (const name of unused) yield `« ${name} » (${[...F_ENGINE_ORGANS].find((organ) => JSON.stringify(organ).includes(name))?.code}) : aucune pièce ne l’emploie.`;
}

/**
 * Contrôle un dépôt qui emploie le moteur.
 * @param {{ root: string, folders: string[], callers?: string[], hostWords?: RegExp | null, schema?: string, engine?: string, ignored?: string[] }} options
 *   `folders`    les dossiers de l'hôte à lire, depuis `root`
 *   `callers`    ceux qui parlent au moteur : des fichiers, ou des dossiers (terminés par « / »)
 *   `hostWords`  ce qui ne doit jamais entrer dans le moteur : ses tables, ses pages, ses autres préfixes
 *   `engine`     le dossier du moteur, celui de ce fichier s'il n'est pas donné
 *   `ignored`    les dossiers de l'hôte qui ne sont pas du code (ses sauvegardes), écartés où qu'ils soient
 * @returns {{ files: number, problems: string[] }}
 */
export function f_controlSources({ root, folders, callers = [], hostWords = null, schema = F_DEFAULT_SCHEMA, engine = F_HOME, ignored = [] }) {
  const own = f_sourcesOf(dirname(engine), basename(engine));
  const host = folders.flatMap((folder) => f_sourcesOf(root, folder, engine, ignored));
  const located = (rules, options) => (source) => [...rules(source, options)].map((problem) => `${source.path} : ${problem}`);
  return {
    files: own.length + host.length,
    problems: [
      ...host.flatMap(located(f_hostProblems, { callers, schema, engineFolder: basename(engine) })),
      ...own.flatMap(located(f_engineProblems, { hostWords })),
      ...f_partProblems(own),
      ...f_assemblyProblems(own),
    ],
  };
}
