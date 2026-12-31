// Lot 2B Post-1B — Tests dédiés du durcissement :
//   - #14 : cohérence transactionnelle (après COMMIT uniquement) & borne LRU <= 128 de `statsCache` (`2m_storage.mjs`) ;
//   - #17 : durcissement réseau de `creerClientChubAmontHttp` (`timeout`, `maxResponseBytes`, rupture flux `resp`, `close()`).
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { _2m_assemble, _2m_createEngine } from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_createScript } from '../../2m_moteur/base-de-donnees/2m_script.mjs';
import {
  CHUB_AMONT_MAX_RESPONSE_BYTES_DEFAUT,
  CHUB_AMONT_TIMEOUT_MS_DEFAUT,
  creerClientChubAmontHttp,
  fermerPontsLive2iam,
  obtenirPontLive2iam,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';

/**
 * Pool PostgreSQL transactionnel simulé en mémoire (zéro dépendance PG locale) fidèle à `2m_database.mjs`
 * et `2m_storage.mjs` : supporte BEGIN / COMMIT / ROLLBACK, `2M_journal`, `2M_journal_stats`
 * (`scope_id =`, `LIKE ... ESCAPE '\'`, `position(... in scope_id) = 0`), injections de pannes et comptage SQL.
 */
function creerFakePoolStorage2m({ schema = '2IAM_LOT2B_MOCK' } = {}) {
  const assembly = _2m_assemble();
  const expectedVersion = _2m_createScript({ assembly, schema, sensors: true }).version;

  const committedRows = [];
  let nextId = 1;
  const counters = {
    statsSql: 0,
    inserts: 0,
    commits: 0,
    rollbacks: 0,
  };
  const faults = {
    failNextInsert: false,
    failNextCommit: false,
    failCommitWithCode: null,
  };

  function unescapeLikePrefix(escaped) {
    return String(escaped).replace(/\\([%_\\])/g, '$1');
  }

  function matchRows(sql, values = []) {
    const scopeEqMatch = /scope_id = \$(\d+)::text/.exec(sql);
    const likeMatch = /scope_id LIKE \$(\d+)::text \|\| '%' ESCAPE '\\'/.exec(sql);
    const excludeMatch = /position\(\$(\d+)::text in scope_id\) = 0/.exec(sql);

    const exactScope = scopeEqMatch ? String(values[Number(scopeEqMatch[1]) - 1]) : null;
    const prefix = likeMatch ? unescapeLikePrefix(values[Number(likeMatch[1]) - 1]) : null;
    const excludeDelim = excludeMatch ? String(values[Number(excludeMatch[1]) - 1]) : null;

    const byAction = new Map();
    for (const row of committedRows) {
      if (exactScope !== null && row.scope_id !== exactScope) continue;
      if (prefix !== null && !row.scope_id.startsWith(prefix)) continue;
      if (excludeDelim !== null && row.scope_id.includes(excludeDelim)) continue;
      const cur = byAction.get(row.action);
      if (cur) {
        cur.total += 1;
        if (row.at < cur.first_at) cur.first_at = row.at;
        if (row.at > cur.last_at) cur.last_at = row.at;
      } else {
        byAction.set(row.action, { action: row.action, total: 1, first_at: row.at, last_at: row.at });
      }
    }
    return [...byAction.values()].sort((a, b) => (b.total - a.total) || a.action.localeCompare(b.action));
  }

  const pool = {
    async connect() {
      let inTx = false;
      let txBuffer = [];
      return {
        async query(input, params) {
          const text = typeof input === 'string' ? input : input.text;
          const values = typeof input === 'string' ? (params ?? []) : (input.values ?? []);

          if (text.includes('to_regprocedure')) {
            return { rows: [{ yes: true }] };
          }
          if (text.includes('2M_FUNC_version_code')) {
            return { rows: [{ version: expectedVersion }] };
          }
          if (/^BEGIN\b/i.test(text)) {
            inTx = true;
            txBuffer = [];
            return { rows: [] };
          }
          if (/^COMMIT\b/i.test(text)) {
            if (faults.failNextCommit) {
              faults.failNextCommit = false;
              const err = new Error('Simulated COMMIT failure');
              if (faults.failCommitWithCode) {
                err.code = faults.failCommitWithCode;
                faults.failCommitWithCode = null;
              }
              throw err;
            }
            committedRows.push(...txBuffer);
            txBuffer = [];
            inTx = false;
            counters.commits += 1;
            return { rows: [] };
          }
          if (/^ROLLBACK\b/i.test(text)) {
            txBuffer = [];
            inTx = false;
            counters.rollbacks += 1;
            return { rows: [] };
          }
          if (text.includes('INSERT INTO') && text.includes('"2M_journal"')) {
            counters.inserts += 1;
            if (faults.failNextInsert) {
              faults.failNextInsert = false;
              const err = new Error('Simulated SQL INSERT error');
              err.code = '23514';
              throw err;
            }
            const id = nextId++;
            const at = new Date(Date.UTC(2026, 0, 1, 0, 0, id)).toISOString();
            const row = {
              id,
              scope_id: values[0],
              action: values[1],
              request_key: values[2],
              created: values[3],
              updated: values[4],
              at,
            };
            if (inTx) txBuffer.push(row);
            else committedRows.push(row);
            return { rows: [{ id, at }] };
          }
          if (text.includes('FROM') && text.includes('"2M_journal_stats"')) {
            counters.statsSql += 1;
            return { rows: matchRows(text, values) };
          }
          if (text.includes('2M_PROC_purger_journal')) {
            const deleted = committedRows.length;
            committedRows.length = 0;
            return { rows: [{ p_deleted: deleted }] };
          }
          throw new Error(`Requête SQL non simulée : ${text}`);
        },
        release() {},
      };
    },
  };

  const engine = _2m_createEngine({ assembly, pool, schema });
  return { engine, pool, committedRows, counters, faults };
}

/** Démarre un serveur HTTP éphémère sur 127.0.0.1:0 et garantit sa fermeture propre. */
async function demarrerServeurHttpTest(t, handler) {
  const sockets = new Set();
  const server = createServer(handler);
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    for (const s of sockets) s.destroy();
    await new Promise((resolve) => server.close(() => resolve()));
  });
  const { port } = server.address();
  return { server, sockets, url: `http://127.0.0.1:${port}` };
}

