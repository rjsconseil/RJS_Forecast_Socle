// Test bout-en-bout du SDK client CHUB auto-généré (@rjs/forecast-chub-sdk) :
//   1. Génération dans /tmp de index.mjs, index.d.ts et package.json pour les 310 demandes ;
//   2. Validation TypeScript stricte de index.d.ts (zéro erreur de compilation) ;
//   3. Appels réels HTTP contre un serveur Forecast (création/lecture profil + erreur typée ForecastChubError).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { ecrireSdk } from '../../scripts/generer-sdk-chub.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { makeSocle } from './helpers.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

test('SDK CHUB (@rjs/forecast-chub-sdk) : 310 demandes typées en TS strict et appels HTTP réels', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-chub-sdk-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const { total } = ecrireSdk(dir);
  assert.equal(total, CHUB_CATALOGUE.length);

  // 1. Compilation TypeScript stricte d'un consommateur de index.d.ts
  const req = createRequire(join(ROOT, 'web/package.json'));
  const ts = req('typescript');
  const consommateur = join(dir, 'consumer.ts');
  writeFileSync(
    consommateur,
    `import { createForecastSdk, ForecastChubError, CHUB_DEMANDES } from './index';
const sdk = createForecastSdk({ baseUrl: 'http://127.0.0.1:3410' });
const _p = sdk.profils.lister();
const _c = sdk.demande('CHUB.PROFILS.LISTER');
const _u: string = sdk.fluxUrl({ userId: 'usr_1' });
const _err = new ForecastChubError('x', { status: 400 });
void [_p, _c, _u, _err, CHUB_DEMANDES['CHUB.PROFILS.LISTER']];
`,
    'utf8',
  );
  const program = ts.createProgram([consommateur], {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  });
  const diags = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diags.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
    [],
    'index.d.ts du SDK CHUB doit compiler sans erreur en mode strict',
  );

  // 2. Appels HTTP réels contre un socle PostgreSQL jetable
  const { socle } = await makeSocle();
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await handler.ready;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });

  const { createForecastSdk, ForecastChubError, CHUB_DEMANDES } = await import(pathToFileURL(join(dir, 'index.mjs')).href);
  assert.equal(Object.keys(CHUB_DEMANDES).length, CHUB_CATALOGUE.length);

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const sdk = createForecastSdk({ baseUrl });

  const cree = await sdk.profils.creer({
    entree: { label: 'Client SDK', userType: 'individuel', openingStock: 1000 },
    contexte: { requestKey: 'sdk-create-1' },
  });
  assert.equal(cree.status, 201);
  assert.ok(cree.donnees.userId);

  const liste = await sdk.profils.lister();
  assert.equal(liste.status, 200);
  assert.ok(liste.donnees.some((u) => u.id === cree.donnees.userId));
  assert.equal(sdk.fluxUrl({ userId: cree.donnees.userId }), `${baseUrl}/api/chub/flux?user=${encodeURIComponent(cree.donnees.userId)}`);

  await assert.rejects(
    () => sdk.demande('CHUB.INCONNUE.TEST'),
    (err) => err instanceof ForecastChubError && err.code === 'CHUB_UNKNOWN_DEMAND' && err.status === 400,
  );
});
