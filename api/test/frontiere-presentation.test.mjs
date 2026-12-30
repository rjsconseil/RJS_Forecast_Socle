// Garde-fou mécanique de la Frontière #1 (Axe 3 & Axe 4 — Lot S4c).
// Garantit par analyse AST TypeScript :
//   1. Aucun composant de Présentation pure (`@Component` dans `mon-projet-de-vie/` et `calendar/calendar.component.ts`)
//      n'importe au runtime un module ou un symbole technique/réseau interdit (`shared/contrats-flux/index.mjs`),
//      ni n'appelle directement HTTP/fetch/EventSource/WebSocket ou une route `/api/...`.
//   2. Aucun `@Component` dans les vues/composants métier de `mon-projet-de-vie/` (`vues/`, `vie/`, `projets/`,
//      `objectifs/`, `ui/`) n'hérite d'un contrôleur (`extends *Controller`) : la composition via `inject(...)` est obligatoire.
//   3. La Zone Tampon (`platform/tampon/`, `mon-projet-de-vie/tampon/`, `famille/tampon/`, `*.relais.ts`, `*.controller.ts`)
//      ne contient aucun transport HTTP direct (tout passe par `chub/` ou `core/api.service`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  estChampTechniqueEntrant,
  IMPORTS_INTERDITS_PRESENTATION_PURE,
  TYPES_INVISIBLES,
  SYMBOLES_INTERDITS_PRESENTATION_PURE,
} from '../../m_moteur/shared/m_flows.mjs';
import { needsTypeScript, sourceDependencies, ts } from './helpers/source-dependencies.mjs';

const appDir = fileURLToPath(new URL('../../web/src/app/', import.meta.url));
const read = (rel) => readFile(join(appDir, rel), 'utf8');

const SYMBOLES_INTERDITS = new Set(SYMBOLES_INTERDITS_PRESENTATION_PURE);
const TYPES_INTERDITS = new Set(TYPES_INVISIBLES);

function targetOf(rel, spec) {
  const clean = spec.split(/[?#]/, 1)[0];
  const resolved = clean.startsWith('.') ? posix.join(posix.dirname(rel), clean) : posix.normalize(clean);
  return resolved.replace(/^.*?src\/app\//, '').replace(/\.[cm]?[jt]s$/, '');
}

function isForbiddenModule(rel, spec) {
  const resolved = targetOf(rel, spec);
  return IMPORTS_INTERDITS_PRESENTATION_PURE.some((interdit) => (
    spec === interdit
    || resolved === interdit
    || resolved.startsWith(interdit + '/')
    || resolved.endsWith('/' + interdit)
  ));
}

function importAliases(sourceFile) {
  const aliases = new Map();
  for (const stmt of sourceFile.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const bindings = stmt.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) aliases.set(el.name.text, (el.propertyName ?? el.name).text);
    }
  }
  return aliases;
}

function hasComponentDecorator(stmt, sourceFile, aliases) {
  if (!ts.isClassDeclaration(stmt)) return false;
  return (ts.getDecorators(stmt) ?? []).some((d) => {
    const expr = d.expression;
    const callee = ts.isCallExpression(expr) ? expr.expression : expr;
    const nom = callee.getText(sourceFile);
    return /(?:^|\.)Component$/.test(aliases.get(nom) ?? nom);
  });
}

function directHttpUsage(sourceFile) {
  const hits = [];
  function visit(node) {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) && /^\/api(?:\/|$)/.test(node.text)) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      hits.push(`ligne ${line} : route directe "${node.text}"`);
    }
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const expr = node.expression;
      const name = ts.isElementAccessExpression(expr) && ts.isStringLiteralLike(expr.argumentExpression)
        ? expr.expression.getText(sourceFile) + '.' + expr.argumentExpression.text
        : expr.getText(sourceFile);
      if (/^(?:(?:globalThis|window)\.)?(?:fetch|XMLHttpRequest|EventSource|WebSocket)$/.test(name)) {
        const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
        hits.push(`ligne ${line} : appel réseau direct ${name}`);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return hits;
}

/**
 * Inspecte un fichier de Présentation pure (`@Component`) :
 * retourne la liste des violations AST (imports runtime interdits, symboles interdits,
 * héritage de contrôleur dans `bpm/`, accès HTTP direct).
 */
