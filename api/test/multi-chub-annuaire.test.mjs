// Suite Multi-CHUB 3/6 — Annuaire signé HMAC (`identity-directory.mjs`), en-têtes d'origine 200/404,
// conservation TLS HTTPS, refus des collisions `userId` (mémoire 16 384) et isolation des droits par origine.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  IDENTITY_PATH,
  createIdentityDirectory,
  createIdentityResponder,
  httpIdentitySource,
} from '../../shared/exploitation/identity-directory.mjs';
import { creerVerificateurDeCompte } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';

test('Annuaire signé HMAC · réponses 200/404 portent x-rjs-chub et rejettent toute usurpation d’origine', async (t) => {
  const secret = randomBytes(32).toString('hex');
  const retail = { id: 'retail', chubId: 'chub-retail', keepRoles: false };
  const account = { user: { id: 'usr_r1', label: 'Alice Retail', userType: 'individuel', fictitious: false }, credential: { login: 'alice@rjs.test', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };

  const respond = createIdentityResponder({
    chub: retail,
    secret,
    source: { find: async (id) => (id === 'usr_r1' ? account : null) },
  });
  const srv = createServer(async (req, res) => { if (!(await respond(req, res))) { res.writeHead(404); res.end(); } });
  const url = await new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${srv.address().port}`)));
  t.after(() => { srv.close(); srv.closeAllConnections(); });

  const source = httpIdentitySource({ chub: retail, urls: [url], secret, requireOriginHeader: true });
  t.after(() => source.close());
  assert.deepEqual(await source.find('usr_r1'), account);
  assert.equal(await source.find('usr_absent'), null);

  // Serveur menteur répondant avec x-rjs-chub = principal pour une requête destinée à retail -> rejeté.
  const spoofSrv = createServer((req, res) => {
    if (String(req.url).startsWith(IDENTITY_PATH)) {
      res.writeHead(200, { 'content-type': 'application/json', 'x-rjs-chub': 'principal' });
      res.end(JSON.stringify(account));
      return;
    }
    res.writeHead(404); res.end();
  });
  const spoofUrl = await new Promise((resolve) => spoofSrv.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${spoofSrv.address().port}`)));
  t.after(() => { spoofSrv.close(); spoofSrv.closeAllConnections(); });

  const spoofClient = httpIdentitySource({ chub: retail, urls: [spoofUrl], secret });
  t.after(() => spoofClient.close());
  await assert.rejects(spoofClient.find('usr_r1'), /IDENTITY_ORIGIN_MISMATCH:principal/);
});

test('Annuaire signé HMAC · HTTPS conserve TLS de bout en bout', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-id-tls-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const keyPath = join(dir, 'key.pem');
  const certPath = join(dir, 'cert.pem');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', keyPath, '-out', certPath, '-days', '1', '-subj', '/CN=127.0.0.1',
  ], { stdio: 'ignore' });

  const secret = randomBytes(32).toString('hex');
  const chub = { id: 'principal', chubId: 'chub-jambe1', keepRoles: true };
  const account = { user: { id: 'usr_tls', label: 'TLS User', userType: 'individuel', fictitious: false }, credential: null };
  const respond = createIdentityResponder({ chub, secret, source: { find: async (id) => (id === 'usr_tls' ? account : null) } });

  const srv = createHttpsServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, async (req, res) => {
    if (!(await respond(req, res))) { res.writeHead(404); res.end(); }
  });
  const url = await new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(`https://127.0.0.1:${srv.address().port}`)));
  t.after(() => { srv.close(); srv.closeAllConnections(); });

  const source = httpIdentitySource({ chub, urls: [url], secret, requireOriginHeader: true, tls: { rejectUnauthorized: false } });
  t.after(() => source.close());
  assert.deepEqual(await source.find('usr_tls'), account);
});

test('Collisions de userId inter-piles · refusées dans la mémoire locale (16 384 comptes par défaut) et distinction origine + utilisateur', async () => {
  const principal = { id: 'principal', chubId: 'chub-jambe1', keepRoles: true };
  const retail = { id: 'retail', chubId: 'chub-retail', keepRoles: false };
  const srcPrincipal = {
    chub: principal,
    async find(id) {
      if (id === 'usr_shared' || id === 'usr_p1') {
        return { user: { id, label: 'Principal' }, credential: { login: 'a@p.fr', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };
      }
      return null;
    },
  };
  const srcRetail = {
    chub: retail,
    async find(id) {
      if (id === 'usr_shared' || id === 'usr_r1') {
        return { user: { id, label: 'Retail' }, credential: { login: 'a@r.fr', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };
      }
      return null;
    },
  };

  const dir = createIdentityDirectory([srcPrincipal, srcRetail], { rejectCollisions: true });
  assert.equal(dir.maxKnown, 16384);
  assert.equal(dir.rejectCollisions, true);

  // Premier accès sur principal -> enregistré comme propriétaire de usr_shared.
  const first = await dir.find('usr_shared', { hint: 'principal', strict: true });
  assert.equal(first.found?.chub.id, 'principal');
  assert.equal(dir.knownOwner('usr_shared'), 'principal');

  // Second accès avec le MÊME userId prétendu par retail -> collision détectée et refusée.
  const collided = await dir.find('usr_shared', { hint: 'retail', strict: true });
  assert.equal(collided.found, null);
  assert.deepEqual(collided.collision, { userId: 'usr_shared', expectedChub: 'principal', observedChub: 'retail' });

  // Vérificateur de compte du Pivot : distingue origine + utilisateur et applique keepRoles.
  const verifier = creerVerificateurDeCompte(dir);
  const resP = await verifier({ userId: 'usr_p1', chubId: 'principal', issuedAt: Date.now(), sessionId: 's1' });
  const resR = await verifier({ userId: 'usr_r1', chubId: 'retail', issuedAt: Date.now(), sessionId: 's2' });
  const resCol = await verifier({ userId: 'usr_shared', chubId: 'retail', issuedAt: Date.now(), sessionId: 's3' });
  assert.deepEqual(resP, { valide: true, administrateur: true });
  assert.deepEqual(resR, { valide: true, administrateur: false });
  assert.equal(resCol.valide, false);
  assert.equal(resCol.collision?.expectedChub, 'principal');
});
