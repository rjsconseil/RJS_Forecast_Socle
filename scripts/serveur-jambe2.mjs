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
import { memeBase } from '../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemaMoteur2iamDe } from '../base-de-donnees/installation/moteur-2iam.mjs';
import {
  executerDansContexteHttp2iam,
  fermerPontsLive2iam,
} from '../api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { CHUB_HEADER, createChubSessionsResolver, replicaUrls, resolveChubSessionSecrets } from '../shared/exploitation/chubs.mjs';
import { createIdentityDirectory, httpIdentitySource, sqlIdentitySource } from '../shared/exploitation/identity-directory.mjs';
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
 * Demande le compte à l'annuaire des CHUB (`identity-directory.mjs`), sans savoir lequel l'a ouvert ni lire ses tables :
 * uniquement ses faits publics (`id`, `label`, `userType`, `login`, `role`, `sessionsFrom`, `revokedSessions` — JAMAIS le
 * hash mot de passe ni le secret TOTP). Le profil léger est ensuite posé dans `"Program"`, et la session ouverte sur
 * n'importe quel CHUB est acceptée ici sans double connexion. Un CHUB arrêté ne retire rien : ses profils déjà vus restent.
 */
function creerProjecteurSso({ socle, directory, ttlMs = 30000, maxCache = 16384 }) {
  const cacheSync = new Map();
  const inFlight = new Map();

  async function synchroniser(userId, { hint = null, strict = false } = {}) {
    if (!userId || typeof userId !== 'string') return;
    const origine = typeof hint === 'string' && hint.trim() ? hint.trim() : '';
    const cleCache = `${origine}:${userId}`;
    const now = Date.now();
    const dernier = cacheSync.get(cleCache);
    if (dernier && now - dernier < ttlMs) return;

    const existante = inFlight.get(cleCache);
    if (existante) return existante;

    const tache = (async () => {
      // 1. Le compte, donné par le CHUB qui le tient. Absent ou CHUB injoignable : ne bloque jamais la Jambe 2.
      const { found, unavailable, collision } = await directory.find(userId, { hint: origine || null, strict });
      if (collision) {
        return { inconnu: true, collision };
      }
      if (!found) {
        // CHUB injoignable : ce profil garde ce que la Jambe 2 sait déjà, et la question est reposée cinq secondes plus tard.
        if (unavailable.length) cacheSync.set(cleCache, Date.now() - ttlMs + Math.min(5000, ttlMs));
        // Le CHUB qui a signé la session a répondu qu'il ne connaît pas ce compte : la session ne vaut rien ici.
        return strict && !unavailable.length ? { inconnu: true } : undefined;
      }
      const srcUser = found.user;
      const { chub } = found;
      const srcCred = found.credential && {
        ...found.credential,
        // Une même adresse peut avoir un compte sur plusieurs CHUB : ici, elle se distingue par le nom du CHUB.
        login: chub.principal ? found.credential.login : `${chub.id}:${found.credential.login}`,
        // Administrer un CHUB ne donne pas la Jambe 2, sauf si la topologie le dit (`keepRoles`).
        role: chub.keepRoles ? found.credential.role : 'member',
      };
      const revokes = srcCred?.revokedSessions ?? {};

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
      cacheSync.set(cleCache, Date.now());
    })();

    inFlight.set(cleCache, tache);
    try {
      return await tache;
    } finally {
      inFlight.delete(cleCache);
    }
  }

  return {
    synchroniser,
    invalider: (userId, chubId = null) => {
      if (!userId) { cacheSync.clear(); return; }
      if (chubId) {
        cacheSync.delete(`${String(chubId).trim()}:${userId}`);
        return;
      }
      for (const k of [...cacheSync.keys()]) {
        if (k === userId || k.endsWith(`:${userId}`)) cacheSync.delete(k);
      }
    },
  };
}