// ────────────────────────── #14 : statsCache (2m_storage.mjs) ──────────────────────────

test('#14 · statsCache borné à 128 entrées maximum avec éviction LRU vérifiée (> 128 clés distinctes)', async () => {
  const { engine, counters } = creerFakePoolStorage2m();

  // 1. Insérer 128 clés distinctes : k000 .. k127
  for (let i = 0; i < 128; i += 1) {
    const scopeId = `k${String(i).padStart(3, '0')}`;
    await engine.storage.statsJournal(null, { scopeId });
    assert.ok(engine.storage.statsCacheSize() <= 128, 'statsCache ne dépasse jamais 128 entrées');
  }
  assert.equal(engine.storage.statsCacheSize(), 128);
  assert.equal(counters.statsSql, 128);

  // 2. Relecture de k000 -> HIT cache (0 SQL supplémentaire) + rafraîchissement LRU en fin de Map
  await engine.storage.statsJournal(null, { scopeId: 'k000' });
  assert.equal(counters.statsSql, 128, 'k000 doit être servi depuis statsCache');

  // 3. Insertion de la 129e clé (k128) -> taille reste <= 128 et évince k001 (LRU), PAS k000
  await engine.storage.statsJournal(null, { scopeId: 'k128' });
  assert.equal(engine.storage.statsCacheSize(), 128, 'taille plafonnée à 128 après 129e clé');
  assert.equal(counters.statsSql, 129);

  // k000 a été rafraîchi -> toujours en cache (0 SQL)
  await engine.storage.statsJournal(null, { scopeId: 'k000' });
  assert.equal(counters.statsSql, 129, 'k000 préservé par rafraîchissement LRU');

  // k001 était le moins récemment utilisé -> évincé (+1 SQL)
  await engine.storage.statsJournal(null, { scopeId: 'k001' });
  assert.equal(counters.statsSql, 130, 'k001 doit avoir été évincé du cache');
  assert.equal(engine.storage.statsCacheSize(), 128);

  // 4. Rafale au-delà de 128 clés supplémentaires (200 clés au total) : la borne 128 ne cède jamais
  for (let i = 129; i < 200; i += 1) {
    await engine.storage.statsJournal(null, { scopeId: `k${String(i).padStart(3, '0')}` });
    assert.ok(engine.storage.statsCacheSize() <= 128);
  }
  assert.equal(engine.storage.statsCacheSize(), 128);
});

