// Garde-fou mécanique de la Frontière #1 (Axe 3 & Axe 4 — Lot S4c).
// Garantit par analyse AST TypeScript :
//   1. Aucun composant de Présentation pure (`@Component` dans `mon-projet-de-vie/` et `calendar/calendar.component.ts`)
//      n'importe au runtime un module ou un symbole technique/réseau interdit (`shared/contrats-flux/index.mjs`),
//      ni n'appelle directement HTTP/fetch/EventSource/WebSocket ou une route `/api/...`.
//   2. Aucun `@Component` dans `mon-projet-de-vie/bpm/` n'hérite d'un contrôleur (`extends Bpm*Controller`) :
//      la composition via `inject(...)` est obligatoire.
//   3. La Zone Tampon (`platform/tampon/`, `*.relais.ts`, `*.controller.ts`) ne contient aucun transport HTTP direct
//      (tout passe par `platform/connexion/` ou `core/api.service`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  IMPORTS_INTERDITS_PRESENTATION_PURE,
  SYMBOLES_INTERDITS_PRESENTATION_PURE,
} from '../../shared/contrats-flux/index.mjs';
import { needsTypeScript, sourceDependencies, ts } from './helpers/source-dependencies.mjs';

const appDir = fileURLToPath(new URL('../../web/src/app/', import.meta.url));
const read = (rel) => readFile(join(appDir, rel), 'utf8');

const EXTRA_SYMBOLES_INTERDITS = [
  'BpmDrafts',
  'toApiError',
  'UserDirectory',
  'Settlement',
  'ProjectFunding',
  'ProjectTaskFunding',
  'ProjectWriteFlow',
];
const SYMBOLES_INTERDITS = new Set([
  ...SYMBOLES_INTERDITS_PRESENTATION_PURE,
  ...EXTRA_SYMBOLES_INTERDITS,
]);

