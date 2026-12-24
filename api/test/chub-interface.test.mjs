// Tests CHUB — table SQL statique `M_interfaces` (id entier >= 1, actif booléen défaut 0, contrainte unique),
// procédure `M_PROC_activer_interface`, paramètre `chub.interfaceActive` et route `GET /api/chub/interface`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES } from '../src/produit/chub-interfaces.mjs';

/** Les interfaces des applications inscrites, dans l'ordre de leur numéro, avec une seule active au plus. */
const actives = (id = null) => CHUB_INTERFACES.map((i) => ({ id: i.id, actif: i.id === id }));

async function startTestServer(t, { authMode = 'local' } = {}) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });
  return { socle, base, chub };
}

test('CHUB · table SQL M_interfaces : id entier >= 1, actif défaut false, unicité 1 seul actif, M_PROC_activer_interface et bascule SQL directe', async (t) => {
  const { socle, chub } = await startTestServer(t, { authMode: 'local' });
  const pool = socle.store.engine.pool;

  // 1. État initial : les interfaces des fiches d'inscription (1 = bpm-astra, 2 = mon-projet-de-vie…), toutes à actif = false.
  const { rows: initRows } = await pool.query('SELECT id, code, role, actif, parametres FROM "M_interfaces" ORDER BY id');
  assert.deepEqual(initRows.map((r) => ({ id: r.id, code: r.code, role: r.role, actif: r.actif })), [
    { id: 1, code: 'bpm-astra', role: 'standard', actif: false },
    { id: 2, code: 'mon-projet-de-vie', role: 'specifique', actif: false },
    ...CHUB_INTERFACES.slice(2).map(({ id, code }) => ({ id, code, role: 'specifique', actif: false })),
  ]);

  // 2. M_FUNC_interface_active() renvoie la ligne de l'interface standard (id = 1) quand aucune ligne n'est à actif = true.
  const { rows: [fnInit] } = await pool.query('SELECT id, code, actif FROM "M_FUNC_interface_active"()');
  assert.deepEqual(fnInit, { id: 1, code: 'bpm-astra', actif: false });

  // 3. Contrainte CHECK (id >= 1) refuse id = 0.
  await assert.rejects(
    () => pool.query(`INSERT INTO "M_interfaces" (id, code, libelle, role, "basePath") VALUES (0, 'zero', 'Zero', 'specifique', '/z')`),
    /check/i,
  );

  // 4. Contrainte unique partielle refuse deux lignes à actif = true simultanément.
  await pool.query('UPDATE "M_interfaces" SET actif = true WHERE id = 1');
  await assert.rejects(
    () => pool.query('UPDATE "M_interfaces" SET actif = true WHERE id = 2'),
    /M_interfaces_un_seul_actif_uniq|unique/i,
  );

  // 5. Procédure atomique M_PROC_activer_interface(2) bascule proprement de 1 vers 2 et est immédiatement visible via API sans redémarrage.
  await pool.query('CALL "M_PROC_activer_interface"(2)');
  const { rows: [fnAfter] } = await pool.query('SELECT id, code, actif FROM "M_FUNC_interface_active"()');
  assert.deepEqual(fnAfter, { id: 2, code: 'mon-projet-de-vie', actif: true });

  const liveRes = (await chub.demande('CHUB.INTERFACE.RESOUDRE')).donnees;
  assert.equal(liveRes.activeId, 2);
  assert.equal(liveRes.active, 'mon-projet-de-vie');
  assert.equal(liveRes.defaultId, 1);
  assert.equal(liveRes.default, 'bpm-astra');
  assert.equal(liveRes.origin, 'base');

  // 6. Procédure refuse un id inconnu.
  await assert.rejects(() => pool.query('CALL "M_PROC_activer_interface"(999)'), /inconnu/i);

  // 7. Remise à zéro SQL (NULL) → toutes les lignes à actif = false → repli immédiat sur id = 1 (bpm-astra).
  await pool.query('CALL "M_PROC_activer_interface"(NULL)');
  const fallbackRes = (await chub.demande('CHUB.INTERFACE.RESOUDRE')).donnees;
  assert.equal(fallbackRes.activeId, 1);
  assert.equal(fallbackRes.active, 'bpm-astra');
  assert.equal(fallbackRes.origin, 'défaut du code');
});