export function inspectPresentationPure(rel, text) {
  const { sourceFile } = sourceDependencies(text, rel);
  const errors = [];
  const aliases = importAliases(sourceFile);
  const isComponentFile = sourceFile.statements.some((s) => hasComponentDecorator(s, sourceFile, aliases));
  if (!isComponentFile) return { isComponentFile: false, errors };

  // Les imports de modèles métier sont permis. Les types réservés au tampon
  // sont interdits même en import type, y compris sous alias ou via un espace de noms.
  const signaler = (node, message) => {
    const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
    errors.push(`${rel}:${line} : ${message}`);
  };
  function verifier(node) {
    if (ts.isIdentifier(node) && TYPES_INTERDITS.has(node.text)) {
      signaler(node, `type réservé au tampon (${node.text})`);
    }
    // "preview" désigne aussi une prévisualisation destinée à l'utilisateur.
    const nom = (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && node.text;
    if (nom && nom !== 'preview' && estChampTechniqueEntrant(nom)) {
      signaler(node, `contexte technique entrant (${nom})`);
    }
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const clause = ts.isImportDeclaration(node) ? node.importClause : node;
      const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : node.exportClause;
      const specs = bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)) ? bindings.elements : null;
      if (!clause?.isTypeOnly) {
        const runtime = specs?.filter((el) => !el.isTypeOnly) ?? [];
        const spec = node.moduleSpecifier?.text;
        if (spec && (!specs?.length || clause?.name || runtime.length) && isForbiddenModule(rel, spec)) {
          signaler(node, `module technique interdit (${spec})`);
        }
        for (const el of runtime) {
          const sym = (el.propertyName ?? el.name).text;
          if (SYMBOLES_INTERDITS.has(sym)) signaler(node, `symbole technique interdit (${sym})`);
        }
        if (clause?.name && SYMBOLES_INTERDITS.has(clause.name.text)) signaler(node, 'import par défaut interdit');
      }
    }
    if (ts.isPropertyAccessExpression(node) && SYMBOLES_INTERDITS.has(node.name.text)) {
      signaler(node, `symbole technique interdit (${node.name.text})`);
    }
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
      const cible = node.arguments[0];
      if (!cible || !ts.isStringLiteralLike(cible) || isForbiddenModule(rel, cible.text)) {
        signaler(node, 'import dynamique technique ou non vérifiable');
      }
    }
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) &&
        !node.isTypeOnly && isForbiddenModule(rel, node.moduleReference.expression.text)) {
      signaler(node, 'module technique interdit');
    }
    ts.forEachChild(node, verifier);
  }
  verifier(sourceFile);

  // 3. Zéro héritage `extends *Controller` dans les vues/composants métier de `mon-projet-de-vie/`.
  if (rel.startsWith('mon-projet-de-vie/') && !rel.startsWith('mon-projet-de-vie/pages/') && !rel.startsWith('mon-projet-de-vie/cadre/')) {
    for (const stmt of sourceFile.statements) {
      if (!hasComponentDecorator(stmt, sourceFile, aliases) || !stmt.heritageClauses) continue;
      for (const h of stmt.heritageClauses) {
        if (h.token !== ts.SyntaxKind.ExtendsKeyword) continue;
        for (const t of h.types) {
          const base = t.expression.getText(sourceFile);
          if (/Controller$/.test(aliases.get(base) ?? base)) {
            const line = sourceFile.getLineAndCharacterOfPosition(stmt.getStart(sourceFile)).line + 1;
            errors.push(`${rel}:${line} : héritage de contrôleur interdit (${base}) — composer via inject()`);
          }
        }
      }
    }
  }

  // 4. Zéro appel réseau direct ou route `/api/...`.
  for (const hit of directHttpUsage(sourceFile)) {
    errors.push(`${rel} : ${hit}`);
  }

  return { isComponentFile: true, errors };
}

/**
 * Inspecte un fichier de la Zone Tampon (`platform/tampon/`, `*.relais.ts`, `*.controller.ts`) :
 * aucun transport HTTP brut (`@angular/common/http`, `fetch`, `XMLHttpRequest`, `/api/...`).
 */
