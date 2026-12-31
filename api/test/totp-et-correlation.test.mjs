// Tests complets Priorité 4A :
// 1. TOTP RFC 6238 (vecteur de test officiel, Base32, fenêtre ±30 s, codes de secours à usage unique)
// 2. Cycle 2FA TOTP bout-en-bout via CHUB (authMode=required, TOTP_REQUIRED, code secours consommé, conservation après changement mdp)
// 3. Corrélation bout-en-bout `x-request-id` HTTP → logs structurés → PostgreSQL `application_name`
// 4. Conformité du tableau de bord Grafana `deploy/grafana-dashboard-chub.json`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import test from 'node:test';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { UniteSql } from '../../m_moteur/api/m_storage/m_sgbd.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { currentCorrelation, pgApplicationName, withCorrelation } from '../../m_moteur/api/m_services/m_correlation.mjs';
import {
  base32Decode,
  base32Encode,
  consumeBackupCode,
  generateBackupCodes,
  generateTotpSecret,
  hashBackupCode,
  otpauthUri,
  totpCode,
  verifyTotpCode,
} from '../../m_moteur/api/m_services/m_totp.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

test('m_totp · vecteur RFC 6238 officiel, Base32, fenêtre ±30 s et codes de secours à usage unique', () => {
  const rfcSecret = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
  assert.equal(rfcSecret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(base32Decode(rfcSecret).toString('ascii'), '12345678901234567890');

  // RFC 6238 Table 1 : SHA1 à T = 59 s → 8 chiffres = 94287082, 6 chiffres = 287082
  assert.equal(totpCode(rfcSecret, 59_000, { digits: 8 }), '94287082');
  assert.equal(totpCode(rfcSecret, 59_000, { digits: 6 }), '287082');

  const secret = generateTotpSecret();
  const now = 1_766_000_000_000;
  const code = totpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, code, now + 30_000), true); // tolérance +1 pas
  assert.equal(verifyTotpCode(secret, code, now - 30_000), true); // tolérance -1 pas
  assert.equal(verifyTotpCode(secret, code, now + 120_000), false);
  assert.equal(verifyTotpCode(secret, '000000', now), code === '000000');

  const uri = otpauthUri({ secret, account: 'alice@example.test' });
  assert.match(uri, /^otpauth:\/\/totp\/RJS%20Forecast%3Aalice%40example\.test\?secret=/);

  const codes = generateBackupCodes(4);
  assert.equal(codes.length, 4);
  const hashes = codes.map(hashBackupCode);
  const first = consumeBackupCode(codes[1], hashes);
  assert.equal(first.ok, true);
  assert.equal(first.remainingHashes.length, 3);
  const replay = consumeBackupCode(codes[1], first.remainingHashes);
  assert.equal(replay.ok, false);
});

