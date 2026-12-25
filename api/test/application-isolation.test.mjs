// Frontières du site (docs/ARCHITECTURE.md § 9). Une même règle pour les imports, les réexports
// et les chargements différés. Le compilateur du site lit le code sans l'exécuter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTERFACES_SPECIFIQUES } from '../src/moteur/m_services/m_texte/m_contenus.mjs';
import { needsTypeScript, sourceDependencies, ts } from './helpers/source-dependencies.mjs';

const app = fileURLToPath(new URL('../../web/src/app/', import.meta.url));
const files = (await readdir(app, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && /\.(ts|scss|html)$/.test(f.name) && !f.name.endsWith('.spec.ts'))
  .map((f) => join(f.parentPath, f.name).slice(app.length).split(sep).join('/')).sort();
const read = (rel) => readFile(join(app, rel), 'utf8');
const APPLICATIONS = ['bpm', 'astra', ...INTERFACES_SPECIFIQUES];
const REGISTRY = 'platform/applications.ts';
// Tiré des fiches d'inscription : il importe la déclaration de chaque interface, et rien d'autre d'une application.
const INTERFACES = 'platform/interfaces.gen.ts';
const GRAND_NOYAU = 'platform/grand-noyau.ts';
const REGISTRE = 'sections/inscriptions.ts';
const CADRE = 'platform/cadre.ts';
// La bascule du registre en 2b ferme simultanément l'ancien accès pour toutes les applications.
const ancienRegistre = ts && sourceDependencies(await read(REGISTRE), REGISTRE)
  .imports.some(({ spec }) => spec === '../astra/cadre');
const cadreAutorise = (target) => target === CADRE || (ancienRegistre && target === 'astra/cadre.ts');
const FONCTIONNALITES = /^sections\/[^/]+\/fonctionnalites\//;
const APP_ROOT = (rel) => rel.match(/^(sections\/[^/]+\/application|hybrides\/[^/]+)\//)?.[1] ?? null;
const INSCRIPTION = (rel) => /^(sections\/[^/]+\/application|hybrides\/[^/]+)\/inscription\.ts$/.test(rel);
const hosted = (rel) => /^(sections|hybrides)\//.test(rel);
const applicationOf = (rel) => APPLICATIONS.find((a) => rel.startsWith(a + '/')) ?? null;

// Les imports du dépôt sont relatifs. Normaliser aussi les chemins racine et les extensions de sortie JS.
function targetOf(rel, spec) {
  const path = spec.split(/[?#]/, 1)[0];
  const target = path.startsWith('.') ? posix.join(posix.dirname(rel), path)
    : /^\/?(?:web\/)?src\/app\//.test(path) ? posix.normalize(path.replace(/^\/?(?:web\/)?src\/app\//, ''))
    : path.startsWith('/') ? path : null;
  if (!target) return null; // bibliothèque externe
  return /\.(ts|json|scss|html)$/.test(target) ? target : target.replace(/\.js$/, '') + '.ts';
}

/** La cible est déjà normalisée. Un écran ne peut pas contourner son contrat par un autre point d'entrée. */
function allowed(rel, target) {
  const own = applicationOf(rel), other = applicationOf(target);
  if (rel === REGISTRE) return cadreAutorise(target) || INSCRIPTION(target);
  if (FONCTIONNALITES.test(rel)) return target === GRAND_NOYAU || FONCTIONNALITES.test(target);
  const root = APP_ROOT(rel);
  if (root) return target.startsWith(root + '/') || target === GRAND_NOYAU || cadreAutorise(target) || FONCTIONNALITES.test(target);
  if (hosted(target)) return target === REGISTRE && (own === 'astra' || rel === REGISTRY);
  if (own && (target.startsWith('../') || target.startsWith('/'))) return false;
  if (!other || own === other) return true;
  if (rel === REGISTRY || rel === INTERFACES) return target.endsWith('.application.ts');
  // Une interface spécifique a sa propre copie de BPM (<id>/bpm/) : elle ne lit ni bpm/ ni astra/ (archive BPM-Astra).
  return other === 'bpm' && own === 'astra';
}

// Les interfaces spécifiques passent par BpmApi, les sections par le grand noyau. Pas de transport parallèle.
function directHttp(source) {
  function visit(node) {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) && /^\/api(?:\/|$)/.test(node.text)) return true;
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const name = node.expression.getText(source);
      if (/^(?:(?:globalThis|window)\.)?(?:fetch|XMLHttpRequest|EventSource|WebSocket)$/.test(name)) return true;
    }
    return ts.forEachChild(node, visit);
  }
  return visit(source);
}

function inspect(rel, text) {
  const { imports, sourceFile } = sourceDependencies(text, rel);
  const errors = [], registrations = [];
  // Dans MPV, même les briques de présentation passent par le connecteur de la plateforme.
  const own = applicationOf(rel);
  const guarded = hosted(rel) || own === 'mon-projet-de-vie' || (INTERFACES_SPECIFIQUES.includes(own) && !rel.startsWith(own + '/bpm/'));
  if (guarded && directHttp(sourceFile)) errors.push(`${rel} : accès réseau direct`);
  if (FONCTIONNALITES.test(rel)) {
    for (const stmt of sourceFile.statements) {
      if (ts.isClassDeclaration(stmt) && ts.getDecorators(stmt)?.some((d) => /(?:^|\.)Component$/.test(d.expression.expression?.getText(sourceFile)))) {
        errors.push(`${rel} : composant d’écran`);
      }
    }
  }
  for (const { spec, line, dynamic, typeOnly } of imports) {
    const at = `${rel}:${line}`;
    if (spec === null) { errors.push(`${at} : cible d’import calculée, dépendance invérifiable`); continue; }
    const target = targetOf(rel, spec);
    if (target && !allowed(rel, target)) errors.push(`${at} → ${spec} (${target})`);
    if (guarded && !typeOnly && spec === '@angular/common/http') errors.push(`${at} : transport HTTP direct`);
    if (INSCRIPTION(rel) && !typeOnly && !dynamic) errors.push(`${at} : seuls les types et les écrans différés sont admis`);
    if (rel === REGISTRE && target && INSCRIPTION(target) && !typeOnly && !dynamic) registrations.push(target);
  }
  return { errors, registrations, archive: imports.some(({ spec }) => spec && targetOf(rel, spec) === 'astra/cadre.ts') };
}

test('MPV : les pages et le cadre délèguent les lectures et les commandes aux contrôleurs sans rendu', needsTypeScript, async () => {
  for (const rel of files.filter(f => /^mon-projet-de-vie\/(pages|cadre)\/.*\.ts$/.test(f))) {
    const { sourceFile } = sourceDependencies(await read(rel), rel);
    const controller = rel.endsWith('.controller.ts');
    for (const statement of sourceFile.statements) {
      if (ts.isClassDeclaration(statement) && controller) {
        const decorators = ts.getDecorators(statement) ?? [];
        assert.ok(decorators.some(d => d.expression.getText(sourceFile) === 'Directive()'), rel);
      }
      if (controller || !ts.isImportDeclaration(statement)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      assert.ok(!bindings.elements.some(e => (e.propertyName ?? e.name).text === 'BpmApi'), rel);
    }
  }
});

test('isolation : le code commun, les interfaces et les trois étages du site respectent leurs points d’entrée', needsTypeScript, async () => {
  const errors = [], registrations = [];
  const legacy = [];
  for (const rel of files.filter((f) => f.endsWith('.ts'))) {
    const result = inspect(rel, await read(rel));
    if (hosted(rel) && result.archive) legacy.push(rel);
    errors.push(...result.errors);
    registrations.push(...result.registrations);
  }
  assert.deepEqual(errors, []);
  // Une régression isolée du registre ne doit pas réactiver la compatibilité après 2b.
  assert.equal(legacy.length, ancienRegistre ? 12 : 0, legacy.join(', '));
  assert.deepEqual(registrations.sort(), files.filter(INSCRIPTION), 'chaque application autonome a une ligne dans le registre');
});

test('isolation : aucun fichier propre à une application n’est rangé dans le code commun', () => {
  const named = (rel) => APPLICATIONS.some((a) => posix.basename(rel).startsWith(a + '-'));
  assert.deepEqual(files.filter((rel) => !hosted(rel) && !applicationOf(rel) && named(rel)), []);
});

test('isolation : les composants communs de page n’importent ni ne nomment de type d’application', async () => {
  for (const f of ['shared/page-toolbar.component.ts', 'shared/page-banner.component.ts', 'shared/page-heading.component.ts']) {
    assert.doesNotMatch(await read(f), /bpm-toolbar|bpm-context-toolbar|bpm-focus-mark|BpmContextInfo|projet de vie/, f);
  }
});

test('isolation : la création d’utilisateur est un écran du socle, sans application particulière', async () => {
  assert.match(await read('app.routes.ts'), /path: 'utilisateurs'[^\n]*loadComponent: \(\) => import\('\.\/users\/onboarding'\)/);
});

test('contrat d’interface : chaque interface se déclare et présente les écrans de BPM', async () => {
  assert.ok(INTERFACES_SPECIFIQUES.length > 0);
  for (const id of ['astra', ...INTERFACES_SPECIFIQUES]) {
    const declaration = files.filter((f) => applicationOf(f) === id && f.endsWith('.application.ts') && !f.startsWith(id + '/bpm/'));
    assert.equal(declaration.length, 1, `${id} : une déclaration d’application`);
    const text = await read(declaration[0]);
    assert.match(text, id === 'astra' ? /role: 'standard'/ : /role: 'specifique'/, id);
    // Une application neuve sur son propre module (sans copie de bpm/) ne note pas d'origine.
    if (id !== 'astra' && !files.some((f) => f.startsWith(id + '/bpm/'))) continue;
    assert.match(text, /builtOn: 'bpm'/, id);
    if (id !== 'astra') assert.match(text, /origine: \{ interface: 'bpm-astra', commit: '[0-9a-f]{7,40}' \}/, `${id} note l’origine de sa copie`);
  }
});

test('trois étages : chaque fichier de sections/ et hybrides/ est dans les fonctionnalités d’une section ou dans une application autonome', () => {
  assert.deepEqual(files.filter((rel) => hosted(rel) && rel !== REGISTRE && !FONCTIONNALITES.test(rel) && !APP_ROOT(rel)), []);
  assert.deepEqual(files.filter((rel) => FONCTIONNALITES.test(rel) && !rel.endsWith('.ts')), [], 'fonctionnalités sans écran');
});

test('isolation : les imports indirects passent par les mêmes contrôles que les imports nommés', needsTypeScript, () => {
  const rel = 'mon-projet-de-vie/page.ts';
  for (const source of [
    "import '../astra/cadre';",
    'export * from "../bpm/contrat-interface/declaration";',
    'export type { X } from "../bpm/contrat-interface/ecrans";',
    'type X = import("../bpm/data/model").X;',
    'const page = () => import( /* tardif */ `../astra/page`);',
    "const page = () => import('../' + chemin);",
    "const x = require('../astra/cadre');",
    "import { HttpClient as Client } from '@angular/common/http';",
    'window.fetch(url);',
  ]) assert.ok(inspect(rel, source).errors.length, source);
  assert.deepEqual(inspect(rel, `
    // import '../astra/cadre';
    const exemple = "import('../bpm/data/model')";
    export type { LifeGoal } from './bpm/contrat-interface/ecrans';
    const page = () => import('./pages/accueil');
  `).errors, []);
});

test('trois étages : les applications restent indépendantes du socle et les unes des autres', needsTypeScript, () => {
  const checks = [
    ['mon-projet-de-vie/bpm/pages/test.ts', "import { HttpClient } from '@angular/common/http';"],
    [CADRE, "export * from '../astra/cadre';"],
    ['sections/budget/application/page.ts', "import '../../../astra/astra-parts';"],
    ['sections/budget/fonctionnalites/calcul.ts', "import '../../../platform/cadre';"],
    ['core/lecture.ts', "import '../sections/inscriptions';"],
    [REGISTRY, "import '../astra/page';"],
    ['astra/cadre.ts', "export * from '../sections/projets/application/page';"],
    ['sections/budget/fonctionnalites/calcul.ts', "import '../../../astra/cadre';"],
    ['sections/budget/fonctionnalites/calcul.ts', '@Component({}) class Ecran {}'],
    ['sections/budget/application/inscription.ts', "  import { page } from './page';"],
    ['sections/budget/application/page.ts', "fetch(url);"],
    ['hybrides/dossier/page.ts', "import('../../sections/budget/application/page');"],
  ];
  for (const [rel, source] of checks) assert.ok(inspect(rel, source).errors.length, rel + ' ' + source);
  assert.deepEqual(inspect('hybrides/dossier/page.ts', `
    import { Api } from '../../platform/grand-noyau';
    import { calcul } from '../../sections/budget/fonctionnalites/calcul';
    import { contexte } from '../../platform/cadre';
  `).errors, []);
});

test('découplage disque DEC-02 / REV-08 : aucun fichier de web/src/app ne peut importer depuis api/', needsTypeScript, async () => {
  const violations = [];
  for (const rel of files) {
    if (!rel.endsWith('.ts')) continue;
    const text = await read(rel);
    const { imports } = sourceDependencies(text, rel);
    for (const { spec } of imports) {
      if (spec && /(?:^|\/)api\//.test(spec)) violations.push(`${rel} → ${spec}`);
    }
  }
  assert.deepEqual(violations, [], 'tout code partagé entre web/ et api/ doit vivre dans shared/');
});

test('feuilles de style : une interface spécifique ne lit aucune feuille de bpm/ ni d’astra/, seulement sa copie', async () => {
  const violations = [];
  for (const rel of files) {
    const own = applicationOf(rel);
    if (!INTERFACES_SPECIFIQUES.includes(own) || !/\.(ts|scss)$/.test(rel)) continue;
    const text = await read(rel);
    const specs = rel.endsWith('.ts')
      ? [...text.matchAll(/(?:styleUrls?|templateUrl)\s*:\s*(\[[\s\S]*?\]|'[^']*'|"[^"]*")/g)].flatMap((m) => [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((p) => p[1]))
      : [...text.matchAll(/@(?:use|import|forward)\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const spec of specs.filter((x) => x.startsWith('.'))) {
      const target = posix.join(posix.dirname(rel), spec);
      if (['bpm', 'astra'].includes(applicationOf(target))) violations.push(`${rel} → ${spec}`);
    }
  }
  assert.deepEqual(violations, [], 'une interface spécifique emploie sa propre copie (web/src/app/<id>/bpm/)');
});

test('Zone Tampon S5 : aucune interface spécifique active n’emploie bpmLoader brut (passer par creerRelaisEcran ou creerLectureTampon)', async () => {
  const violations = [];
  for (const rel of files) {
    const own = applicationOf(rel);
    if (!INTERFACES_SPECIFIQUES.includes(own) || !rel.endsWith('.ts')) continue;
    const text = await read(rel);
    if (/\bbpmLoader\b/.test(text)) violations.push(rel);
  }
  assert.deepEqual(violations, [], 'les lectures réactives des interfaces actives passent exclusivement par platform/tampon/');
});
