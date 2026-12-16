// Même analyseur que scripts/contrat-socle.mjs. L’intégration continue installe les dépendances du site.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const web = new URL('../../../web/', import.meta.url);
export const ts = existsSync(new URL('node_modules/typescript/', web)) ? createRequire(new URL('package.json', web))('typescript') : null;
export const needsTypeScript = { skip: !ts && 'dépendances du site absentes (npm install --prefix web)' };

/** Dépendances JS/TS, hors commentaires et chaînes de documentation. Une cible calculée reste visible (spec = null). */
export function sourceDependencies(text, filename = 'source.ts') {
  const sourceFile = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
  const imports = [];
  const add = (node, target, typeOnly = false, dynamic = false) => {
    imports.push({
      spec: target && ts.isStringLiteralLike(target) ? target.text : null,
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
      dynamic, typeOnly,
    });
  };
  function visit(node) {
    if (ts.isImportDeclaration(node)) add(node, node.moduleSpecifier, node.importClause?.isTypeOnly);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier) add(node, node.moduleSpecifier, node.isTypeOnly);
    else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node, node.moduleReference.expression, node.isTypeOnly);
    } else if (ts.isImportTypeNode(node)) add(node, node.argument.literal, true);
    else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node, node.arguments[0], false, true);
      else if (ts.isIdentifier(node.expression) && node.expression.text === 'require') add(node, node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return { imports, sourceFile };
}