test('2FA TOTP bout-en-bout via CHUB (authMode=required) + conservation au changement de mot de passe', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'secret-test-totp-0123456789abcdef0123456789abcdef';
  const handler = createHttpHandler(socle, { authMode: 'required' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });

  const post = async (demande, entree = {}, { cookie = null, requestKey = null, reqId = null } = {}) => {
    const res = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...(reqId ? { 'x-request-id': reqId } : {}),
      },
      body: JSON.stringify({
        demande,
        entree,
        ...(requestKey ? { contexte: { requestKey } } : {}),
      }),
    });
    const setCookie = res.headers.get('set-cookie')?.split(';')[0] ?? null;
    return { status: res.status, headers: res.headers, cookie: setCookie, body: await res.json() };
  };

  const email = 'totp-user@example.test';
  const password = 'MotDePasseSolide!2026';

  // 1. Inscription + session active (2FA désactivée par défaut)
  const reg = await post('CHUB.SESSION.INSCRIRE', {
    email,
    password,
    label: 'Alice 2FA',
    openingStock: 1000,
    anchorDay: 1,
    cycleStartDate: '2026-12-01',
  }, { requestKey: 'totp-register-001', reqId: 'req-totp-setup-01' });
  assert.equal(reg.status, 201);
  assert.equal(reg.headers.get('x-request-id'), 'req-totp-setup-01');
  assert.ok(reg.headers.get('traceparent'));
  const cookie = reg.cookie;
  assert.ok(cookie);

  const st0 = await post('CHUB.SESSION.ETAT.LIRE', {}, { cookie });
  assert.equal(st0.body.donnees.account.totpEnabled, false);

  // 2. Préparation TOTP puis activation avec un code valide
  const setup = await post('CHUB.SESSION.TOTP.PREPARER', {}, { cookie });
  assert.equal(setup.status, 200);
  const { secret, otpauthUri: uri } = setup.body.donnees;
  assert.ok(secret.length >= 26);
  assert.ok(uri.startsWith('otpauth://totp/'));

  const badEnable = await post('CHUB.SESSION.TOTP.ACTIVER', { code: '000001' }, { cookie });
  if (totpCode(secret) !== '000001') assert.equal(badEnable.status, 401);

  const enabled = await post('CHUB.SESSION.TOTP.ACTIVER', { code: totpCode(secret) }, { cookie });
  assert.equal(enabled.status, 200);
  assert.equal(enabled.body.donnees.totpEnabled, true);
  assert.equal(enabled.body.donnees.backupCodes.length, 8);
  const backupCode0 = enabled.body.donnees.backupCodes[0];

  // 3. Connexion sans code TOTP → 401 TOTP_REQUIRED
  const loginNoTotp = await post('CHUB.SESSION.CONNECTER', { email, password });
  assert.equal(loginNoTotp.status, 401);
  assert.equal(loginNoTotp.body.error.code, 'TOTP_REQUIRED');
  assert.equal(loginNoTotp.body.error.details.totpRequired, true);

  // 4. Connexion avec code TOTP valide → 200 + cookie
  const loginTotp = await post('CHUB.SESSION.CONNECTER', { email, password, totpCode: totpCode(secret) });
  assert.equal(loginTotp.status, 200);
  assert.equal(loginTotp.body.donnees.account.totpEnabled, true);

  // 5. Connexion avec un code de secours → 200, puis rejet si réutilisé (usage unique)
  const loginBackup = await post('CHUB.SESSION.CONNECTER', { email, password, totpCode: backupCode0 });
  assert.equal(loginBackup.status, 200);
  // Deux connexions en même temps avec le même code de secours : une seule passe.
  const backupCode1 = enabled.body.donnees.backupCodes[1];
  const simultanees = await Promise.all([1, 2, 3].map(() => post('CHUB.SESSION.CONNECTER', { email, password, totpCode: backupCode1 })));
  assert.deepEqual(simultanees.map((r) => r.status).sort(), [200, 401, 401]);
  const loginBackupReplay = await post('CHUB.SESSION.CONNECTER', { email, password, totpCode: backupCode0 });
  assert.equal(loginBackupReplay.status, 401);
  assert.equal(loginBackupReplay.body.error.code, 'AUTH_INVALID');

  // 6. Changement de mot de passe conserve la 2FA active
  const newPassword = 'NouveauMotDePasse!2026';
  const chg = await post('CHUB.SESSION.IDENTIFIANTS.MODIFIER', {
    email,
    currentPassword: password,
    password: newPassword,
  }, { cookie: loginBackup.cookie });
  assert.equal(chg.status, 200);
  const stAfter = await post('CHUB.SESSION.ETAT.LIRE', {}, { cookie: chg.cookie });
  assert.equal(stAfter.body.donnees.account.totpEnabled, true);

  // 7. Désactivation TOTP puis reconnexion classique sans code
  const disabled = await post('CHUB.SESSION.TOTP.DESACTIVER', {
    password: newPassword,
    code: totpCode(secret),
  }, { cookie: chg.cookie });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.body.donnees.totpEnabled, false);

  const loginPlain = await post('CHUB.SESSION.CONNECTER', { email, password: newPassword });
  assert.equal(loginPlain.status, 200);
  assert.equal(loginPlain.body.donnees.account.totpEnabled, false);
});

test('corrélation x-request-id → PostgreSQL application_name (UniteSql) et tableau de bord Grafana', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  t.after(async () => {
    await socle.close();
    await essai.supprimer();
  });

  // Vérification directe : dans un contexte `withCorrelation`, `UniteSql` positionne `application_name` en PostgreSQL
  const observedAppName = await withCorrelation({ reqId: 'req-pg-corr-42', traceId: '0'.repeat(32) }, async () => {
    assert.equal(currentCorrelation()?.reqId, 'req-pg-corr-42');
    assert.equal(pgApplicationName(), 'rjs:req-pg-corr-42');
    const unite = new UniteSql(socle.store.engine.pool);
    try {
      const client = await unite.ouvrir(false);
      const { rows } = await client.query("SELECT current_setting('application_name') AS app");
      return rows[0].app;
    } finally {
      await unite.fermer();
    }
  });
  assert.equal(observedAppName, 'rjs:req-pg-corr-42');

  // Tableau de bord Grafana valide et branché sur les métriques Prometheus `rjs_chub_*`
  const grafana = JSON.parse(readFileSync(new URL('../../deploy/grafana-dashboard-chub.json', import.meta.url), 'utf8'));
  assert.equal(grafana.uid, 'rjs-forecast-chub-obs');
  assert.ok(grafana.panels.length >= 6);
  const exprs = grafana.panels.flatMap((p) => p.targets.map((tg) => tg.expr)).join('\n');
  assert.match(exprs, /rjs_chub_demandes_total/);
  assert.match(exprs, /rjs_chub_erreurs_total/);
  assert.match(exprs, /rjs_http_request_duration_ms_bucket/);
  assert.match(exprs, /rjs_pg_pool_total/);
});
