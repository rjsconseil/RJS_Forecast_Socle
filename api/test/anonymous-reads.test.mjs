// Sans utilisateur choisi, le site n'envoie pas les lectures CHUB qui en exigent un (web/src/app/chub/chub-contrats.gen.ts).
// Ce test garde le drapeau `exigeUtilisateur` du contrat TypeScript généré strictement aligné sur les refus
// `CONTEXT_REQUIRED` des handlers serveur : toute lecture refusée sans utilisateur porte `exigeUtilisateur: true`,
// et aucune lecture ouverte n'est retenue à tort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeSocle } from './helpers.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

test('lectures sans utilisateur : le contrat CHUB du site correspond aux refus du serveur', async () => {
  const source = await readFile(new URL('../../web/src/app/chub/chub-contrats.gen.ts', import.meta.url), 'utf8');
  const exigeParRoute = new Map();
  for (const m of source.matchAll(/^\s+'CHUB\.[^']+':\s+(\{.*\}),$/gm)) {
    const entry = JSON.parse(m[1]);
    if (entry.methode === 'GET' && !entry.parametresFixes) {
      exigeParRoute.set(entry.route, Boolean(entry.exigeUtilisateur));
    }
  }
  assert.ok(exigeParRoute.size > 50, 'Contrat CHUB généré incomplet');

  const { socle } = await makeSocle();
  for (const mod of SOCLE_MODULES) for (const [method, path, handler] of socle.routesOf(mod)) {
    if (method !== 'GET') continue;
    assert.ok(exigeParRoute.has(path), `Route GET ${path} absente de web/src/app/chub/chub-contrats.gen.ts`);
    const params = Object.fromEntries([...path.matchAll(/:(\w+)/g)].map((m) => [m[1], mod.id === 'calendar' ? 'noyau' : 'x']));
    let code = null;
    try { await handler({ ctx: { userId: null }, params, body: {}, query: new URLSearchParams() }); } catch (error) { code = error.code; }
    assert.equal(exigeParRoute.get(path), code === 'CONTEXT_REQUIRED', `${path} : ${code ?? 'ouverte'}`);
  }
  await socle.close();
});