function targetOf(rel, spec) {
  const clean = spec.split(/[?#]/, 1)[0];
  if (clean.startsWith('.')) return posix.join(posix.dirname(rel), clean).replace(/\.js$/, '');
  return clean;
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

function hasComponentDecorator(stmt, sourceFile) {
  if (!ts.isClassDeclaration(stmt)) return false;
  return (ts.getDecorators(stmt) ?? []).some((d) => {
    const expr = d.expression;
    const callee = ts.isCallExpression(expr) ? expr.expression : expr;
    return /(?:^|\.)Component$/.test(callee.getText(sourceFile));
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
      const name = node.expression.getText(sourceFile);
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
  const { imports, sourceFile } = sourceDependencies(text, rel);
  const errors = [];
  const isComponentFile = sourceFile.statements.some((s) => hasComponentDecorator(s, sourceFile));
  if (!isComponentFile) return { isComponentFile: false, errors };

  // 1. Imports dynamiques / require / export-from non type-only vers un module interdit.
  for (const imp of imports) {
    if (imp.typeOnly || !imp.spec) continue;
    if (imp.dynamic && isForbiddenModule(rel, imp.spec)) {
      errors.push(`${rel}:${imp.line} : import dynamique interdit (${imp.spec})`);
    }
  }

  // 2. Déclarations d'import statiques : distinction fine `import type` vs import mixte `{ type A, B }`.
  for (const stmt of sourceFile.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteralLike(stmt.moduleSpecifier)) continue;
    const spec = stmt.moduleSpecifier.text;
    const clause = stmt.importClause;
    const line = sourceFile.getLineAndCharacterOfPosition(stmt.getStart(sourceFile)).line + 1;
    if (!clause) {
      if (isForbiddenModule(rel, spec)) errors.push(`${rel}:${line} : import d’effet de bord interdit (${spec})`);
      continue;
    }
    if (clause.isTypeOnly) continue;

    const runtimeSymbols = [];
    if (clause.name) runtimeSymbols.push(clause.name.text);
    const bindings = clause.namedBindings;
    let hasRuntimeBinding = Boolean(clause.name);
    if (bindings) {
      if (ts.isNamespaceImport(bindings)) {
        hasRuntimeBinding = true;
        runtimeSymbols.push(bindings.name.text);
      } else if (ts.isNamedImports(bindings)) {
        for (const el of bindings.elements) {
          if (el.isTypeOnly) continue;
          hasRuntimeBinding = true;
          runtimeSymbols.push((el.propertyName ?? el.name).text);
        }
      }
    }

    if (hasRuntimeBinding && isForbiddenModule(rel, spec)) {
      errors.push(`${rel}:${line} : module technique interdit en Présentation pure (${spec})`);
    }
    for (const sym of runtimeSymbols) {
      if (SYMBOLES_INTERDITS.has(sym)) {
        errors.push(`${rel}:${line} : symbole technique interdit en Présentation pure (${sym})`);
      }
    }
  }

  // 3. Zéro héritage `extends Bpm*Controller` dans `mon-projet-de-vie/bpm/`.
  if (rel.startsWith('mon-projet-de-vie/bpm/')) {
    for (const stmt of sourceFile.statements) {
      if (!hasComponentDecorator(stmt, sourceFile) || !stmt.heritageClauses) continue;
      for (const h of stmt.heritageClauses) {
        if (h.token !== ts.SyntaxKind.ExtendsKeyword) continue;
        for (const t of h.types) {
          const base = t.expression.getText(sourceFile);
          if (/Controller$/.test(base)) {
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
    if (!imp.typeOnly && imp.spec === '@angular/common/http') {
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
    && !rel.startsWith('mon-projet-de-vie/bpm/contrat-interface/')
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

test('Frontière #1 · Calendrier : calendar.component.ts respecte la Présentation pure', needsTypeScript, async () => {
  const rel = 'calendar/calendar.component.ts';
  const res = inspectPresentationPure(rel, await read(rel));
  assert.equal(res.isComponentFile, true);
  assert.deepEqual(res.errors, []);
});

test('Frontière #1 · Zone Tampon : aucun transport HTTP direct hors platform/connexion et core/api.service', needsTypeScript, async () => {
  const tamponFiles = allTsFiles.filter((rel) => (
    rel.startsWith('platform/tampon/')
    || rel.endsWith('.relais.ts')
    || (rel.startsWith('mon-projet-de-vie/') && rel.endsWith('.controller.ts'))
  ));
  assert.ok(tamponFiles.length >= 30, `au moins 30 fichiers de Zone Tampon contrôlés (trouvés : ${tamponFiles.length})`);
  const violations = [];
  for (const rel of tamponFiles) {
    violations.push(...inspectZoneTampon(rel, await read(rel)));
  }
  assert.deepEqual(violations, []);
});

test('Frontière #1 · contre-exemples : le garde-fou AST détecte chaque contournement', needsTypeScript, () => {
  const badComponents = [
    ['mon-projet-de-vie/bpm/pages/ex.ts', `import { Component } from '@angular/core';\nimport { BpmApi } from '../../../platform/connexion';\n@Component({ template: '' }) export class X { api = BpmApi; }`],
    ['mon-projet-de-vie/bpm/pages/ex.ts', `import { Component } from '@angular/core';\nimport { type Foo, newRequestKey } from '../../../platform/connexion';\n@Component({ template: '' }) export class X { k = newRequestKey(); }`],
    ['mon-projet-de-vie/bpm/pages/ex.ts', `import { Component } from '@angular/core';\nimport { HttpClient } from '@angular/common/http';\n@Component({ template: '' }) export class X {}`],
    ['mon-projet-de-vie/bpm/pages/ex.ts', `import { Component } from '@angular/core';\nimport { ProjectFunding } from '../ui/project-funding';\n@Component({ template: '' }) export class X {}`],
    ['mon-projet-de-vie/bpm/pages/ex.ts', `import { Component } from '@angular/core';\nimport { BpmCapsController } from './caps.controller';\n@Component({ template: '' }) export class X extends BpmCapsController {}`],
    ['mon-projet-de-vie/pages/quotidien/ex.ts', `import { Component } from '@angular/core';\n@Component({ template: '' }) export class X { load() { return fetch('/api/bpm/life-management'); } }`],
  ];
  for (const [rel, src] of badComponents) {
    const res = inspectPresentationPure(rel, src);
    assert.ok(res.errors.length > 0, `violation attendue pour ${src}`);
  }

  // Un composant propre (import type seul + injection d'un relais/contrôleur) doit passer à 0 violation.
  const clean = inspectPresentationPure('mon-projet-de-vie/bpm/pages/propre.ts', `
    import { Component, inject } from '@angular/core';
    import type { BpmApi, PeriodSummary } from '../../../platform/connexion';
    import { BpmCapsController } from './caps.controller';
    @Component({ template: '' })
    export class Propre {
      readonly ctrl = inject(BpmCapsController);
    }
  `);
  assert.deepEqual(clean.errors, []);

  // Zone Tampon : un appel fetch ou HttpClient direct doit être rejeté.
  assert.ok(inspectZoneTampon('mon-projet-de-vie/bpm/ui/ex.relais.ts', `import { HttpClient } from '@angular/common/http';\nexport class R {}`).length > 0);
  assert.ok(inspectZoneTampon('platform/tampon/ex.ts', `export const load = () => fetch('/api/health');`).length > 0);
  assert.deepEqual(inspectZoneTampon('mon-projet-de-vie/bpm/ui/ex.relais.ts', `import { BpmApi } from '../../../platform/connexion';\nexport class R { a = BpmApi; }`), []);
});
