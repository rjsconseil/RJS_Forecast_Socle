#!/usr/bin/env node
// Lanceur dédié à l'Instance CHUB #2 (Plateforme Forecast d'Exploitation — Jambe 2 : Moteur #2 `"Program"` + `"Operations"`,
// sans Moteur de Financement : Financement dédié à la Jambe 1 en vue de son autonomisation hors-jambe).
// Intègre la projection SSO paresseuse zéro-secret depuis la Jambe 1 (en mode `bi-jambe` et `SOCLE_AUTH=required` ou `local`)
// sans jamais copier ni mot de passe ni secret TOTP, et sans modifier un seul fichier scellé de la Jambe 1.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { loadSiteConfig, SITE_CONFIG } from '../api/src/config.mjs';
import { memeBase } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { schemaMoteur2iamDe } from '../base-de-donnees/installation/moteur-2iam.mjs';
import {
  executerDansContexteHttp2iam,
  fermerPontsLive2iam,
} from '../api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';

const SESSION_COOKIE = 'rjs_session';

function cookieOf(header, name) {
  if (!header) return null;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

/**
 * Crée un projecteur SSO paresseux zéro-secret vers le Moteur #2 (`"Program"`).
 * Lit uniquement les métadonnées publiques du compte (`id`, `label`, `userType`, `login`, `role`, `sessionsFrom`,
 * `revokedSessions` — JAMAIS le hash mot de passe ni le secret TOTP) dans le schéma Jambe 1 (`public`),
 * puis synchronise le profil léger dans `"Program"` afin que les cookies HMAC émis par CHUB #1 soient
 * acceptés immédiatement par CHUB #2 sans double connexion.
 */
function creerProjecteurSso({ socle, schemaJambe1, ttlMs = 30000, maxCache = 16384 }) {
  const cacheSync = new Map();
  const inFlight = new Map();
  const identSQL = (s) => `"${String(s).replace(/"/g, '""')}"`;

  async function synchroniser(userId) {
    if (!userId || typeof userId !== 'string') return;
    const now = Date.now();
    const dernier = cacheSync.get(userId);
    if (dernier && now - dernier < ttlMs) return;

    const existante = inFlight.get(userId);
    if (existante) return existante;

    const tache = (async () => {
      const pool = socle.store.engine.pool;
      if (!pool) return;

    // 1. Lire uniquement les colonnes non secrètes du profil Jambe 1 (JAMAIS `auth` — zéro secret !).
    let srcUser = null;
    let srcCred = null;
    const revokes = {};
    try {
      const uRes = await pool.query(
        `SELECT id, label, "userType", fictitious FROM ${identSQL(schemaJambe1)}."SY_users" WHERE id = $1 LIMIT 1`,
        [userId],
      );
      srcUser = uRes.rows[0] ?? null;
      if (!srcUser) return;
      const cRes = await pool.query(
        `SELECT id, login, role, "sessionsFrom" FROM ${identSQL(schemaJambe1)}."SY_credentials" WHERE user_id = $1 LIMIT 1`,
        [userId],
      );
      srcCred = cRes.rows[0] ?? null;
      if (srcCred) {
        const rRes = await pool.query(
          `SELECT "sessionId", "expiresAt" FROM ${identSQL(schemaJambe1)}."SY_revoked_sessions" WHERE parent_id = $1`,
          [srcCred.id],
        );
        for (const r of rRes.rows) revokes[r.sessionId] = Number(r.expiresAt);
      }
    } catch {
      // Schéma Jambe 1 absent (mode jambe2-seule sur base vierge) : ne bloque jamais CHUB #2.
      return;
    }

    // 2 & 3. Assurer la présence du profil léger + miroir de session zéro-secret dans UNE seule entrée de partition
    //        (lotsApres: [] évite de calculer les 29 lots d'exploitation lors d'une simple projection SSO O(1)).
    await socle.store.within(userId, async () => {
      const existeUser = Boolean(socle.om.get(socle.stateOf({ userId }), 'user', userId));
      if (!existeUser && socle.modules.users?.assurerProfilSso) {
        await socle.modules.users.assurerProfilSso({
          id: srcUser.id,
          label: srcUser.label,
          userType: srcUser.userType,
          fictitious: Boolean(srcUser.fictitious),
        });
      }

      if (srcCred) {
        const sessionsFrom = Number(srcCred.sessionsFrom ?? 0);
        const role = srcCred.role || 'member';
        const cur = socle.om.list(socle.stateOf({ userId }), 'credential', (c) => c.userId === userId)[0] ?? null;
        const aCreer = !cur;
        const aMaj = Boolean(cur && (
          cur.login !== srcCred.login
          || (cur.role ?? 'member') !== role
          || Number(cur.sessionsFrom ?? 0) !== sessionsFrom
          || JSON.stringify(cur.revokedSessions ?? {}) !== JSON.stringify(revokes)
        ));
        if (!aCreer && !aMaj) return;
        await socle.om.command(
          'syncSsoCredential',
          { userId },
          { login: srcCred.login, role },
          (tx) => {
            const existant = socle.om.list(tx.draft, 'credential', (c) => c.userId === userId)[0] ?? null;
            if (!existant) {
              socle.om.create(
                tx,
                'credential',
                {
                  login: srcCred.login,
                  auth: { ssoOnly: true },
                  role,
                  sessionsFrom,
                  ...(Object.keys(revokes).length ? { revokedSessions: revokes } : {}),
                },
                { userId },
              );
            } else {
              socle.om.update(tx, existant, {
                login: srcCred.login,
                role,
                sessionsFrom,
                revokedSessions: revokes,
              });
            }
            return { userId, ssoSynced: true };
          },
        );
      }
    }, { lotsApres: [] });
      if (cacheSync.size >= maxCache) {
        const plusAncien = cacheSync.keys().next().value;
        if (plusAncien !== undefined) cacheSync.delete(plusAncien);
      }
      cacheSync.set(userId, Date.now());
    })();

    inFlight.set(userId, tache);
    try {
      return await tache;
    } finally {
      inFlight.delete(userId);
    }
  }

  return {
    synchroniser,
    invalider: (userId) => (userId ? cacheSync.delete(userId) : cacheSync.clear()),
  };
}

/** Crée et démarre l'instance HTTP CHUB #2 (réutilisable en CLI comme en tests PG 17). */
export async function demarrerServeurJambe2({
  pgUrl = null,
  schema = null,
  schemaJambe1 = null,
  port = null,
  host = null,
  authMode = process.env.SOCLE_AUTH || 'local',
  ssoActif = null,
  silencieux = false,
} = {}) {
  const topo = chargerTopologie();
  const [{ createSocle }, { SOCLE_MODULES_JAMBE2_AUTONOME }, { filtrerModulesJambe2 }, { createHttpHandler }, { logEvent }, { authSecret, createSessions }, { schemasExploitationDe }] = await Promise.all([
    import('../api/src/moteur/m_index.mjs'),
    import('../api/src/modules/index.mjs'),
    import('../api/src/modules/exploitation/index.mjs'),
    import('../api/src/moteur/m_services/m_http.mjs'),
    import('../api/src/moteur/m_services/m_journal_log.mjs'),
    import('../api/src/moteur/m_services/m_auth.mjs'),
    import('../base-de-donnees/installation/programme-exploitation.mjs'),
  ]);

  const { program: schemaDefaut } = schemasExploitationDe('public');
  const pgUrlEffectif = pgUrl || process.env[topo.jambe2.pgUrlEnv] || process.env.SOCLE_PG_URL_EXP || process.env.SOCLE_PG_URL;
  const schemaEffectif = schema || process.env.SOCLE_PG_SCHEMA_EXP || topo.jambe2.schemaProgram || schemaDefaut;
  const portEffectif = port ?? Number(process.env.J2_API_PORT ?? topo.jambe2.port ?? 3420);
  const hostEffectif = host || process.env.SOCLE_HOST || (authMode === 'required' ? '0.0.0.0' : topo.jambe2.host || '127.0.0.1');
  const activerSso = ssoActif ?? (topo.sso.actif && topo.jambe1.actif);

  const socle = await createSocle({
    ...(pgUrlEffectif ? { pgUrl: pgUrlEffectif } : {}),
    schema: schemaEffectif,
    modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  });
  const schema2iamEffectif = schemaMoteur2iamDe(schemaEffectif === 'Program' ? 'public' : schemaEffectif.replace(/^Program_/, ''));
  const pool2iam = pgUrlEffectif ? new pg.Pool({ connectionString: pgUrlEffectif, max: 4, options: '-c search_path=' }) : null;
  let gatewayUrl2iam = process.env.SOCLE_BI_CHUB_URL
    || (topo.jambe1.actif ? `http://${topo.facade.host || '127.0.0.1'}:${topo.facade.portDevDispatcheur || 3400}` : null);

  socle.config = {
    recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1',
    startedAt: new Date().toISOString(),
    mode: topo.jambe1.actif ? 'jambe2-bi-chub' : 'jambe2-seule',
    jambe: 'jambe2',
    chubId: topo.jambe2.chubId,
    versionPlateforme: topo.versionPlateforme,
    moteur2iam: {
      pool: pool2iam,
      pgUrl: pgUrlEffectif,
      schema: schema2iamEffectif,
      getGatewayUrl: () => gatewayUrl2iam,
    },
  };

  const handler = createHttpHandler(socle, { authMode, moteurs: {}, moteurUnique: 'exploitation' });
  const required = authMode === 'required';
  const sessions = createSessions({ secret: authSecret({ shared: required }) });
  const projecteurSso = activerSso
    ? creerProjecteurSso({ socle, schemaJambe1: schemaJambe1 || topo.jambe1.schema || 'public', ttlMs: (topo.sso.ttlSyncSecondes || 30) * 1000 })
    : null;

  const server = createServer(async (req, res) => {
    res.setHeader('x-rjs-jambe', 'jambe2');
    res.setHeader('x-rjs-chub-id', topo.jambe2.chubId);
    if (projecteurSso) {
      try {
        const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        const token = bearer ?? cookieOf(req.headers.cookie, SESSION_COOKIE);
        const sess = token ? sessions.verify(token) : null;
        const uid = sess?.userId || (!required ? req.headers['x-user-id'] : null);
        if (uid) await projecteurSso.synchroniser(String(uid));
      } catch {
        // Ne jamais empêcher le traitement CHUB standard si la projection SSO échoue.
      }
    }
    return executerDansContexteHttp2iam({
      cookie: req.headers.cookie,
      authorization: req.headers.authorization,
      userId: !required ? req.headers['x-user-id'] : null,
      hop: req.headers['x-rjs-2iam-hop'],
    }, () => handler(req, res));
  });

  server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
  server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
  server.requestTimeout = Number(process.env.SOCLE_REQUEST_TIMEOUT_MS) || 60000;

  await new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(portEffectif, hostEffectif, () => res());
  });

  const addr = server.address();
  const realPort = typeof addr === 'object' && addr ? addr.port : portEffectif;
  if (!gatewayUrl2iam) gatewayUrl2iam = `http://${hostEffectif}:${realPort}`;
  if (!silencieux) {
    logEvent('info', 'server.jambe2.started', { instanceId: handler.instanceId, host: hostEffectif, port: realPort, authMode, ssoActif: activerSso, chubId: topo.jambe2.chubId });
    if (process.env.SOCLE_LOG_JSON !== '1') {
      console.log(`RJS Forecast V${topo.versionPlateforme} · CHUB #2 (Jambe 2 · Exploitation) sur http://${hostEffectif}:${realPort} (schémas : "${schemaEffectif}" + "${topo.jambe2.schemaOperations}", Financement : détaché / dédié Jambe 1, SSO : ${activerSso ? 'actif' : 'local'})`);
      console.log(`Modules CHUB #2 : ${socle.registry.describe().map((m) => `${m.id}(N${m.level})`).join(', ')}`);
    }
  }

  let arretEnCours = false;
  async function close() {
    if (arretEnCours) return;
    arretEnCours = true;
    handler.setDraining?.(true);
    await handler.close?.();
    server.closeIdleConnections?.();
    await new Promise((res) => server.close(() => res()));
    await fermerPontsLive2iam();
    await pool2iam?.end().catch(() => {});
    await socle.close();
  }

  return { server, socle, handler, port: realPort, url: `http://${hostEffectif}:${realPort}`, projecteurSso, close };
}

const estMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (estMain) {
  const siteConfig = loadSiteConfig();
  if (process.env.J1_ENABLE_RECETTE_RESET === '1' && (!process.env.SOCLE_PG_URL || memeBase(process.env.SOCLE_PG_URL, siteConfig.SOCLE_PG_URL))) {
    console.error(`\n✖ Réinitialisation de recette refusée sur la base du site (${SITE_CONFIG}).\n`);
    process.exit(1);
  }
  const inst = await demarrerServeurJambe2();
  const stop = async (signal) => {
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    if (process.env.SOCLE_LOG_JSON !== '1') console.log(`[CHUB #2] Arrêt demandé (${signal})…`);
    await inst.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
}