test('CHUB · défaut back-office id=1, bascule administrée par ID entier (2), verrous et reset synchronisé avec M_interfaces', async (t) => {
  const { socle, chub } = await startTestServer(t, { authMode: 'local' });
  const pool = socle.store.engine.pool;

  // 1. Par défaut sans réglage : le back-office renvoie toujours l'interface standard (id = 1, bpm-astra).
  const defRes = await chub.demande('CHUB.INTERFACE.RESOUDRE');
  assert.equal(defRes.status, 200);
  const defBody = defRes.donnees;
  assert.equal(defBody.activeId, 1);
  assert.equal(defBody.active, 'bpm-astra');
  assert.equal(defBody.defaultId, 1);
  assert.equal(defBody.default, 'bpm-astra');
  assert.equal(defBody.origin, 'défaut du code');
  assert.equal(defBody.verrouillerInterfacesInactives, false);
  assert.equal(defBody.exposerVuesMiddleware, true);
  assert.deepEqual(defBody.interfaces.map((i) => ({ id: i.id, code: i.code })), [
    { id: 1, code: 'bpm-astra' },
    { id: 2, code: 'mon-projet-de-vie' },
    ...CHUB_INTERFACES.slice(2).map(({ id, code }) => ({ id, code })),
  ]);

  // 2. Inclus également dans CHUB.REGLAGES.BOOTSTRAP.LIRE (zéro aller-retour supplémentaire au boot).
  const boot = (await chub.demande('CHUB.REGLAGES.BOOTSTRAP.LIRE')).donnees;
  assert.equal(boot.chub.activeId, 1);
  assert.equal(boot.chub.active, 'bpm-astra');

  // 3. Rejet d'un identifiant inconnu ou non entier.
  for (const invalid of [0, 99, 'interface-inconnue']) {
    const bad = await chub.demande('CHUB.INTERFACE.CONFIGURER', { entree: { value: invalid }, contexte: { expectedRevision: 0 } });
    assert.equal(bad.status, 400);
  }

  // 4. Configuration administrée vers id = 2 (`mon-projet-de-vie`) → synchronise M_interfaces.actif en base.
  const put = await chub.demande('CHUB.INTERFACE.CONFIGURER', { entree: { value: 2 }, contexte: { expectedRevision: 0 } });
  assert.equal(put.status, 200);
  const putBody = put.donnees;
  assert.equal(putBody.parameter.value, 2);

  const { rows: activeDb } = await pool.query('SELECT id, actif FROM "M_interfaces" ORDER BY id');
  assert.deepEqual(activeDb, actives(2));

  const updated = (await chub.demande('CHUB.INTERFACE.RESOUDRE')).donnees;
  assert.equal(updated.activeId, 2);
  assert.equal(updated.active, 'mon-projet-de-vie');
  assert.equal(updated.origin, 'administration');

  // 5. Réglages booléens de débranchement (verrouiller interfaces inactives + masquer vues middleware).
  const lockRes = await chub.demande('CHUB.ADMIN.PARAMETRE.MODIFIER', { entree: { key: 'chub.verrouillerInterfacesInactives', value: true }, contexte: { expectedRevision: 0 } });
  assert.equal(lockRes.status, 200);
  const mwRes = await chub.demande('CHUB.ADMIN.PARAMETRE.MODIFIER', { entree: { key: 'chub.exposerVuesMiddleware', value: false }, contexte: { expectedRevision: 0 } });
  assert.equal(mwRes.status, 200);
  const toggles = (await chub.demande('CHUB.INTERFACE.RESOUDRE')).donnees;
  assert.equal(toggles.verrouillerInterfacesInactives, true);
  assert.equal(toggles.exposerVuesMiddleware, false);

  // 6. Réinitialisation → remet M_interfaces.actif à false et revient immédiatement au standard (id = 1).
  const rst = await chub.demande('CHUB.INTERFACE.REINITIALISER', { contexte: { expectedRevision: putBody.parameter.revision } });
  assert.equal(rst.status, 200);
  const { rows: resetDb } = await pool.query('SELECT id, actif FROM "M_interfaces" ORDER BY id');
  assert.deepEqual(resetDb, actives());
  const afterReset = (await chub.demande('CHUB.INTERFACE.RESOUDRE')).donnees;
  assert.equal(afterReset.activeId, 1);
  assert.equal(afterReset.active, 'bpm-astra');
  assert.equal(afterReset.origin, 'défaut du code');
});