test('#14 · statsCache mis à jour uniquement après COMMIT (zéro pollution sur ROLLBACK / abandon / erreur SQL / retry) + cohérence scopePrefix/scopeExcludeDelimiter', async () => {
  const { engine, counters, faults } = creerFakePoolStorage2m();

  // Amorçage initial committé : 1 écriture sur 'proj-a' et 1 sur 'retail::proj-b'
  await engine.storage.database.transaction(async (client) => {
    await engine.storage.writeJournal(client, { scopeId: 'proj-a', action: 'act.base' });
    await engine.storage.writeJournal(client, { scopeId: 'retail::proj-b', action: 'act.retail' });
  });

  // Chauffer statsCache sur les 4 vues (scope exact, prefix, excludeDelimiter, global)
  const totalOf = (rows, action) => rows.find((r) => r.action === action)?.total ?? 0;
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.base'), 1);
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.retail'), 1);
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeExcludeDelimiter: '::' }), 'act.base'), 1);
  assert.equal(totalOf(await engine.storage.statsJournal(null, {}), 'act.base'), 1);
  const sqlApresChauffe = counters.statsSql;
  assert.equal(sqlApresChauffe, 4);

  // Cas 1 : Isolation AVANT COMMIT (writeJournal exécuté dans une transaction en cours non committée)
  let debloquerCommit;
  let ecritureFaite;
  const attenteEcriture = new Promise((res) => { ecritureFaite = res; });
  const attenteCommit = new Promise((res) => { debloquerCommit = res; });

  const txEnCours = engine.storage.database.transaction(async (client) => {
    await engine.storage.writeJournal(client, { scopeId: 'proj-a', action: 'act.base' });
    ecritureFaite();
    await attenteCommit;
  });
  await attenteEcriture;
  // Avant COMMIT : statsCache ne doit PAS être encore incrémenté !
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.base'),
    1,
    'statsCache ne doit pas être mis à jour avant COMMIT',
  );
  assert.equal(counters.statsSql, sqlApresChauffe, 'lecture servie depuis le cache sans pollution');
  debloquerCommit();
  await txEnCours;
  // Après COMMIT : statsCache reflète immédiatement +1 (sans requête SQL supplémentaire) !
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.base'),
    2,
    'statsCache mis à jour immédiatement après COMMIT',
  );
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopeExcludeDelimiter: '::' }), 'act.base'),
    2,
    'vue scopeExcludeDelimiter cohérente après COMMIT',
  );
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.base'),
    0,
    'vue scopePrefix non polluée par une écriture sur proj-a',
  );
  assert.equal(counters.statsSql, sqlApresChauffe);

  // Cas 2 : Exception après writeJournal -> ROLLBACK -> zéro pollution de statsCache
  await assert.rejects(
    () => engine.storage.database.transaction(async (client) => {
      await engine.storage.writeJournal(client, { scopeId: 'proj-a', action: 'act.rollback_err' });
      await engine.storage.writeJournal(client, { scopeId: 'retail::proj-b', action: 'act.retail' });
      throw new Error('ECHEC_METIER_APRES_WRITE');
    }),
    /ECHEC_METIER_APRES_WRITE/,
  );
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.rollback_err'), 0);
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.retail'), 1);
  assert.equal(totalOf(await engine.storage.statsJournal(null, {}), 'act.rollback_err'), 0);
  assert.equal(counters.statsSql, sqlApresChauffe);

  // Cas 3 : abandon() dans database.transaction -> ROLLBACK -> zéro pollution de statsCache
  const dryRes = await engine.storage.database.transaction(async (client, abandon) => {
    await engine.storage.writeJournal(client, { scopeId: 'retail::proj-b', action: 'act.abandoned' });
    abandon();
    return { dryRun: true };
  });
  assert.deepEqual(dryRes, { dryRun: true });
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.abandoned'), 0);
  assert.equal(totalOf(await engine.storage.statsJournal(null, {}), 'act.abandoned'), 0);

  // Cas 4 : Erreur SQL directe sur INSERT writeJournal -> zéro pollution
  faults.failNextInsert = true;
  await assert.rejects(
    () => engine.storage.database.transaction((client) => engine.storage.writeJournal(client, {
      scopeId: 'proj-a',
      action: 'act.sql_fail',
    })),
  );
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.sql_fail'), 0);

  // Cas 5 : Échec au moment du COMMIT -> ROLLBACK -> zéro pollution
  faults.failNextCommit = true;
  await assert.rejects(
    () => engine.storage.database.transaction((client) => engine.storage.writeJournal(client, {
      scopeId: 'proj-a',
      action: 'act.commit_fail',
    })),
    /Simulated COMMIT failure/,
  );
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeId: 'proj-a' }), 'act.commit_fail'), 0);
  assert.equal(totalOf(await engine.storage.statsJournal(null, {}), 'act.commit_fail'), 0);

  // Cas 6 : Retry sur conflit de sérialisation (40001) -> statsCache incrémenté UNE seule fois (pas doublé)
  let tentatives = 0;
  await engine.storage.database.transaction(async (client) => {
    tentatives += 1;
    await engine.storage.writeJournal(client, { scopeId: 'retail::proj-b', action: 'act.retry_once' });
    if (tentatives === 1) {
      const err = new Error('could not serialize access');
      err.code = '40001';
      throw err;
    }
  }, { isolation: 'SERIALIZABLE', retries: 2 });
  assert.equal(tentatives, 2);
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.retry_once'),
    1,
    'une transaction rejouée après 40001 ne doit incrémenter statsCache qu’une seule fois',
  );
  assert.equal(
    totalOf(await engine.storage.statsJournal(null, { scopeExcludeDelimiter: '::' }), 'act.retry_once'),
    0,
    'scopeExcludeDelimiter reste étanche aux écritures préfixées ::',
  );

  // Cas 7 : Écriture directe avec un scope préfixé distinct ('retailX::proj-b') ne pollue ni 'retail::' ni excludeDelimiter '::'
  await engine.storage.database.transaction((client) => engine.storage.writeJournal(client, {
    scopeId: 'retailX::proj-b',
    action: 'act.decoy',
  }));
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopePrefix: 'retail::' }), 'act.decoy'), 0);
  assert.equal(totalOf(await engine.storage.statsJournal(null, { scopeExcludeDelimiter: '::' }), 'act.decoy'), 0);
  assert.equal(totalOf(await engine.storage.statsJournal(null, {}), 'act.decoy'), 1);
  assert.equal(counters.statsSql, sqlApresChauffe, 'toutes les lectures ont été servies en O(1) cohérent depuis statsCache');
});