/** Crée et démarre l'instance HTTP CHUB #2 (réutilisable en CLI comme en tests PG 17). */
export async function demarrerServeurJambe2({
  topologie = null,
  pgUrl = null,
  schema = null,
  schemaJambe1 = null,
  identitySources = null,
  port = null,
  host = null,
  authMode = process.env.SOCLE_AUTH || 'local',
  ssoActif = null,
  silencieux = false,
} = {}) {
  const topo = topologie || chargerTopologie();
  const [{ createSocle }, { SOCLE_MODULES_JAMBE2_AUTONOME }, { filtrerModulesJambe2 }, { createHttpHandler }, { logEvent }, { createSessions }, { schemasExploitationDe }] = await Promise.all([
    import('../m_moteur/api/m_index.mjs'),
    import('../api/src/modules/index.mjs'),
    import('../api/src/modules/exploitation/index.mjs'),
    import('../m_moteur/api/m_services/m_http.mjs'),
    import('../m_moteur/api/m_services/m_journal_log.mjs'),
    import('../m_moteur/api/m_services/m_auth.mjs'),
    import('../base-de-donnees/installation/programme-exploitation.mjs'),
  ]);

  const { program: schemaDefaut } = schemasExploitationDe('public');
  const pgUrlEffectif = pgUrl || process.env[topo.jambe2.pgUrlEnv] || process.env.SOCLE_PG_URL_EXP || process.env.SOCLE_PG_URL;
  const schemaEffectif = schema || process.env.SOCLE_PG_SCHEMA_EXP || topo.jambe2.schemaProgram || schemaDefaut;
  const portEffectif = port ?? Number(process.env.J2_API_PORT ?? topo.jambe2.port ?? 3420);
  const hostEffectif = host || process.env.SOCLE_HOST || (authMode === 'required' ? '0.0.0.0' : topo.jambe2.host || '127.0.0.1');
  const activerSso = ssoActif ?? (topo.sso.actif && (identitySources?.length > 0 || topo.chubs.some((c) => c.active)));

  const socle = await createSocle({
    ...(pgUrlEffectif ? { pgUrl: pgUrlEffectif } : {}),
    schema: schemaEffectif,
    modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  });
  const schema2iamEffectif = schemaMoteur2iamDe(schemaEffectif === 'Program' ? 'public' : schemaEffectif.replace(/^Program_/, ''));
  const pool2iam = pgUrlEffectif ? new pg.Pool({ connectionString: pgUrlEffectif, max: 4, options: '-c search_path=' }) : null;
  // Une connexion au repos coupée par la base ne doit pas arrêter le service.
  pool2iam?.on('error', (err) => console.error('[jambe2] connexion PostgreSQL perdue, reprise à la prochaine demande :', err.message));
  let gatewayUrl2iam = process.env.SOCLE_BI_CHUB_URL
    || (topo.jambe1.actif ? `http://${topo.facade.host || '127.0.0.1'}:${topo.facade.portDevDispatcheur || 3400}` : null);

  socle.config = {
    recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1',
    startedAt: new Date().toISOString(),
    mode: topo.jambe1.actif ? 'jambe2-bi-chub' : 'jambe2-seule',
    jambe: 'jambe2',
    chubId: topo.jambe2.chubId,
    versionPlateforme: topo.versionPlateforme,
    topologie: topo,
    moteur2iam: {
      pool: pool2iam,
      pgUrl: pgUrlEffectif,
      schema: schema2iamEffectif,
      getGatewayUrl: () => gatewayUrl2iam,
    },
  };

  const required = authMode === 'required';
  const sessions = createChubSessionsResolver({
    chubs: topo.chubs,
    shared: required,
    createSessionsFn: createSessions,
  });
  const handler = createHttpHandler(socle, { authMode, moteurs: {}, moteurUnique: 'exploitation', sessions });
  // Un annuaire par CHUB actif, joint par le réseau avec le secret propre à chaque CHUB. `schemaJambe1` : lecture directe
  // d'un schéma de la même base, pour les essais et les lanceurs démarrés à la main sans secret commun.
  const principal = topo.chubs.find((c) => c.principal);
  let sources = identitySources;
  if (!sources) {
    if (schemaJambe1) {
      sources = [sqlIdentitySource({ chub: principal, pool: socle.store.engine.fastPool, schema: schemaJambe1 })];
    } else {
      const httpSources = [];
      for (const c of topo.chubs.filter((ch) => ch.active)) {
        const { sessionSecret } = resolveChubSessionSecrets(c, { shared: required });
        if (sessionSecret) httpSources.push(httpIdentitySource({ chub: c, urls: replicaUrls(c), secret: sessionSecret }));
      }
      sources = httpSources.length
        ? httpSources
        : [sqlIdentitySource({ chub: principal, pool: socle.store.engine.fastPool, schema: topo.jambe1.schema || 'public' })];
    }
  }
  const projecteurSso = activerSso
    ? creerProjecteurSso({
      socle,
      directory: createIdentityDirectory(sources, { rejectCollisions: true }),
      ttlMs: (topo.sso.ttlSyncSecondes || 30) * 1000,
    })
    : null;

  const server = createServer(async (req, res) => {
    res.setHeader('x-rjs-jambe', 'jambe2');
    res.setHeader('x-rjs-chub-id', topo.jambe2.chubId);
    const headerChub = String(req.headers[CHUB_HEADER] ?? '').trim() || null;
    if (headerChub) res.setHeader(CHUB_HEADER, headerChub);
    let sess = null;
    if (projecteurSso) {
      try {
        const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        const token = bearer ?? cookieOf(req.headers.cookie, SESSION_COOKIE);
        sess = token ? sessions.verify(token, Date.now(), req) : null;
        const uid = sess?.userId || (!required ? req.headers['x-user-id'] : null);
        if (uid) {
          const compte = await projecteurSso.synchroniser(String(uid), {
            hint: sess?.chubId ?? headerChub,
            strict: Boolean(sess?.chubId),
          });
          if (compte?.inconnu) {
            sess = null;
            delete req.headers.authorization;
            delete req.headers.cookie;
          }
        }
      } catch {
        // Ne jamais empêcher le traitement CHUB standard si la projection SSO échoue.
      }
    }
    return executerDansContexteHttp2iam({
      cookie: req.headers.cookie,
      authorization: req.headers.authorization,
      userId: !required ? req.headers['x-user-id'] : null,
      hop: req.headers['x-rjs-2iam-hop'],
      chubId: sess?.chubId ?? headerChub,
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
    for (const s of sources) s?.close?.();
    await fermerPontsLive2iam();
    await pool2iam?.end().catch(() => {});
    await socle.close();
  }

  return { server, socle, handler, port: realPort, url: `http://${hostEffectif}:${realPort}`, projecteurSso, close };
}

const estMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (estMain) {
  const siteConfig = loadSiteConfig();
  if (process.env.SOCLE_M_RUNS_MODE === undefined) process.env.SOCLE_M_RUNS_MODE = 'writes';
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
