// Réponses de l'API : enveloppe compacte demandée par le site et compression négociée. Un client qui ne demande rien
// reçoit l'enveloppe complète, sans compression.
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import test from 'node:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { codageAccepte, SEUIL_COMPRESSION } from '../../m_moteur/api/m_services/m_compression.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Compression · codage choisi selon ce que le client accepte', () => {
  assert.equal(codageAccepte('gzip, deflate, br'), 'br');
  assert.equal(codageAccepte('gzip, deflate'), 'gzip');
  assert.equal(codageAccepte('GZIP;q=0.5, br;q=0'), 'gzip');
  assert.equal(codageAccepte('br;q=0.0, gzip; q=0'), null);
  assert.equal(codageAccepte('brotli-x'), null);
  assert.equal(codageAccepte(undefined), null);
});

test('CHUB · enveloppe compacte et compression : mêmes données, une seule fois', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });
  const { port } = server.address();
  /** Réponse brute : `fetch` décompresserait sans le dire. */
  const appeler = (payload, headers = {}) => new Promise((resolve, reject) => {
    const req = request({ port, host: '127.0.0.1', path: '/api/chub/demande', method: 'POST', headers: { 'content-type': 'application/json', ...headers } }, (res) => {
      const morceaux = [];
      res.on('data', (m) => morceaux.push(m));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, corps: Buffer.concat(morceaux) }));
    });
    req.on('error', reject);
    req.end(JSON.stringify(payload));
  });
  const compacte = { 'x-chub-enveloppe': 'compacte' };

  const complete = await appeler({ demande: 'CHUB.CATALOGUE.LIRE' });
  assert.equal(complete.headers['content-encoding'], undefined);
  assert.equal(complete.headers.vary, 'accept-encoding');
  assert.equal(Number(complete.headers['content-length']), complete.corps.length);
  const enveloppe = JSON.parse(complete.corps);
  assert.ok(enveloppe.vueUtilisateur, 'sans en-tête, l’enveloppe reste complète');

  const courte = await appeler({ demande: 'CHUB.CATALOGUE.LIRE' }, compacte);
  const { vueUtilisateur, pilotage, ...reste } = enveloppe;
  assert.ok(vueUtilisateur && pilotage);
  assert.deepEqual(JSON.parse(courte.corps), { ...reste, pilotage: { '4d': { ecritureEffective: false } } });
  assert.ok(courte.corps.length < complete.corps.length * 0.7, 'les données ne partent plus deux fois');

  for (const [codage, ouvrir] of /** @type {const} */ ([['br', brotliDecompressSync], ['gzip', gunzipSync]])) {
    const r = await appeler({ demande: 'CHUB.CATALOGUE.LIRE' }, { ...compacte, 'accept-encoding': codage });
    assert.equal(r.headers['content-encoding'], codage);
    assert.equal(Number(r.headers['content-length']), r.corps.length);
    assert.deepEqual(ouvrir(r.corps), courte.corps, `${codage} : contenu identique une fois décompressé`);
  }

  // Une écriture dit toujours si elle a eu lieu ; une petite réponse et une erreur partent telles quelles.
  const ecriture = await appeler({ demande: 'CHUB.INTERFACE.CONFIGURER', entree: { value: 2 }, contexte: { expectedRevision: 0 } }, compacte);
  assert.equal(ecriture.status, 200);
  assert.deepEqual(JSON.parse(ecriture.corps).pilotage, { '4d': { ecritureEffective: true } });
  const erreur = await appeler({ demande: 'CHUB.INCONNUE' }, { ...compacte, 'accept-encoding': 'br' });
  assert.ok(erreur.status >= 400 && erreur.corps.length < SEUIL_COMPRESSION);
  assert.equal(erreur.headers['content-encoding'], undefined);
  assert.ok(JSON.parse(erreur.corps).error.code);
});