// ────────────────────────── #17 : creerClientChubAmontHttp (pont-moteur-2iam.mjs) ──────────────────────────

test('#17 · creerClientChubAmontHttp : valeurs par défaut cohérentes et rejet propre sur dépassement timeout', async (t) => {
  assert.ok(CHUB_AMONT_TIMEOUT_MS_DEFAUT >= 1000 && CHUB_AMONT_TIMEOUT_MS_DEFAUT <= 60_000);
  assert.ok(CHUB_AMONT_MAX_RESPONSE_BYTES_DEFAUT >= 1024 * 1024);

  // Serveur 1 : ne répond jamais (blocage avant en-têtes)
  const slowHeaders = await demarrerServeurHttpTest(t, (_req, _res) => {
    // Intentionnellement muet pour déclencher le timeout.
  });
  const client1 = creerClientChubAmontHttp({ gatewayUrl: slowHeaders.url, timeout: 80 });
  t.after(() => client1.close());

  const t0 = performance.now();
  await assert.rejects(
    () => client1.demande('CHUB.TEST.LENT'),
    (err) => err.code === 'CHUB_AMONT_TIMEOUT' && err.status === 504,
  );
  assert.ok(performance.now() - t0 < 1500, 'le timeout doit rejeter rapidement sans attendre');

  // Serveur 2 : envoie les en-têtes puis bloque en cours de corps
  const slowBody = await demarrerServeurHttpTest(t, (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{"partiel":true');
    // Ne termine jamais la réponse.
  });
  const client2 = creerClientChubAmontHttp({ gatewayUrl: slowBody.url, timeout: 5000 });
  t.after(() => client2.close());

  // Surcharge par appel (`timeout: 70`)
  await assert.rejects(
    () => client2.demande('CHUB.TEST.CORPS_LENT', { timeout: 70 }),
    (err) => err.code === 'CHUB_AMONT_TIMEOUT' && err.status === 504,
  );
});

test('#17 · creerClientChubAmontHttp : rejet propre sur dépassement maxResponseBytes (flux chunked et Content-Length déclaré)', async (t) => {
  const srv = await demarrerServeurHttpTest(t, (req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (body.demande === 'CHUB.TEST.CHUNKED_GROS') {
        res.writeHead(200, { 'content-type': 'application/json', 'transfer-encoding': 'chunked' });
        for (let i = 0; i < 8; i += 1) {
          res.write('x'.repeat(128));
        }
        res.end();
        return;
      }
      if (body.demande === 'CHUB.TEST.CONTENT_LENGTH_GROS') {
        const big = JSON.stringify({ data: 'a'.repeat(1024) });
        res.writeHead(200, {
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(big)),
        });
        res.end(big);
        return;
      }
      const okPayload = JSON.stringify({ protocole: 'CHUB', donnees: { taille: 'ok' } });
      res.writeHead(200, {
        'content-type': 'application/json',
        'content-length': String(Buffer.byteLength(okPayload)),
      });
      res.end(okPayload);
    });
  });

  const client = creerClientChubAmontHttp({ gatewayUrl: srv.url, maxResponseBytes: 256 });
  t.after(() => client.close());

  // 1. Dépassement en mode chunked sans Content-Length
  await assert.rejects(
    () => client.demande('CHUB.TEST.CHUNKED_GROS'),
    (err) => err.code === 'CHUB_AMONT_RESPONSE_TOO_LARGE' && err.status === 502,
  );

  // 2. Dépassement avec Content-Length déclaré > maxResponseBytes
  await assert.rejects(
    () => client.demande('CHUB.TEST.CONTENT_LENGTH_GROS'),
    (err) => err.code === 'CHUB_AMONT_RESPONSE_TOO_LARGE' && err.status === 502,
  );

  // 3. Réponse dans la borne -> succès nominal
  const okRes = await client.demande('CHUB.TEST.OK');
  assert.equal(okRes.status, 200);
  assert.equal(okRes.ok, true);
  assert.deepEqual(okRes.body, { taille: 'ok' });
});

