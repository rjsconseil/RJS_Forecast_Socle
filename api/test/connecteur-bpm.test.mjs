import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { needsTypeScript, ts } from './helpers/source-dependencies.mjs';

const lire = (path) => readFile(new URL('../../' + path, import.meta.url), 'utf8');
const contrat = JSON.parse(await lire('api/test/contrat/routes-api.json'));
const normaliser = (route) => route.replace(/:[^/]+/g, ':param');
const toutesPubliees = new Set(Object.values(contrat).flat().map(normaliser));
const catalogueParDemande = new Map(CHUB_CATALOGUE.map((c) => [c.demande, c]));

const EFFET_PAR_PRIMITIVE = {
  lire: 'lecture',
  lireDonnees: 'lecture',
  apercevoir: 'apercu',
  apercevoirDonnees: 'apercu',
  executer: 'mutation',
  executerDonnees: 'mutation',
};

function demandesChub(source) {
  const fichier = ts.createSourceFile('connecteur.ts', source, ts.ScriptTarget.Latest, true);
  const appels = [];
  function visiter(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const { expression, name } = node.expression;
      const methode = name.text;
      const cible = expression.getText(fichier);
      if (cible === 'this.http') {
        assert.fail('Transport HTTP direct interdit dans le connecteur BPM : passer par ChubClient');
      }
      const estChub = cible === 'this.chub' || expression.kind === ts.SyntaxKind.ThisKeyword;
      if (estChub && Object.hasOwn(EFFET_PAR_PRIMITIVE, methode)) {
        const arg = node.arguments[0];
        // Ignorer la délégation interne dans les helpers privés (`this.chub.lireDonnees(demande, ...)`).
        let parent = node.parent;
        while (parent && !ts.isMethodDeclaration(parent)) parent = parent.parent;
        if (cible === 'this.chub' && parent && /^(lire|apercevoir|executer)$/.test(parent.name.getText(fichier)) && arg?.getText(fichier) === 'demande') {
          return;
        }
        assert.ok(arg && ts.isStringLiteralLike(arg), `Demande CHUB calculée non vérifiable (${methode})`);
        appels.push({ primitive: methode, effetAttendu: EFFET_PAR_PRIMITIVE[methode], demande: arg.text });
      }
    }
    ts.forEachChild(node, visiter);
  }
  visiter(fichier);
  return appels;
}

test('connecteur BPM (MPV & Astra) : chaque appel correspond à une demande CHUB publiée et d’effet conforme', needsTypeScript, async () => {
  for (const chemin of ['web/src/app/platform/connexion/api.service.ts', 'web/src/app/bpm/data/bpm-api.service.ts']) {
    const appels = demandesChub(await lire(chemin));
    assert.ok(appels.length >= 60, `${chemin} doit émettre ses appels par CHUB (${appels.length} trouvés)`);
    for (const appel of appels) {
      const entree = catalogueParDemande.get(appel.demande);
      assert.ok(entree, `${chemin} : demande CHUB inconnue ${appel.demande}`);
      assert.equal(
        entree.effet,
        appel.effetAttendu,
        `${chemin} : primitive ${appel.primitive} incompatible avec l'effet ${entree.effet} de ${appel.demande}`,
      );
      const routeNormalisee = normaliser(`${entree.methode} ${entree.route}`);
      assert.ok(toutesPubliees.has(routeNormalisee), `${chemin} : route cible ${routeNormalisee} absente du contrat`);
    }
  }
});

test('connecteur BPM : vérifie les primitives CHUB et interdit le transport HTTP direct', needsTypeScript, () => {
  assert.deepEqual(
    demandesChub(`this.executer('CHUB.PROJET.STATUT.CHANGER', { id, body })`),
    [{ primitive: 'executer', effetAttendu: 'mutation', demande: 'CHUB.PROJET.STATUT.CHANGER' }],
  );
  assert.throws(() => demandesChub('this.lire(demande)'), /non vérifiable/);
  assert.throws(() => demandesChub('this.http.post(url, body)'), /Transport HTTP direct interdit/);
});
