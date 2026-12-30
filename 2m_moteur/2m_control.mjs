// MOTEUR 2IAM (2M_) — Contrôleur statique d'étanchéité & de discipline de nommage (8 règles bloquantes CI).
//
// Dans le moteur (`2m_moteur/`) :
//   1. Zéro import sortant : uniquement des chemins relatifs internes à `2m_moteur/` ou `node:*` ;
//   2a. Nommage fichiers/dossiers : `2m_*` ou `2M_EXT_*` (hors `package.json` racine et dossiers structurels neutres) ;
//   2b. Déclarations JS haut niveau : strictement `_2m_*` ou `_2M_*` ;
//   2c. Taxonomie SQL stricte par sorte : TABLE (`2M_<nom>` / `2M_<TRIG>_<nom>`), VIEW (`2M_VIEW_*` / `2M_EXT_*`),
//       FUNCTION (`2M_FUNC_*` / `2M_EXT_*`), PROCEDURE (`2M_PROC_*`), TRIGGER (`2M_TRIG_*`), INDEX (`2M_IDX_*`), SEQUENCE (`2M_SEQ_*`) ;
//   2d. Anti-rechute : interdiction absolue de tout préfixe inversé ambigu (`M2_` / `m2_`) dans le moteur ;
//   3. DDL strictement confiné à `base-de-donnees/` ;
//   4. Étanchéité stricte Partie I (`general`: 2M1–2M5) vs Partie II (`protocole2iam`: 2M6–2M10) ;
//   5. Zéro mot de l'hôte (`hostWords`) dans le moteur ;
//   6. Grammaire fermée `2M_EXT_*` (`_2M_LETTERS = {C,G,H,L,T,P,R,E}`) et loi DAG stricte `j < k` ;
//   7. Parité Manifeste ↔ organes/scripts et aucune prise (`sockets`) ou réglage (`settings`) mort.
//
// Hors du moteur (si `folders` hôte est fourni) :
//   - aucun fichier/déclaration JS ne s'approprie `_2m_`/`_2M_` (ni `2m_` en nom de fichier) hors `callers` ;
//   - tout identifiant `2M_EXT_*` suit la grammaire fermée ;
//   - Règle 8 (encapsulation `2m_shell`) : aucun fichier externe (même dans `callers`) ne peut importer un sous-chemin
//     profond de `2m_moteur/` ; seules les portes `2m_shell/2m_shell.mjs` et `2m_control.mjs` sont autorisées.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _2M_DEFAULT_SCHEMA } from './base-de-donnees/2m_names.mjs';
import {
  _2M_FILE_PREFIX,
  _2M_FORBIDDEN_ALIAS,
  _2M_JS_PREFIX,
  _2m_isExtensionName,
  _2m_isValidSqlObjectName,
  _2m_stageOf,
  _2m_stageViolations,
} from './shared/2m_grammar.mjs';
import { _2M_ENGINE_ORGANS, _2M_GENERAL_ORGANS, _2M_PROTOCOLE_ORGANS, _2m_assembleCatalog } from './shared/2m_manifest.mjs';

const _2M_HOME = dirname(fileURLToPath(import.meta.url));
const _2M_CODE_EXTS = new Set(['.mjs', '.cjs', '.js', '.mts', '.ts', '.tsx', '.sql', '.json']);
const _2M_IGNORED = new Set(['node_modules', 'dist', '.git']);
const _2M_ALLOWED_DIRS = new Set(['shared', 'base-de-donnees', 'api', '2m_shell', 'pistons']);