test('#17 · creerClientChubAmontHttp : rejet propre sur rupture de flux resp (socket détruit en cours de réponse)', async (t) => {
  const srv = await demarrerServeurHttpTest(t, (req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (body.demande === 'CHUB.TEST.RUPTURE_CONTENT_LENGTH') {
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': '4096' });
        res.write('{"debut":1');
        res.flushHeaders();
        setTimeout(() => res.socket?.destroy(), 15);
        return;
      }
      if (body.demande === 'CHUB.TEST.RUPTURE_CHUNKED') {
        res.writeHead(200, { 'content-type': 'application/json', 'transfer-encoding': 'chunked' });
        res.write('{"chunk":1');
        setTimeout(() => res.socket?.destroy(), 15);
        return;
      }
      // Rupture brutale avant même les en-têtes
      req.socket?.destroy();
    });
  });

  const client = creerClientChubAmontHttp({ gatewayUrl: srv.url, timeout: 3000 });
  t.after(() => client.close());

  await assert.rejects(() => client.demande('CHUB.TEST.RUPTURE_CONTENT_LENGTH'));
  await assert.rejects(() => client.demande('CHUB.TEST.RUPTURE_CHUNKED'));
  await assert.rejects(() => client.demande('CHUB.TEST.RUPTURE_AVANT_HEADERS'));
});

