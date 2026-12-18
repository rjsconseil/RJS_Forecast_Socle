import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { needsTypeScript, ts } from './helpers/source-dependencies.mjs';

const lire = path => readFile(new URL('../../' + path, import.meta.url), 'utf8');
const contrat = JSON.parse(await lire('api/test/contrat/routes-api.json')).bpm;
const normaliser = route => route.replace(/:[^/]+/g, ':param');

function routes(source) {
  const fichier = ts.createSourceFile('connecteur.ts', source, ts.ScriptTarget.Latest, true);
  const appels = [];
  function visiter(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const { expression, name } = node.expression;
      const verbe = name.text;
      if (expression.getText(fichier) === 'this.http') {
        // Le transport est réservé aux adaptateurs privés portant le nom du verbe.
        let parent = node.parent;
        while (parent && !ts.isMethodDeclaration(parent)) parent = parent.parent;
        assert.equal(parent?.name.getText(fichier), verbe, 'Transport direct ou verbe incorrect');
        assert.equal(node.arguments[0]?.getText(fichier), 'url');
      }
      if (expression.kind === ts.SyntaxKind.ThisKeyword && /^(get|put|post|delete|patch)$/.test(verbe)) {
        const url = node.arguments[0];
        assert.ok(url && (ts.isStringLiteralLike(url) || ts.isTemplateExpression(url)), 'URL calculée non vérifiable');
        const chemin = ts.isTemplateExpression(url)
          ? url.head.text + url.templateSpans.map(span => ':param' + span.literal.text).join('')
          : url.text;
        appels.push(verbe.toUpperCase() + ' ' + chemin);
      }
    }
    ts.forEachChild(node, visiter);
  }
  visiter(fichier);
  return appels;
}

test('connecteur BPM : chaque appel correspond à un verbe et un chemin publiés', needsTypeScript, async () => {
  const publiees = new Set(contrat.map(normaliser));
  const appels = routes(await lire('web/src/app/platform/connexion/api.service.ts'));
  assert.ok(appels.length > 0);
  assert.deepEqual(appels.filter(route => !publiees.has(route)), []);
});

test('connecteur BPM : paramètres, suffixes et verbes restent distincts', needsTypeScript, () => {
  assert.deepEqual(routes('this.put(`/api/bpm/projects/${id}/status`, body)'), ['PUT /api/bpm/projects/:param/status']);
  assert.throws(() => routes('this.get(url)'), /non vérifiable/);
  assert.throws(() => routes('this.http.post(url, body)'), /Transport direct/);
});