test('CHUB · CHUB.INTERFACE.RESOUDRE reste accessible sans connexion (authMode=required) sans déclencher fullMode (SEC-01)', async (t) => {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'test-secret-chub-32-chars-minimum-ok';
  t.after(() => {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });
  const { socle, chub } = await startTestServer(t, { authMode: 'required' });
  const res = await chub.demande('CHUB.INTERFACE.RESOUDRE');
  assert.equal(res.status, 200);
  const body = res.donnees;
  assert.equal(body.activeId, 1);
  assert.equal(body.active, 'bpm-astra');
  assert.equal(socle.store.fullMode, false, 'route publique système ne doit pas activer fullMode');
});

test('CHUB · U6 : réinitialiser l’interface désactive aussi une activation SQL directe (sans surcharge paramètre), résiste au double clic et à la concurrence', async (t) => {
  const { socle, base } = await startTestServer(t, { authMode: 'local' });
  const pool = socle.store.engine.pool;
  const callChub = (payload) => fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  // 1. Activation SQL directe de l'interface 2, sans aucune surcharge dans REG_parameters (origin = 'base', revision = 0).
  await pool.query('CALL "M_PROC_activer_interface"(2)');
  const before = await (await callChub({ demande: 'CHUB.INTERFACE.RESOUDRE' })).json();
  assert.equal(before.donnees.activeId, 2);
  assert.equal(before.donnees.active, 'mon-projet-de-vie');
  assert.equal(before.donnees.origin, 'base');

  // 2. CHUB.INTERFACE.REINITIALISER (expectedRevision = 0) doit réellement remettre M_interfaces.actif = false en base.
  const rst1 = await callChub({ demande: 'CHUB.INTERFACE.REINITIALISER', contexte: { expectedRevision: 0 } });
  assert.equal(rst1.status, 200);
  assert.equal(rst1.headers.get('x-chub-written'), '1');
  const b1 = await rst1.json();
  assert.equal(b1.donnees.written, true);
  assert.equal(b1.pilotage['4d'].ecritureEffective, true);
  const newRev = b1.donnees.parameter.revision;
  assert.equal(newRev, 1);

  const { rows: afterRows } = await pool.query('SELECT id, actif FROM "M_interfaces" ORDER BY id');
  assert.deepEqual(afterRows, actives());

  const resolved = await (await callChub({ demande: 'CHUB.INTERFACE.RESOUDRE' })).json();
  assert.equal(resolved.donnees.activeId, 1);
  assert.equal(resolved.donnees.active, 'bpm-astra');
  assert.equal(resolved.donnees.origin, 'défaut du code');

  // 3. Concurrence : un reset avec l'ancienne révision (0) est refusé en 409 STALE_VERSION.
  const stale = await callChub({ demande: 'CHUB.INTERFACE.REINITIALISER', contexte: { expectedRevision: 0 } });
  assert.equal(stale.status, 409);

  // 4. Second clic avec la bonne révision alors que tout est déjà au standard → written: false, x-chub-written: 0.
  const rst2 = await callChub({ demande: 'CHUB.INTERFACE.REINITIALISER', contexte: { expectedRevision: newRev } });
  assert.equal(rst2.status, 200);
  assert.equal(rst2.headers.get('x-chub-written'), '0');
  const b2 = await rst2.json();
  assert.equal(b2.donnees.written, false);
  assert.equal(b2.pilotage['4d'].ecritureEffective, false);
});