test('#17 · creerClientChubAmontHttp : expose close() détruisant l’agent keepAlive proprement sans erreur (HTTP & HTTPS)', async (t) => {
  const srv = await demarrerServeurHttpTest(t, (_req, res) => {
    const payload = JSON.stringify({ protocole: 'CHUB', donnees: { alive: true } });
    res.writeHead(200, {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(payload)),
      connection: 'keep-alive',
    });
    res.end(payload);
  });

  const client = creerClientChubAmontHttp({ gatewayUrl: srv.url });
  assert.equal(typeof client.close, 'function');

  // Effectuer un appel nominal pour ouvrir une connexion keep-alive dans l'agent
  const rep = await client.demande('CHUB.TEST.KEEPALIVE');
  assert.equal(rep.ok, true);
  assert.deepEqual(rep.body, { alive: true });
  assert.ok(srv.sockets.size >= 1, 'une socket keep-alive doit être active avant close()');

  // close() détruit l'agent (y compris un second appel idempotent) -> les sockets keep-alive se ferment immédiatement
  assert.doesNotThrow(() => client.close());
  assert.doesNotThrow(() => client.close());

  await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('socket keep-alive non fermée après client.close()')), 1000);
    const check = () => {
      if (srv.sockets.size === 0) {
        clearTimeout(deadline);
        resolve();
      } else {
        setTimeout(check, 10);
      }
    };
    check();
  });

  // Après close(), une nouvelle demande est rejetée proprement sans recréer de socket
  await assert.rejects(
    () => client.demande('CHUB.TEST.APRES_CLOSE'),
    (err) => err.code === 'CHUB_AMONT_CLIENT_CLOSED' && err.status === 503,
  );

  // Client HTTPS : expose également close() sans erreur
  const httpsClient = creerClientChubAmontHttp({ gatewayUrl: 'https://127.0.0.1:1' });
  assert.equal(typeof httpsClient.close, 'function');
  assert.doesNotThrow(() => httpsClient.close());
});

test('#17 · obtenirPontLive2iam utilise socleConfig.topologie et fermerPontsLive2iam() détruit proprement l’agent HTTP', async (t) => {
  let dernierCheminRecu = null;
  const srv = await demarrerServeurHttpTest(t, (req, res) => {
    dernierCheminRecu = req.url;
    const payload = JSON.stringify({ protocole: 'CHUB', donnees: { routed: req.url } });
    res.writeHead(200, {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(payload)),
      connection: 'keep-alive',
    });
    res.end(payload);
  });

  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    chubs: [
      { id: 'dyn_retail', name: 'Retail Dynamique', port: 3610 },
      { id: 'dyn_off', name: 'Inactif Dynamique', port: 3620, active: false },
    ],
  });
  assert.equal(ok, true, erreurs.join(' ; '));

  const { pool } = creerFakePoolStorage2m({ schema: '2IAM_LOT2B_LIVE' });
  t.after(async () => { await fermerPontsLive2iam(); });

  const pont = obtenirPontLive2iam({
    topologie,
    moteur2iam: {
      pool,
      schema: '2IAM_LOT2B_LIVE',
      gatewayUrl: srv.url,
    },
  });

  // Le transport amont lit dynamiquement socleConfig.topologie sans accès disque :
  // - CHUB actif dans la topologie injectée -> routé sur /api/c/dyn_retail/chub/demande
  const resActif = await pont.engine.services.hostTranslator(
    { cibleAmont: 'CHUB.PING', methode: 'POST', requete: {} },
    { chubId: 'dyn_retail' },
  );
  assert.equal(resActif.statutSortie, 200);
  assert.equal(resActif.chubId, 'dyn_retail');
  assert.equal(dernierCheminRecu, '/api/c/dyn_retail/chub/demande');
  assert.ok(srv.sockets.size >= 1, 'socket keep-alive ouverte par obtenirPontLive2iam');

  // - CHUB inactif dans la topologie injectée -> 503 CHUB_INACTIF
  await assert.rejects(
    () => pont.engine.services.hostTranslator(
      { cibleAmont: 'CHUB.PING', methode: 'POST', requete: {} },
      { chubId: 'dyn_off' },
    ),
    (err) => err.code === 'CHUB_INACTIF' && err.status === 503,
  );

  // fermerPontsLive2iam() détruit proprement l'agent keep-alive associé
  await fermerPontsLive2iam();
  await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('socket keep-alive non fermée après fermerPontsLive2iam()')), 1000);
    const check = () => {
      if (srv.sockets.size === 0) {
        clearTimeout(deadline);
        resolve();
      } else {
        setTimeout(check, 10);
      }
    };
    check();
  });
});