const _2M_EXT_TOKEN = /(?<![\w$])2M_EXT_[A-Za-z0-9_]*/g;
const _2M_JS_TOKEN = /(?<![\w$])_2[Mm]_\w*/g;
const _2M_SQL_TOKEN = /(?<![\w$])2[Mm]_\w*/g;
const _2M_TOP_LEVEL = /^(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm;
const _2M_HOST_DECL = /\b(?:export\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+(_2[Mm]_\w+)/g;
const _2M_CREATED = /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE)\s+(?:IF\s+NOT\s+EXISTS\s+)?(\S+)/g;
const _2M_SHAPING = /\b(?:CREATE|ALTER|DROP|TRUNCATE)\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE|SCHEMA)\b/;
const _2M_IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*['"`]([^'"`]+)['"`]/g;

const _2m_matches = (text, pattern, group = 0) => [...new Set([...text.matchAll(pattern)].map((m) => m[group]))];

function _2m_stripComments(filePath) {
  const raw = readFileSync(filePath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ');
  return extname(filePath) === '.sql'
    ? raw.replace(/--[^\n]*/g, '')
    : raw.replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

function _2m_collectSources(root, folder, skipAbs = '', ignored = []) {
  const found = [];
  const walk = (dir) => {
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      const full = join(dir, entry.name);
      if (_2M_IGNORED.has(entry.name) || ignored.includes(entry.name) || full === skipAbs) continue;
      if (entry.isDirectory()) walk(full);
      else if (_2M_CODE_EXTS.has(extname(entry.name))) {
        found.push({ path: relative(root, full).split(sep).join('/'), code: _2m_stripComments(full) });
      }
    }
  };
  walk(join(root, folder));
  return found;
}

function* _2m_engineProblems({ path, code }, { hostWords }) {
  const parts = path.split('/');
  const file = basename(path);
  const ext = extname(path);

  // Règle 2a : nommage strict des dossiers et fichiers internes (`2m_*` ou `2M_EXT_*`).
  const badDir = parts.slice(1, -1).find((part) => !_2M_ALLOWED_DIRS.has(part) && !_2M_FILE_PREFIX.test(part));
  if (badDir) yield `dossier « ${badDir} » : dans le moteur, tout sous-dossier métier porte le préfixe 2m_.`;
  if (!(parts.length === 2 && file === 'package.json') && !_2M_FILE_PREFIX.test(file)) {
    yield `fichier « ${file} » : dans le moteur, tout fichier porte le préfixe 2m_ ou 2M_EXT_.`;
  }

  // Règle 2d : anti-rechute — interdiction absolue de tout préfixe inversé ambigu (`M2_` / `m2_`).
  const badAlias = _2M_FORBIDDEN_ALIAS.exec(code);
  if (badAlias) {
    yield `« ${badAlias[0]} » : préfixe inversé ambigu interdit (utiliser 2m_ pour les fichiers, _2m_/_2M_ en JS, "2M_ en SQL).`;
  }

  // Règle 2b : déclarations JS haut niveau strictement préfixées `_2m_` / `_2M_`.
  if (ext === '.mjs' || ext === '.js') {
    for (const name of _2m_matches(code, _2M_TOP_LEVEL, 1)) {
      if (!_2M_JS_PREFIX.test(name)) yield `« ${name} » : déclaration haut niveau non préfixée (_2m_/_2M_ requis).`;
    }
  }

  // Règle 2c : taxonomie SQL stricte par sorte d'objet (TABLE, VIEW, FUNC, PROC, TRIG, IDX, SEQ, TYPE).
  for (const match of code.matchAll(_2M_CREATED)) {
    const kind = match[1];
    const rawTarget = match[2];
    if (/^(?:"\(|%|\$\{)/.test(rawTarget)) continue;
    const head = rawTarget.replace(/\([\s\S]*$/, '');
    const unquoted = head.replace(/^"|"$/g, '');
    if (!head.startsWith('"2M_') || !_2m_isValidSqlObjectName(kind, unquoted)) {
      yield `« ${head} » (${kind}) : viole la taxonomie SQL 2M_ (ex. "2M_<nom>", "2M_VIEW_*", "2M_FUNC_*", "2M_PROC_*", "2M_TRIG_*", "2M_IDX_*", "2M_SEQ_*", "2M_EXT_<0-9>_*").`;
    }
  }

  // Règle 3 : DDL strictement confiné à base-de-donnees/.
  if (parts[1] !== 'base-de-donnees' && _2M_SHAPING.test(code)) {
    yield 'instruction DDL hors de base-de-donnees/ : seule la couche installation modifie le schéma SQL.';
  }

  // Règle 1 : zéro import sortant (uniquement relatif dans le moteur ou node:*).
  if (ext === '.mjs' || ext === '.js') {
    for (const target of _2m_matches(code, _2M_IMPORT, 1)) {
      const inside = target.startsWith('.') && posix.normalize(posix.join(posix.dirname(path), target)).startsWith(`${parts[0]}/`);
      if (!inside && !target.startsWith('node:')) {
        yield `importe « ${target} » : le moteur ne s’appuie que sur lui-même et sur node:*.`;
      }
    }
  }

  // Règle 6a : tout identifiant 2M_EXT_* respecte la grammaire fermée _2M_LETTERS = {C,G,H,L,T,P,R,E}.
  for (const name of _2m_matches(code, _2M_EXT_TOKEN)) {
    if (/^2M_EXT_\w*[A-Za-z0-9]$/.test(name) && !_2m_isExtensionName(name)) {
      yield `« ${name} » viole la grammaire fermée 2M_EXT_* (C,G,H,L,T,P,R,E ou étage 0..9).`;
    }
  }

  // Règle 5 : zéro mot de l'hôte.
  const word = hostWords?.exec(code);
  if (word) yield `« ${word[0]} » appartient à l’hôte : le moteur doit rester 100 % agnostique.`;
}

function* _2m_partIsolationProblems(ownSources) {
  const belongsTo = (organ) => ({ path }) => (
    path.includes(`/2m_${organ.id}/`)
    || path.endsWith(`/2m_organs/2m_${organ.id}.mjs`)
    || Object.values(organ.scripts ?? {}).some((file) => path.endsWith(`/${file}.sql`))
  );

  const part2Symbols = new Set(_2M_PROTOCOLE_ORGANS.flatMap((organ) => [
    `2m_${organ.id}`,
    `_2m_${organ.id}`,
    `_2M_${organ.id.toUpperCase()}`,
    ...Object.keys(organ.sockets ?? {}),
    ...Object.keys(organ.buses ?? {}),
    ...(organ.pistons ?? []),
    ...Object.keys(organ.levers ?? {}),
    ...Object.keys(organ.lists ?? {}),
    ...Object.keys(organ.settings ?? {}),
  ]));

  for (const organ of _2M_GENERAL_ORGANS) {
    for (const { path, code } of ownSources.filter(belongsTo(organ))) {
      const tokens = new Set([
        ..._2m_matches(code, _2M_JS_TOKEN),
        ..._2m_matches(code, _2M_SQL_TOKEN),
        ..._2m_matches(code, _2M_EXT_TOKEN),
      ]);
      for (const forbidden of part2Symbols) {
        if (tokens.has(forbidden) || code.includes(`'${forbidden}'`) || code.includes(`"${forbidden}"`)) {
          yield `${path} : violation d’étanchéité Partie I → Partie II (référence interdite à « ${forbidden} »).`;
        }
      }
    }
  }
}

function* _2m_manifestAndDagProblems(ownSources, engineDir) {
  const catalog = _2m_assembleCatalog(_2M_ENGINE_ORGANS);
  const byPath = new Set(ownSources.map((s) => s.path));
  const rootName = basename(engineDir);

  // Règle 7a : chaque organe déclaré possède son fichier runtime et ses scripts SQL déclarés.
  for (const organ of catalog.organs) {
    const mountRel = `${rootName}/api/2m_${organ.id}/2m_${organ.id}.mjs`;
    if (!byPath.has(mountRel)) yield `${mountRel} : fichier runtime manquant pour l’organe ${organ.code} (${organ.id}).`;
    for (const scriptName of Object.values(organ.scripts ?? {})) {
      const sqlRel = `${rootName}/base-de-donnees/${scriptName}.sql`;
      if (!byPath.has(sqlRel)) yield `${sqlRel} : script SQL manquant pour l’organe ${organ.code} (${organ.id}).`;
    }
  }

  // Règle 6b : loi DAG stricte j < k sur tout piston SQL dans base-de-donnees/pistons/.
  for (const { path, code } of ownSources.filter((s) => s.path.includes('/pistons/') && s.path.endsWith('.sql'))) {
    const name = basename(path, '.sql');
    if (!catalog.pistons.some((p) => p.name === name)) {
      yield `${path} : piston SQL non déclaré dans une fiche d’organe.`;
    }
    for (const bad of _2m_stageViolations(name, _2m_matches(code, _2M_EXT_TOKEN))) {
      yield `${path} : violation DAG — l’étage ${_2m_stageOf(name)} ne peut pas lire « ${bad} ».`;
    }
  }

  // Règle 6c : validité des prises d'admission d'étage 0 et des alimentations natives (`feeds`).
  for (const [busName, bus] of Object.entries(catalog.buses ?? {})) {
    if (_2m_stageOf(busName) !== 0) yield `prise « ${busName} » : étage 0 obligatoire.`;
    if (!Array.isArray(bus.columns) || bus.columns.length === 0) yield `prise « ${busName} » : colonnes typées requises.`;
  }
  for (const feedName of Object.keys(catalog.feeds ?? {})) {
    if (!Object.hasOwn(catalog.buses ?? {}, feedName)) {
      yield `alimentation native « ${feedName} » : prise d’étage 0 correspondante introuvable.`;
    }
  }

  // Règle 7b : aucune prise (`sockets`) ou réglage (`settings`) déclaré ne tourne à vide.
  const nonOrganSources = ownSources.filter(({ path }) => !path.includes('/2m_organs/'));
  const usedSomewhere = (name) => {
    const re = new RegExp(`(?<!\\w)${name.replaceAll('.', '\\.')}(?!\\w)`);
    return nonOrganSources.some(({ code }) => re.test(code));
  };
  for (const socketName of Object.keys(catalog.sockets)) {
    if (!usedSomewhere(socketName)) yield `prise « ${socketName} » : déclarée mais jamais lue dans le moteur.`;
  }
  for (const settingKey of Object.keys(catalog.settings)) {
    if (!usedSomewhere(settingKey)) yield `réglage « ${settingKey} » : déclaré mais jamais lu dans le moteur.`;
  }
}

function* _2m_hostProblems({ path, code }, { callers, engineFolder }) {
  const isCaller = callers.some((place) => (place.endsWith('/') ? path.startsWith(place) : path === place));
  const reservedPart = path.split('/').find((part) => /^(?:_?2[Mm]_)/.test(part));
  if (reservedPart && !isCaller) yield `le nom « ${reservedPart} » est réservé au Moteur 2IAM.`;

  for (const name of _2m_matches(code, _2M_EXT_TOKEN)) {
    if (/^2M_EXT_\w*[A-Za-z0-9]$/.test(name) && !_2m_isExtensionName(name)) {
      yield `« ${name} » viole la grammaire 2M_EXT_* (C,G,H,L,T,P,R,E ou étage 0..9).`;
    }
  }

  const isJsLike = extname(path) === '.mjs' || extname(path) === '.js' || extname(path) === '.ts' || extname(path) === '.mts' || extname(path) === '.cjs';
  if (isJsLike) {
    // Règle 8 : encapsulation stricte `2m_shell` — zéro import profond dans `2m_moteur/` depuis l'hôte (même pour `callers`).
    const allowedEntries = new Set([`${engineFolder}/2m_shell/2m_shell.mjs`, `${engineFolder}/2m_control.mjs`]);
    for (const target of _2m_matches(code, _2M_IMPORT, 1)) {
      if (!target.includes(`${engineFolder}/`)) continue;
      const resolved = target.startsWith('.') ? posix.normalize(posix.join(posix.dirname(path), target)) : target;
      const tail = resolved.slice(resolved.indexOf(`${engineFolder}/`));
      if (!allowedEntries.has(tail)) {
        yield `import profond interdit vers « ${tail} » : passer exclusivement par ${engineFolder}/2m_shell/2m_shell.mjs.`;
      } else if (!isCaller) {
        yield `importe « ${tail} » sans être déclaré dans callers (seul le relais autorisé parle au moteur).`;
      }
    }
  }

  if (!isCaller && isJsLike) {
    for (const decl of _2m_matches(code, _2M_HOST_DECL, 1)) {
      yield `« ${decl} » : le préfixe _2m_/_2M_ est réservé au Moteur 2IAM.`;
    }
  }
}

/**
 * Contrôle statiquement la boîte noire `2m_moteur/` (et optionnellement les dossiers de l'hôte).
 * @param {{ root?: string, folders?: string[], callers?: string[], hostWords?: RegExp | null, schema?: string, engine?: string, ignored?: string[] }} [options]
 * @returns {{ files: number, engineFiles: number, hostFiles: number, schema: string, problems: string[] }}
 */
export function _2m_controlSources({
  root = dirname(_2M_HOME),
  folders = [],
  callers = [],
  hostWords = null,
  schema = _2M_DEFAULT_SCHEMA,
  engine = _2M_HOME,
  ignored = [],
} = {}) {
  const own = _2m_collectSources(dirname(engine), basename(engine));
  const host = folders.flatMap((folder) => _2m_collectSources(root, folder, engine, ignored));
  const locate = (fn, opts) => (source) => [...fn(source, opts)].map((msg) => `${source.path} : ${msg}`);

  return {
    files: own.length + host.length,
    engineFiles: own.length,
    hostFiles: host.length,
    schema,
    problems: [
      ...own.flatMap(locate(_2m_engineProblems, { hostWords })),
      ..._2m_partIsolationProblems(own),
      ..._2m_manifestAndDagProblems(own, engine),
      ...host.flatMap(locate(_2m_hostProblems, { callers, engineFolder: basename(engine) })),
    ],
  };
}