export function inspectZoneTampon(rel, text) {
  const { imports, sourceFile } = sourceDependencies(text, rel);
  const errors = [];
  for (const imp of imports) {
    if (!imp.typeOnly && (!imp.spec || /^@angular\/common\/http(?:\/|$)/.test(targetOf(rel, imp.spec)))) {
      errors.push(`${rel}:${imp.line} : transport HTTP direct interdit en Zone Tampon (@angular/common/http)`);
    }
  }
  for (const hit of directHttpUsage(sourceFile)) {
    errors.push(`${rel} : ${hit}`);
  }
  return errors;
}

const allTsFiles = (await readdir(appDir, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name.endsWith('.ts') && !f.name.endsWith('.spec.ts'))
  .map((f) => join(f.parentPath, f.name).slice(appDir.length).split(sep).join('/'))
  .sort();

test('Frontière #1 · Présentation pure MPV : 100 % des @Component respectent la frontière hermétique', needsTypeScript, async () => {
  const mpvFiles = allTsFiles.filter((rel) => (
    rel.startsWith('mon-projet-de-vie/')
    && !rel.startsWith('mon-projet-de-vie/contrats/')
    && !rel.startsWith('mon-projet-de-vie/tampon/')
  ));
  let inspectedComponents = 0;
  const violations = [];
  for (const rel of mpvFiles) {
    const res = inspectPresentationPure(rel, await read(rel));
    if (res.isComponentFile) inspectedComponents++;
    violations.push(...res.errors);
  }
  assert.ok(inspectedComponents >= 60, `au moins 60 composants MPV contrôlés (trouvés : ${inspectedComponents})`);
  assert.deepEqual(violations, []);
});

test('Frontière #1 · Présentation pure Famille : 100 % des @Component respectent la frontière hermétique', needsTypeScript, async () => {
  const familleFiles = allTsFiles.filter((rel) => rel.startsWith('famille/') && !rel.startsWith('famille/tampon/'));
  let inspectedComponents = 0;
  const violations = [];
  for (const rel of familleFiles) {
    const res = inspectPresentationPure(rel, await read(rel));
    if (res.isComponentFile) inspectedComponents++;
    violations.push(...res.errors);
  }
  assert.ok(inspectedComponents >= 40, `au moins 40 composants Famille contrôlés (trouvés : ${inspectedComponents})`);
  assert.deepEqual(violations, []);
});

test('Frontière #1 · Présentation pure Financement : 100 % des @Component respectent la frontière hermétique', needsTypeScript, async () => {
  const financementFiles = allTsFiles.filter((rel) => rel.startsWith('financement/'));
  let inspectedComponents = 0;
  const violations = [];
  for (const rel of financementFiles) {
    const res = inspectPresentationPure(rel, await read(rel));
    if (res.isComponentFile) inspectedComponents++;
    violations.push(...res.errors);
  }
  assert.ok(inspectedComponents >= 1, `au moins 1 composant Financement contrôlé (trouvés : ${inspectedComponents})`);
  assert.deepEqual(violations, []);
});

test('Frontière #1 · Calendrier : calendar.component.ts respecte la Présentation pure', needsTypeScript, async () => {
  const rel = 'calendar/calendar.component.ts';
  const res = inspectPresentationPure(rel, await read(rel));
  assert.equal(res.isComponentFile, true);
  assert.deepEqual(res.errors, []);
});

test('Frontière #1 · Zone Tampon : aucun transport HTTP direct hors chub/ et core/api.service', needsTypeScript, async () => {
  const tamponFiles = allTsFiles.filter((rel) => (
    rel.startsWith('platform/tampon/')
    || rel.startsWith('mon-projet-de-vie/tampon/')
    || rel.startsWith('famille/tampon/')
    || rel === 'financement/financer-acces.ts'
    || rel.endsWith('.relais.ts')
    || (rel.startsWith('mon-projet-de-vie/') && rel.endsWith('.controller.ts'))
  ));
  assert.ok(tamponFiles.length >= 45, `au moins 45 fichiers de Zone Tampon contrôlés (trouvés : ${tamponFiles.length})`);
  const violations = [];
  for (const rel of tamponFiles) {
    violations.push(...inspectZoneTampon(rel, await read(rel)));
  }
  assert.deepEqual(violations, []);
});

test('Frontière #1 · contre-exemples : le garde-fou AST détecte chaque contournement', needsTypeScript, () => {
  const badComponents = [
    ['mon-projet-de-vie/vues/ex.ts', `import { Component } from '@angular/core';\nimport { MpvAcces } from '../tampon';\n@Component({ template: '' }) export class X { api = MpvAcces; }`],
    ['mon-projet-de-vie/vues/ex.ts', `import { Component } from '@angular/core';\nimport { type Foo, newRequestKey } from '../tampon';\n@Component({ template: '' }) export class X { k = newRequestKey(); }`],
    ['mon-projet-de-vie/vues/ex.ts', `import { Component } from '@angular/core';\nimport { HttpClient } from '@angular/common/http';\n@Component({ template: '' }) export class X {}`],
    ['mon-projet-de-vie/vues/ex.ts', `import { Component } from '@angular/core';\nimport { ProjectFunding } from '../ui/project-funding';\n@Component({ template: '' }) export class X {}`],
    ['mon-projet-de-vie/vues/ex.ts', `import { Component } from '@angular/core';\nimport { BpmCapsController } from './caps.controller';\n@Component({ template: '' }) export class X extends BpmCapsController {}`],
    ['mon-projet-de-vie/pages/quotidien/ex.ts', `import { Component } from '@angular/core';\n@Component({ template: '' }) export class X { load() { return fetch('/api/mon-projet-de-vie/life-management'); } }`],
  ];
  for (const [rel, src] of badComponents) {
    const res = inspectPresentationPure(rel, src);
    assert.ok(res.errors.length > 0, `violation attendue pour ${src}`);
  }

  // Un composant propre (import type seul + injection d'un relais/contrôleur) doit passer à 0 violation.
  const clean = inspectPresentationPure('mon-projet-de-vie/vues/propre.ts', `
    import { Component, inject } from '@angular/core';
    import type { MpvAcces, PeriodSummary } from '../tampon';
    import { BpmCapsController } from './caps.controller';
    @Component({ template: '' })
    export class Propre {
      readonly ctrl = inject(BpmCapsController);
    }
  `);
  assert.deepEqual(clean.errors, []);

  // Zone Tampon : un appel fetch ou HttpClient direct doit être rejeté.
  assert.ok(inspectZoneTampon('mon-projet-de-vie/ui/ex.relais.ts', `import { HttpClient } from '@angular/common/http';\nexport class R {}`).length > 0);
  assert.ok(inspectZoneTampon('platform/tampon/ex.ts', `export const load = () => fetch('/api/health');`).length > 0);
  assert.deepEqual(inspectZoneTampon('mon-projet-de-vie/ui/ex.relais.ts', `import { MpvAcces } from '../tampon';\nexport class R { a = MpvAcces; }`), []);
});

test('Frontière #1 · types invisibles, réexports, alias et imports calculés', needsTypeScript, () => {
  const rel = 'mon-projet-de-vie/vues/ex.ts';
  const composant = `import { Component as Vue } from '@angular/core'; @Vue({ template: '' }) class X {}`;
  const interdits = [
    ...TYPES_INVISIBLES.map(nom => `import type { ${nom} as Interne } from '../../platform/tampon';`),
    "import { type DiagnosticErreur as Diagnostic } from '../../platform/tampon';",
    "type Interne = import('../../platform/tampon').IdentiteConcurrence;",
    "export { MpvAcces as Public } from './baril';",
    "export * from '../tampon';",
    "const api = require('src/app/mon-projet-de-vie/tampon/index.ts');",
    "const api = import('./' + chemin);",
    "import api = require('../tampon');",
    "import * as technique from './baril'; const service = technique.MpvAcces;",
    "const cle = { expectedRevisions: {} };",
    "const headers = { 'X-User-ID': 'u' };",
    "globalThis['fetch'](url);",
  ];
  for (const source of interdits) {
    const res = inspectPresentationPure(rel, composant + source);
    assert.equal(res.isComponentFile, true);
    assert.ok(res.errors.length > 0, source);
  }
  const heritage = `import { BpmCapsController as Base } from './caps.controller'; @Component({}) class X extends Base {}`;
  assert.ok(inspectPresentationPure(rel, heritage).errors.length);
  assert.deepEqual(inspectPresentationPure(rel, composant +
    "import { type PeriodSummary } from '../tampon'; import type { VueUtilisateur } from '../../platform/tampon';").errors, []);
});
