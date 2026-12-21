// Tests CHUB — paramètre d'administration `chub.interfaceActive` et route publique `GET /api/chub/interface`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

async function startTestServer(t, { authMode = 'local' } = {}) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });
  return { socle, base };
}

test('CHUB · défaut back-office bpm-astra, bascule administrée vers mon-projet-de-vie, validation et reset', async (t) => {
  const { base } = await startTestServer(t, { authMode: 'local' });

  // 1. Par défaut sans réglage : le back-office renvoie toujours l'interface standard `bpm-astra`.
  const defRes = await fetch(`${base}/api/chub/interface`);
  assert.equal(defRes.status, 200);
  const defBody = await defRes.json();
  assert.equal(defBody.active, 'bpm-astra');
  assert.equal(defBody.default, 'bpm-astra');
  assert.equal(defBody.origin, 'défaut du code');
  assert.deepEqual(defBody.interfaces.map((i) => i.id), ['bpm-astra', 'mon-projet-de-vie']);

  // 2. Inclus également dans /api/reglages/bootstrap (zéro aller-retour supplémentaire au boot).
  const boot = await (await fetch(`${base}/api/reglages/bootstrap`)).json();
  assert.equal(boot.chub.active, 'bpm-astra');
  assert.equal(boot.chub.default, 'bpm-astra');

  // 3. Rejet d'une interface inconnue.
  const bad = await fetch(`${base}/api/admin/parameters/chub.interfaceActive`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value: 'interface-inconnue', expectedRevision: 0 }),
  });
  assert.equal(bad.status, 400);

  // 4. Configuration administrée vers `mon-projet-de-vie`.
  const put = await fetch(`${base}/api/admin/parameters/chub.interfaceActive`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value: 'mon-projet-de-vie', expectedRevision: 0 }),
  });
  assert.equal(put.status, 200);
  const putBody = await put.json();
  assert.equal(putBody.parameter.value, 'mon-projet-de-vie');

  const updated = await (await fetch(`${base}/api/chub/interface`)).json();
  assert.equal(updated.active, 'mon-projet-de-vie');
  assert.equal(updated.default, 'bpm-astra');
  assert.equal(updated.origin, 'administration');

  // 5. Réinitialisation → retour immédiat au standard back-office `bpm-astra`.
  const rst = await fetch(`${base}/api/admin/parameters/chub.interfaceActive/reset`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedRevision: putBody.parameter.revision }),
  });
  assert.equal(rst.status, 200);
  const afterReset = await (await fetch(`${base}/api/chub/interface`)).json();
  assert.equal(afterReset.active, 'bpm-astra');
  assert.equal(afterReset.origin, 'défaut du code');
});

test('CHUB · GET /api/chub/interface reste accessible sans connexion (authMode=required) sans déclencher fullMode (SEC-01)', async (t) => {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'test-secret-chub-32-chars-minimum-ok';
  t.after(() => {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });
  const { socle, base } = await startTestServer(t, { authMode: 'required' });
  const res = await fetch(`${base}/api/chub/interface`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.active, 'bpm-astra');
  assert.equal(socle.store.fullMode, false, 'route publique système ne doit pas activer fullMode');
});
