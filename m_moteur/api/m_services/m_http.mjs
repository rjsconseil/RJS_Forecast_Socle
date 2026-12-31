// Couche HTTP du socle : expose en JSON les routes déclarées par chaque module, établit l'identité de chaque requête
// (authentification), la fait travailler dans la partition de son user et annonce les changements aux pages ouvertes.
// Aucune règle métier ici : les comptes et leurs règles sont dans le module users, les outils dans socle/auth.mjs.
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { DomainError, ERROR_HTTP, fail } from '../m_errors.mjs';
import { withCorrelation } from './m_correlation.mjs';
import { logEvent } from './m_journal_log.mjs';
import { createMetricsCollector, resolveTrace } from './m_prometheus.mjs';
import { familleDeLaRoute, permet } from '../m_settings/m_rights.mjs';
import { dansLInterface } from './m_text/m_contents.mjs';
import { AUTH_MODES, authSecret, clientAddress, cookieOf, createSessions, createThrottle, SESSION_COOKIE } from './m_auth.mjs';
import { CHUB_ENTETE_ENVELOPPE, createChubBus } from './m_chub_bus.mjs';
import { createChampsObligatoires } from '../m_settings/m_required_fields.mjs';
import { envoyerJson } from './m_compression.mjs';
import { createPartages } from './m_sharing.mjs';

/** Adresses réservées à l'administration quand la connexion est exigée (et écriture navigation globale). */
const ADMIN_PATHS = /^\/api\/(admin|om|_recette)(\/|$)/;
const isAdminPath = (method, path) => ADMIN_PATHS.test(path) || (method !== 'GET' && path === '/api/navigation/settings');
/** Taille maximale d'un corps de requête JSON (octets) : 1 Mo par défaut, `SOCLE_BODY_LIMIT` pour la changer. */
export const BODY_LIMIT = Number(process.env.SOCLE_BODY_LIMIT) || 1024 * 1024;
/** En-têtes de sécurité de toutes les réponses de l'API (JSON, flux, téléchargements). */
export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
};
/** Adresses ouvertes sans connexion quand la connexion est exigée. */
const PUBLIC_PATHS = new Set(['GET /api/users/types', 'GET /api/chub/interface']);

/** Routes spéciales portées par la couche HTTP (auth, observabilité runtime, introspection & SSE CHUB) exposées en bijection par CHUB. */
export const CHUB_ROUTES_HTTP = Object.freeze([
  Object.freeze({ method: 'GET', pattern: '/api/auth/status', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/register', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/login', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/logout', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/logout-all', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/credentials', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/totp/setup', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/totp/enable', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'POST', pattern: '/api/auth/totp/disable', module: 'auth', httpSpecial: 'auth' }),
  Object.freeze({ method: 'GET', pattern: '/api/admin/runtime', module: 'administration', httpSpecial: 'runtime' }),
  Object.freeze({ method: 'GET', pattern: '/api/chub/catalogue', module: 'chub', httpSpecial: 'catalogue' }),
  Object.freeze({ method: 'GET', pattern: '/api/chub/schemas', module: 'chub', httpSpecial: 'schemas' }),
  Object.freeze({ method: 'GET', pattern: '/api/chub/openapi', module: 'chub', httpSpecial: 'openapi' }),
  Object.freeze({ method: 'GET', pattern: '/api/chub/flux', module: 'chub', httpSpecial: 'flux' }),
]);
/** Méthodes sans effet : seules à échapper au contrôle de l'origine et du type de contenu. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Noms d'hôte du poste : seuls acceptés en mode local, sauf liste explicite (`SOCLE_ALLOWED_HOSTS`). */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const listOf = (value) => String(value ?? '').split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
/** Nom d'hôte d'un en-tête `Host` (sans le port). */
export function hostnameOf(host) {
  const h = String(host ?? '').trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(0, h.indexOf(']') + 1);
  return h.split(':')[0];
}

/**
 * Garde contre les requêtes venues d'un autre site (CSRF) et le « DNS rebinding » :
 * - `Host` : en mode local, le poste seul (localhost, 127.0.0.1, ::1) ; sinon la liste `SOCLE_ALLOWED_HOSTS` si elle
 *   est fixée (le domaine du site en ligne) ;
 * - écriture (toute méthode hors GET/HEAD/OPTIONS) : refusée si le navigateur la dit venue d'un autre site
 *   (`Sec-Fetch-Site: cross-site`), ou si son `Origin` n'est ni celui de la requête ni dans `SOCLE_ALLOWED_ORIGINS` ;
 *   son corps, s'il y en a un, doit être déclaré `application/json` (un formulaire ou un `text/plain` d'une autre page
 *   ne passe plus).
 */
/** @param {{ required?: boolean, env?: Record<string, string | undefined> }} [options] */
export function createRequestGuard({ required, env = process.env } = {}) {
  const hosts = listOf(env.SOCLE_ALLOWED_HOSTS);
  const origins = new Set(listOf(env.SOCLE_ALLOWED_ORIGINS));
  return function check(req) {
    const rawHost = String(req.headers.host ?? '').trim();
    if (!rawHost) fail('FORBIDDEN', 'En-tête Host manquant.');
    const host = hostnameOf(rawHost);
    if (!host || /\s/.test(rawHost)) fail('FORBIDDEN', 'Adresse du site invalide.', { host });
    if (hosts.length ? !hosts.includes(host) && !LOOPBACK_HOSTS.has(host) : !LOOPBACK_HOSTS.has(host)) {
      fail('FORBIDDEN', 'Adresse du site non reconnue.', { host });
    }
    if (SAFE_METHODS.has(req.method)) return;
    if (String(req.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site') fail('FORBIDDEN', 'Requête venue d’un autre site : refusée.');
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      let o;
      try { o = new URL(origin); } catch { fail('FORBIDDEN', 'Origine de la requête invalide.'); }
      const same = o.host.toLowerCase() === String(req.headers.host ?? '').toLowerCase();
      if (!same && !origins.has(o.origin.toLowerCase())) fail('FORBIDDEN', 'Requête venue d’un autre site : refusée.', { origin: o.origin });
    } else if (origin === 'null') fail('FORBIDDEN', 'Requête d’origine opaque : refusée.');
    const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    const hasBody = Number(req.headers['content-length'] || 0) > 0 || req.headers['transfer-encoding'] !== undefined;
    if ((type && type !== 'application/json') || (hasBody && !type)) {
      fail('UNSUPPORTED_MEDIA_TYPE', 'Le corps d’une requête doit être du JSON (content-type: application/json).', { contentType: type || null });
    }
  };
}

const DEFAULT_INDEX_HTML = new URL('../../../web/dist/web/index.html', import.meta.url).pathname;

function resolveBuildId(explicit) {
  if (explicit !== undefined) return explicit || null;
  if (process.env.SOCLE_BUILD_ID) return String(process.env.SOCLE_BUILD_ID).trim() || null;
  try {
    if (existsSync(DEFAULT_INDEX_HTML)) {
      return createHash('sha256').update(readFileSync(DEFAULT_INDEX_HTML)).digest('hex').slice(0, 16);
    }
  } catch { /* pas de dist local (dev ou test) */ }
  return null;
}

export function createHttpHandler(socle, {
  moteurs = {},
  moteurUnique = null,
  authMode = process.env.SOCLE_AUTH || 'local',
  maxSse = Number(process.env.SOCLE_MAX_SSE) || 1000,
  maxSsePerUser = Number(process.env.SOCLE_MAX_SSE_PER_USER) || 10,
  bodyLimit = Number(process.env.SOCLE_BODY_LIMIT) || BODY_LIMIT,
  chubRateLimit = undefined,
  chubRateWindowMs = Number(process.env.SOCLE_CHUB_RATE_WINDOW_MS) || 60_000,
  buildId = undefined,
  sessions: customSessions = null, sessionSecret = null, previousSessionSecret = undefined,
} = {}) {
  const activeBuildId = resolveBuildId(buildId);
  if (!AUTH_MODES.includes(authMode)) throw new Error(`SOCLE_AUTH inconnu : ${authMode} (attendu : ${AUTH_MODES.join(', ')})`);
  // Assemblage multi-moteur derrière l'unique goulet CHUB : 'principal' porte l'auth/SSO unique,
  // les moteurs secondaires (ex. 'exploitation' sur schéma "Program") partagent le même bus CHUB et SSE.
  const moteursMap = new Map([['principal', socle]]);
  const entriesMoteurs = moteurs instanceof Map ? [...moteurs.entries()] : Object.entries(moteurs ?? {});
  for (const [moteurId, cibleSocle] of entriesMoteurs) {
    if (!cibleSocle) continue;
    if (moteurId === 'principal' || !/^[a-z][a-z0-9_-]*$/.test(moteurId)) {
      throw new Error(`CHUB multi-moteur : identifiant de moteur secondaire invalide « ${moteurId} ».`);
    }
    if (!cibleSocle.registry || !cibleSocle.store) {
      throw new Error(`CHUB multi-moteur : le moteur « ${moteurId} » doit être une instance créée par createSocle().`);
    }
    moteursMap.set(moteurId, cibleSocle);
  }
  for (const k of Object.keys(socle.moteursSecondaires ?? {})) delete socle.moteursSecondaires[k];
  Object.assign(socle.moteursSecondaires, Object.fromEntries([...moteursMap.entries()].filter(([k]) => k !== 'principal')));
  const multiMoteur = moteursMap.size > 1;
  const required = authMode === 'required';
  const envChubLimit = process.env.SOCLE_CHUB_RATE_LIMIT !== undefined ? Number(process.env.SOCLE_CHUB_RATE_LIMIT) : undefined;
  const maxChubPerWindow = chubRateLimit !== undefined
    ? Number(chubRateLimit)
    : (envChubLimit !== undefined && Number.isFinite(envChubLimit) ? envChubLimit : (required ? 600 : 0));
  const chubRateBuckets = new Map();
  let lastBucketPrune = 0;
  const checkChubRateLimit = (req, ctxFull) => {
    if (!maxChubPerWindow || maxChubPerWindow <= 0) return;
    const now = Date.now();
    const since = now - chubRateWindowMs;
    const key = ctxFull.userId ? `u:${ctxFull.userId}` : `ip:${clientAddress(req)}`;
    const recent = (chubRateBuckets.get(key) ?? []).filter((t) => t > since);
    if (recent.length >= maxChubPerWindow) {
      chubRateBuckets.set(key, recent);
      runtimeStats.chub.rateLimited += 1;
      const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + chubRateWindowMs - now) / 1000));
      fail('RATE_LIMITED', 'Trop de requêtes CHUB sur la fenêtre courante : réessayez dans un instant.', { retryAfterSeconds });
    }
    recent.push(now);
    chubRateBuckets.set(key, recent);
    // Nettoyage amorti O(1) : au plus 1 balayage toutes les 10 s (ou seuil d'urgence 65 536 entrées).
    if (chubRateBuckets.size > 4096 && (now - lastBucketPrune >= 10000 || chubRateBuckets.size > 65536)) {
      lastBucketPrune = now;
      for (const [k, times] of chubRateBuckets) if (!times.some((t) => t > since)) chubRateBuckets.delete(k);
    }
  };
  const engine = socle.store.engine;
  const sessions = customSessions ?? createSessions({ secret: sessionSecret ?? authSecret({ shared: required }), ...(previousSessionSecret !== undefined ? { previousSecret: previousSessionSecret } : {}) });
  const throttle = createThrottle(engine.throttleStore ? { store: engine.throttleStore() } : {});
  const registerThrottle = createThrottle({ max: 20, windowMs: 15 * 60 * 1000, ...(engine.throttleStore ? { store: engine.throttleStore() } : {}) });
  const users = socle.modules.users ?? null;
  const partagesParMoteur = new Map([...moteursMap].map(([id, s]) => [id, createPartages(s.registry, s.store)]));
  const partages = partagesParMoteur.get('principal');
  const checkRequest = createRequestGuard({ required });

  const routes = [];
  const routesVues = new Map();
  for (const [moteurId, cibleSocle] of moteursMap) {
    for (const m of cibleSocle.registry.modules.values()) {
      for (const [method, pattern, handler, meta] of cibleSocle.routesOf(m)) {
        const cleRoute = `${method} ${pattern}`;
        if (routesVues.has(cleRoute)) {
          throw new Error(`CHUB multi-moteur : route en conflit ${cleRoute} (déclarée sur « ${routesVues.get(cleRoute)} » et « ${moteurId} »).`);
        }
        routesVues.set(cleRoute, moteurId);
        const keys = [];
        const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)'))}$`);
        routes.push({
          method,
          pattern,
          re,
          keys,
          handler,
          module: m.id,
          moteur: moteurId,
          socle: cibleSocle,
          lotsAvant: Array.isArray(meta?.lotsAvant) ? meta.lotsAvant : null,
          lotsApres: Array.isArray(meta?.lotsApres) ? meta.lotsApres : null,
          // Route réservée à l'administration, déclarée par son module (`{ adminOnly: true }`), hors des adresses /api/admin.
          adminOnly: meta?.adminOnly === true,
        });
      }
    }
  }
  const chubCatalogue = [];
  const chubChampsList = [];
  const chubExpositions = [];
  const chubFormulaires = [];
  for (const [moteurId, cibleSocle] of moteursMap) {
    for (const fn of cibleSocle.registry.extensions('chubCatalogue')) {
      for (const item of fn()) chubCatalogue.push(item.moteur ? item : { ...item, moteur: moteurId });
    }
    for (const fn of cibleSocle.registry.extensions('chubChamps')) chubChampsList.push(fn());
    for (const fn of cibleSocle.registry.extensions('chubExpositions')) chubExpositions.push(...fn());
    for (const fn of cibleSocle.registry.extensions('chubFormulaires')) chubFormulaires.push(...fn());
  }
  const chubChamps = Object.assign({}, ...chubChampsList);
  const chubBus = createChubBus([...routes, ...CHUB_ROUTES_HTTP], chubCatalogue, {
    expositions: [...new Set(chubExpositions)],
    champs: chubChamps,
    multiMoteur,
    moteurUnique,
  });
  // Champs rendus obligatoires dans Réglages : contrôlés ici, à l'entrée, pour toutes les demandes des formulaires déclarés.
  const champsObligatoires = createChampsObligatoires(chubFormulaires);
  // Tome 10 §19 (P4.1) : dès qu'un catalogue CHUB est installé (Forecast), toutes les routes HTTP directes
  // historiques sont fermées sans dérogation ; seuls les 3 transports CHUB + /api/health + /metrics restent ouverts.
  // Un moteur générique tiers (M1–M5 sans catalogue CHUB) conserve son exposition HTTP directe.
  const fermerRoutesDirectes = chubCatalogue.length > 0;

  // ---------- identité ----------

  /** Le user d'un jeton valide (signature, expiration, pas révoqué par « se déconnecter partout »), sinon `null`. */
  async function identityOf(req) {
    const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const token = bearer ?? cookieOf(req.headers.cookie, SESSION_COOKIE);
    const session = sessions.verify(token, Date.now(), req);
    if (!session || !users) return null;
    const account = await socle.store.within(session.userId, () => (socle.store.parts.has(session.userId) ? users.accountOf(session.userId) : null), { lotsApres: [] });
    if (!account || session.issuedAt < account.sessionsFrom) return null;
    if (session.sessionId && account.revokedSessions.includes(session.sessionId)) return null;
    return { userId: session.userId, role: account.role, email: account.email, sessionId: session.sessionId, expiresAt: session.expiresAt };
  }

  /** Mode local : le jeton s'il y en a un, sinon le profil choisi sur le poste (`x-user-id`). Mode exigé : le jeton seul. */
  async function contextOf(req) {
    const identity = await identityOf(req);
    if (identity) return { userId: identity.userId, identity };
    return { userId: required ? null : req.headers['x-user-id'] || null, identity: null };
  }

  function guard(method, path, ctx, adminOnly = false) {
    if (!required || path.startsWith('/api/auth/') || PUBLIC_PATHS.has(`${method} ${path}`)) return;
    if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
    // Les routes d'une famille de réglages passent : leurs droits (voir / régler) sont vérifiés ensuite.
    if ((adminOnly || isAdminPath(method, path)) && ctx.identity?.role !== 'admin' && !familleDeLaRoute(method, path)) fail('FORBIDDEN', 'Réservé à l’administration.');
    if (method === 'POST' && path === '/api/users') fail('FORBIDDEN', 'La création d’un profil passe par l’inscription.');
  }

  /** Vérifie les droits d'administration / famille de réglages pour une route cible (partagé routes directes et bus CHUB). */
  async function checkAdminRights(method, path, ctxFull, ctx, adminOnly = false) {
    let isAdminUser = ctxFull.identity?.role === 'admin';
    const alreadyRefreshed = Boolean(ctxFull.identity);
    if ((adminOnly || isAdminPath(method, path)) && ctx.userId && !isAdminUser && users) {
      const besoin = familleDeLaRoute(method, path);
      await socle.store.within(ctx.userId, () => {
        const account = users.accountOf(ctx.userId);
        if (!account || account.role === 'admin') { isAdminUser = true; return; }
        if (!besoin) {
          if (required || adminOnly || method !== 'GET') fail('FORBIDDEN', 'Réservé à l’administration.');
          return;
        }
        const droits = socle.modules.administration?.droitsDe(ctx) ?? {};
        if (!permet(droits, besoin.famille, besoin.niveau)) {
          fail('FORBIDDEN', besoin.niveau === 'voir' ? 'Tu n’as pas accès à ces réglages.' : 'Tu peux voir ces réglages, pas les modifier.', { famille: besoin.famille, niveau: besoin.niveau });
        }
      }, { skipRefresh: alreadyRefreshed, lotsApres: [] });
    }
    return { isAdminUser, alreadyRefreshed };
  }

  const secure = (req) => process.env.SOCLE_COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https';
  const sessionCookie = (req, token, maxAge) =>
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`;

  // ---------- routes de connexion (posent ou retirent le cookie de session) ----------

  /** @returns {Promise<{ payload: any, status?: number, cookie?: string, created?: any } | null>} */
  async function authRoute(req, path, body, ctx) {
    const login = (userId) => ({ cookie: sessionCookie(req, sessions.issue(userId), sessions.ttlSeconds) });
    const logout = { cookie: sessionCookie(req, '', 0) };
    const status = (userId) => (!userId ? { mode: authMode, user: null, account: null } : socle.store.within(userId, () => {
      const u = socle.stateOf({ userId }).users[userId];
      const a = users.accountOf(userId);
      return {
        mode: authMode,
        user: u ? { id: u.id, label: u.label } : null,
        account: a ? { email: a.email, role: a.role, totpEnabled: Boolean(a.totpEnabled) } : null,
      };
    }, { lotsApres: [] }));
    switch (`${req.method} ${path}`) {
      case 'GET /api/auth/status':
        return { payload: await status(ctx.identity?.userId ?? (required ? null : ctx.userId)) };
      case 'POST /api/auth/register': {
        const regKeys = [`reg-ip:${clientAddress(req)}`];
        await registerThrottle.check(regKeys);
        try {
          const result = await users.register(body);
          await registerThrottle.failed(regKeys);
          const session = (!result.replayed || result.freshReplay) ? login(result.userId) : {};
          return { status: result.replayed ? 200 : 201, payload: { userId: result.userId, replayed: result.replayed }, ...session, created: result };
        } catch (err) {
          if (err instanceof DomainError) await registerThrottle.failed(regKeys);
          throw err;
        }
      }
      case 'POST /api/auth/login': {
        const keys = [`login:${String(body.email ?? '').trim().toLowerCase()}`, `ip:${clientAddress(req)}`];
        await throttle.check(keys);
        try {
          const { userId } = await users.authenticate(body.email, body.password, body.totpCode);
          // Un succès ne remet à zéro que l'identifiant : l'adresse garde ses échecs (essais sur d'autres comptes).
          await throttle.succeeded(keys.slice(0, 1));
          return { payload: await status(userId), ...login(userId) };
        } catch (err) {
          if (err instanceof DomainError && err.code === 'AUTH_INVALID') await throttle.failed(keys);
          throw err;
        }
      }
      case 'POST /api/auth/logout': {
        // Se déconnecter : le jeton de CET appareil est révoqué (refusé même s'il a été copié), pas seulement le cookie.
        const id = ctx.identity;
        if (id?.sessionId) {
          await socle.store.within(id.userId, () => users.revokeSession({ userId: id.userId }, id.sessionId, id.expiresAt), { lotsApres: [] });
          closeSseFor({ sessionId: id.sessionId });
        }
        return { payload: { mode: authMode, user: null }, ...logout };
      }
      case 'POST /api/auth/logout-all':
        if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
        await socle.store.within(ctx.userId, () => users.revokeSessions(ctx), { lotsApres: [] });
        closeSseFor({ userId: ctx.userId });
        return { payload: { mode: authMode, user: null }, ...logout };
      case 'POST /api/auth/credentials': {
        if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
        const credKeys = [`creds:${ctx.userId}`, `ip:${clientAddress(req)}`];
        await throttle.check(credKeys);
        try {
          const result = await socle.store.within(ctx.userId, () => users.setCredentials(ctx, body), { lotsApres: [] });
          await throttle.succeeded(credKeys.slice(0, 1));
          return { payload: result, ...login(ctx.userId) };
        } catch (err) {
          if (err instanceof DomainError && err.code === 'AUTH_INVALID') await throttle.failed(credKeys);
          throw err;
        }
      }
      case 'POST /api/auth/totp/setup':
        if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
        return { payload: await socle.store.within(ctx.userId, () => users.prepareTotp(ctx), { lotsApres: [] }) };
      case 'POST /api/auth/totp/enable': {
        if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
        const totpKeys = [`totp:${ctx.userId}`, `ip:${clientAddress(req)}`];
        await throttle.check(totpKeys);
        try {
          const payload = await socle.store.within(ctx.userId, () => users.enableTotp(ctx, body), { lotsApres: [] });
          await throttle.succeeded(totpKeys.slice(0, 1));
          return { payload };
        } catch (err) {
          if (err instanceof DomainError && err.code === 'AUTH_INVALID') await throttle.failed(totpKeys);
          throw err;
        }
      }
      case 'POST /api/auth/totp/disable': {
        if (!ctx.userId) fail('AUTH_REQUIRED', 'Connexion requise.');
        const totpKeys = [`totp:${ctx.userId}`, `ip:${clientAddress(req)}`];
        await throttle.check(totpKeys);
        try {
          const payload = await socle.store.within(ctx.userId, () => users.disableTotp(ctx, body), { lotsApres: [] });
          await throttle.succeeded(totpKeys.slice(0, 1));
          return { payload };
        } catch (err) {
          if (err instanceof DomainError && err.code === 'AUTH_INVALID') await throttle.failed(totpKeys);
          throw err;
        }
      }
      default:
        return null;
    }
  }

  // ---------- flux des changements ----------
  // Chaque écriture réussie est annoncée aux pages ouvertes de son user (Server-Sent Events) : révision de sa
  // partition, user de la commande et onglet d'origine (`x-client-id`). Une page sans user (administration, mode
  // local) reçoit toutes les annonces. Sur PostgreSQL, les annonces sont aussi relayées entre instances (LISTEN/NOTIFY).
  const startedAt = Date.now();
  const instanceId = process.env.SOCLE_INSTANCE_ID || `${hostname()}:${process.pid}`;
  let draining = false;
  const runtimeStats = {
    requests: 0,
    errors4xx: 0,
    errors5xx: 0,
    chub: {
      demandes: 0,
      erreurs: 0,
      horsChubRejected: 0,
      rateLimited: 0,
      fermetureRoutesDirectes: fermerRoutesDirectes,
      parActeur: /** @type {Record<string, number>} */ ({}),
      parIssue: { ok: 0, clientError: 0, serverError: 0 },
    },
  };
  const promMetrics = createMetricsCollector();
  const SERVER_ID = randomUUID();
  const cleanClientId = (raw) => {
    const s = String(raw ?? '').trim();
    return s ? s.slice(0, 128) : null;
  };
  const listeners = new Set();
  const buildLiveMetrics = () => {
    const hist = promMetrics.snapshot();
    const storeMetrics = socle.store.metrics();
    const pgStats = typeof engine.poolStats === 'function' ? engine.poolStats() : null;
    const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    return {
      instanceId,
      draining,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      httpReqTotal: runtimeStats.requests,
      http4xxTotal: runtimeStats.errors4xx,
      http5xxTotal: runtimeStats.errors5xx,
      p50Ms: hist.p50Ms,
      p95Ms: hist.p95Ms,
      p99Ms: hist.p99Ms,
      chubDemandes: runtimeStats.chub.demandes,
      chubErreurs: runtimeStats.chub.erreurs,
      chub429: runtimeStats.chub.rateLimited,
      horsChub404: runtimeStats.chub.horsChubRejected,
      sseActive: listeners.size,
      rssMb,
      lruLoaded: storeMetrics.loadedPartitions ?? 0,
      lruMax: storeMetrics.maxPartitions ?? 0,
      lruCommits: storeMetrics.stats?.commits ?? 0,
      lruRetries: storeMetrics.stats?.retries ?? 0,
      lruEvictions: storeMetrics.stats?.evictions ?? 0,
      pgPoolTotal: pgStats?.total ?? 0,
      pgPoolIdle: pgStats?.idle ?? 0,
      pgPoolWaiting: pgStats?.waiting ?? 0,
      pgPoolErrors: pgStats?.errors ?? 0,
      pgListenOk: Boolean(pgStats?.listenConnected ?? true),
    };
  };
  for (const [, cibleSocle] of moteursMap) {
    if (cibleSocle?.runtime) cibleSocle.runtime.liveMetrics = buildLiveMetrics;
  }
  function closeSseFor({ userId = null, sessionId = null } = {}) {
    for (const l of [...listeners]) {
      if ((sessionId && l.sessionId === sessionId) || (userId && l.userId === userId)) l.close(true);
    }
  }
  /**
   * `comptes` : les membres d'une partition partagée (m_sharing.mjs). Un membre reçoit l'annonce sans la révision ni le
   * compte de l'hôte : ces deux valeurs ne décrivent pas sa propre partition.
   * @param {{ comptes?: string[] | null, [champ: string]: any }} annonce
   */
  function dispatch({ comptes = null, ...change }) {
    const ligne = (c) => `event: change\ndata: ${JSON.stringify(c)}\n\n`;
    const line = ligne(change);
    for (const l of [...listeners]) {
      const etranger = l.userId && change.userId && l.userId !== change.userId;
      if (etranger && !comptes?.includes(l.userId)) continue;
      try {
        l.res.write(etranger ? ligne({ ...change, revision: null, userId: l.userId }) : line);
      } catch {
        l.close(false);
      }
    }
  }
  function announce(change, moteurId = 'principal') {
    const payload = {
      ...change,
      clientId: cleanClientId(change.clientId),
      ...(multiMoteur ? { moteur: moteurId } : {}),
    };
    dispatch(payload);
    const cibleEngine = moteursMap.get(moteurId)?.store?.engine ?? engine;
    if (typeof cibleEngine.publishChange === 'function') {
      void cibleEngine.publishChange({ ...payload, serverId: SERVER_ID });
    }
  }
  const unsubscribesChanges = [];
  for (const [moteurId, cibleSocle] of moteursMap) {
    const cibleEngine = cibleSocle.store.engine;
    if (typeof cibleEngine.subscribeChanges === 'function') {
      const unsub = cibleEngine.subscribeChanges((msg) => {
        if (!msg || msg.serverId === SERVER_ID) return;
        const { serverId: _ignored, ...change } = msg;
        dispatch({ ...change, ...(multiMoteur && !change.moteur ? { moteur: moteurId } : {}) });
      });
      unsubscribesChanges.push(unsub);
    }
  }
  async function openChanges(req, res, url, ctx) {
    const userId = required ? ctx.userId : url.searchParams.get('user') || ctx.userId || null;
    if (required && !userId) {
      runtimeStats.errors4xx += 1;
      res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: { code: 'AUTH_REQUIRED', message: 'Connexion requise.' } }));
    }
    const bucketKey = userId ?? '__anon__';
    let closedEarly = false;
    (req.once ?? req.on)?.call(req, 'close', () => { closedEarly = true; });
    // Lecture de la révision AVANT la réservation du slot : évite toute course sur maxSse/maxSsePerUser
    // et toute fuite de listener si le client coupe la connexion pendant l'await (REV-05).
    const revisionDe = (s, id) => s.store.within(id, () => (s.store.parts.has(id) ? s.store.viewOf(id).revision : null), { lotsApres: [] }).catch(() => null);
    let revision = userId ? await revisionDe(socle, userId) : null;
    // Partitions partagées : une écriture d'un autre membre pendant une coupure doit aussi relire l'écran.
    for (const hote of userId ? await partages.partitionsPartagees(userId).catch(() => []) : []) revision = (revision ?? 0) + (await revisionDe(socle, hote) ?? 0);
    /** @type {Record<string, number | null> | null} */
    let revisionsMoteurs = null;
    if (multiMoteur) {
      revisionsMoteurs = { principal: revision };
      for (const [moteurId, cibleSocle] of moteursMap) {
        if (moteurId === 'principal') continue;
        revisionsMoteurs[moteurId] = userId ? await revisionDe(cibleSocle, userId) : null;
      }
    }
    if (closedEarly || req.destroyed || res.destroyed) return;
    if (maxSsePerUser > 0) {
      const sameUser = [...listeners].filter((l) => l.bucketKey === bucketKey);
      while (sameUser.length >= maxSsePerUser) sameUser.shift()?.close(true);
    }
    if (maxSse > 0 && listeners.size >= maxSse) {
      runtimeStats.errors5xx += 1;
      res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ error: { code: 'TOO_MANY_STREAMS', message: 'Trop de flux temps réel ouverts.' } }));
    }
    // Les flux SSE restent ouverts au-delà du requestTimeout HTTP de Node : désactiver les timeouts socket.
    req.setTimeout?.(0);
    res.setTimeout?.(0);
    req.socket?.setTimeout?.(0);
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    const listener = {
      res, userId, bucketKey,
      sessionId: ctx.identity?.sessionId ?? null,
      expiresAt: ctx.identity?.expiresAt ?? null,
      alive: null, close: () => {},
    };
    listener.close = (endSocket) => {
      if (!listeners.delete(listener)) return;
      if (listener.alive) { clearInterval(listener.alive); listener.alive = null; }
      if (endSocket) { try { res.end(); } catch {} }
    };
    listeners.add(listener);
    try {
      res.write(`event: ready\ndata: ${JSON.stringify({
        revision,
        ...(revisionsMoteurs ? { revisionsMoteurs } : {}),
        ...(activeBuildId ? { buildId: activeBuildId } : {}),
      })}\n\n`);
    } catch {
      listener.close(false);
      return;
    }
    listener.alive = setInterval(() => {
      if (listener.expiresAt && Date.now() >= listener.expiresAt) { listener.close(true); return; }
      try { res.write(': ok\n\n'); } catch { listener.close(false); }
    }, 25000);
    listener.alive.unref?.();
    req.on('close', () => listener.close(false));
  }

  async function readBody(req) {
    const declared = Number(req.headers['content-length']);
    if (declared > bodyLimit) tooLarge();
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > bodyLimit) tooLarge();
      chunks.push(c);
    }
    if (!chunks.length) return {};
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw new DomainError('VALIDATION', 'Corps de requête JSON invalide.');
    }
  }

  function tooLarge() {
    fail('PAYLOAD_TOO_LARGE', `Requête trop volumineuse : ${Math.round(bodyLimit / 1024)} Ko au plus.`, { limit: bodyLimit });
  }

  /** Charge utile d'observabilité opérationnelle réservée à l'administration (REV-11). */
  async function readRuntime(ctxFull, ctx) {
    guard('GET', '/api/admin/runtime', ctxFull);
    if (ctxFull.identity) {
      if (ctxFull.identity.role !== 'admin') fail('FORBIDDEN', 'Réservé à l’administration.');
    } else if (ctx.userId && users) {
      await socle.store.within(ctx.userId, () => {
        const account = users.accountOf(ctx.userId);
        if (account && account.role !== 'admin') fail('FORBIDDEN', 'Réservé à l’administration.');
      }, { lotsApres: [] });
    }
    let moteursRuntime = null;
    if (multiMoteur) {
      moteursRuntime = {};
      for (const [moteurId, cibleSocle] of moteursMap) {
        if (moteurId === 'principal') continue;
        const cibleEngine = cibleSocle.store.engine;
        moteursRuntime[moteurId] = {
          engine: cibleEngine.constructor.id,
          schema: cibleSocle.schema ?? cibleEngine.defaultSchema ?? null,
          store: cibleSocle.store.metrics(),
          pg: typeof cibleEngine.poolStats === 'function' ? cibleEngine.poolStats() : null,
          cacheSql: typeof cibleEngine.cacheStats === 'function' ? await cibleEngine.cacheStats() : null,
        };
      }
    }
    return {
      status: draining ? 'draining' : 'ok',
      instanceId,
      draining,
      engine: engine.constructor.id,
      auth: authMode,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      requests: runtimeStats.requests,
      errors4xx: runtimeStats.errors4xx,
      errors5xx: runtimeStats.errors5xx,
      chub: {
        ...runtimeStats.chub,
        parActeur: { ...runtimeStats.chub.parActeur },
        parIssue: { ...runtimeStats.chub.parIssue },
      },
      sse: { active: listeners.size, max: maxSse, maxPerUser: maxSsePerUser },
      store: socle.store.metrics(),
      pg: typeof engine.poolStats === 'function' ? engine.poolStats() : null,
      cacheSql: typeof engine.cacheStats === 'function' ? await engine.cacheStats() : null,
      ...(moteursRuntime ? { moteurs: moteursRuntime } : {}),
    };
  }

  /**
   * Pipeline unique d'exécution d'une route de module (Tome 10 §15 P1.1) — partagé à l'identique entre :
   *   - `POST /api/chub/demande` (transport JSON),
   *   - `POST /api/chub/telecharger` (transport binaire),
   *   - les routes directes historiques (maintenues jusqu'au Lot 4).
   * Garantit la stricte parité : `guard`, `checkAdminRights`, restriction `GET /api/users` en mode exigé,
   * ciblage de partition admin (`SEC-07`), `withinSystem` / `within`, `dansLInterface`, révision & diffusion SSE.
   */
  async function executeModuleRoute({
    req,
    method,
    targetPath,
    routeDef,
    params,
    query,
    body,
    ctxFull,
    ctx,
    requestedTargetUserId = null,
    explicitTargetUserId = false,
    effet = null,
    publique = false,
    demande = null,
  }) {
    guard(method, targetPath, ctxFull, routeDef.adminOnly);
    const { isAdminUser, alreadyRefreshed } = await checkAdminRights(method, targetPath, ctxFull, ctx, routeDef.adminOnly);
    const targetSocle = routeDef.socle ?? socle;
    const targetMoteur = routeDef.moteur ?? 'principal';
    const targetPartages = partagesParMoteur.get(targetMoteur) ?? partages;

    // Parité authMode=required : l'annuaire ne retourne que son propre profil, même appelé par CHUB.
    if (required && targetMoteur === 'principal' && method === 'GET' && targetPath === '/api/users') {
      const own = [await socle.store.within(ctx.userId, () => users.userSummary(ctx.userId), { skipRefresh: alreadyRefreshed, lotsApres: [] })].filter(Boolean);
      return { result: own, ecritureEffective: false, status: 200, moteur: targetMoteur };
    }

    // SEC-07 : ciblage de partition admin (`contexte.targetUserId` ou `?userId=`) sur /api/om/* et /api/admin/journal.
    let targetUserId = ctx.userId;
    const isPartitionTargetRoute = method === 'GET' && (targetPath.startsWith('/api/om/') || targetPath === '/api/admin/journal');
    if (explicitTargetUserId && requestedTargetUserId !== null && requestedTargetUserId !== '') {
      if (!isPartitionTargetRoute) {
        fail('FORBIDDEN', 'Le ciblage de partition (targetUserId) n’est autorisé que sur les lectures d’inspection et de journal.');
      }
      if (!isAdminUser && requestedTargetUserId !== ctx.userId) {
        fail('FORBIDDEN', 'Le ciblage d’une autre partition est réservé à l’administration.');
      }
    }
    if (isAdminUser && isPartitionTargetRoute && requestedTargetUserId) {
      const known = (await socle.store.directory()).some((u) => u.id === requestedTargetUserId);
      if (!known) fail('NOT_FOUND', 'Utilisateur inconnu.', { userId: requestedTargetUserId });
      targetUserId = requestedTargetUserId;
    }

    // Partition partagée d'une application : la route s'exécute chez l'hôte, au nom de la personne connectée.
    const partagee = Boolean(ctx.userId) && targetPartages.concerne(routeDef.module);
    if (partagee) targetUserId = await targetPartages.partitionDe(routeDef.module, { method, pattern: routeDef.pattern, body, compteId: ctx.userId });

    // Projection SSO paresseuse vers un moteur secondaire doté du module `users` : l'authentification
    // reste unique sur le Moteur #1, et seul le profil léger (id, label, userType — zéro secret) est
    // projeté une fois dans le moteur cible pour satisfaire les clés étrangères et les middlewares N2.
    if (targetMoteur !== 'principal' && targetUserId && targetSocle.modules.users?.assurerProfilSso) {
      const existeDeja = await targetSocle.store.within(targetUserId, () => Boolean(targetSocle.om.get(targetSocle.stateOf({ userId: targetUserId }), 'user', targetUserId)), { lotsApres: [] });
      if (!existeDeja) {
        const srcUser = await socle.store.within(targetUserId, () => socle.om.get(socle.stateOf({ userId: targetUserId }), 'user', targetUserId), { lotsApres: [] });
        if (srcUser) {
          await targetSocle.modules.users.assurerProfilSso({
            id: srcUser.id,
            label: srcUser.label,
            userType: srcUser.userType,
            fictitious: srcUser.fictitious,
          });
        }
      }
    }

    const routeCtx = {
      userId: targetUserId,
      ...(partagee ? { acteurId: ctx.userId } : {}),
      // Un moteur secondaire servi seul (Jambe 2) reçoit la même identité que monté derrière le CHUB : ses contrôles de rôle en dépendent.
      ...((targetMoteur !== 'principal' || moteurUnique) && ctxFull.identity ? { identity: ctxFull.identity } : {}),
    };
    // SEC-01 : les routes publiques sans user lisent uniquement la partition système.
    const systemOnly = !targetUserId && (publique || PUBLIC_PATHS.has(`${method} ${targetPath}`));
    const runInStore = (fn) => (systemOnly
      ? targetSocle.store.withinSystem(fn)
      : targetSocle.store.within(targetUserId, fn, {
        screens: method === 'GET' && targetPath,
        lotsAvant: method !== 'GET' ? routeDef.lotsAvant : null,
        lotsApres: method !== 'GET' ? routeDef.lotsApres : null,
        skipRefresh: targetMoteur === 'principal' && alreadyRefreshed && targetUserId === ctx.userId,
      }));
    // La révision annoncée est celle des données rendues, même si le profil vient de changer ailleurs.
    const revision = () => (targetUserId ? targetSocle.store.stateOf({ userId: targetUserId }).revision : null);
    const sysRevision = () => targetSocle.store.viewOf(null).revision;
    const { result, before, after, sysBefore, sysAfter } = await runInStore(async () => {
      const before = revision();
      const sysBefore = sysRevision();
      if (champsObligatoires.concerne(demande)) champsObligatoires.exiger(targetSocle.parameters, targetSocle.stateOf(routeCtx), demande, body);
      const result = await dansLInterface(req.headers['x-interface'], () => routeDef.handler({ ctx: routeCtx, params, body, query }));
      return { result, before, after: revision(), sysBefore, sysAfter: sysRevision() };
    });

    const created = Boolean(!ctx.userId && result?.userId && result?.replayed === false);
    const systemChanged = sysBefore !== sysAfter;
    const resolvedEffet = effet ?? (method === 'GET' ? 'lecture' : 'mutation');
    const ecritureEffective = Boolean(
      resolvedEffet !== 'lecture' && resolvedEffet !== 'apercu' && resolvedEffet !== 'telechargement' && resolvedEffet !== 'flux'
      && (before !== after || systemChanged || created),
    );
    if (ecritureEffective) {
      const announcedUser = systemChanged ? null : ((partagee ? targetUserId : ctx.userId) ?? (created ? result.userId : null));
      const comptes = partagee && !systemChanged ? await targetPartages.comptesDe(routeDef.module, targetUserId) : null;
      announce({ revision: after, userId: announcedUser, clientId: req.headers['x-client-id'] || null, module: routeDef.module, ...(comptes ? { comptes } : {}) }, targetMoteur);
    }
    return {
      result,
      ecritureEffective,
      moteur: targetMoteur,
      status: method === 'POST' && result?.replayed === false ? 201 : 200,
    };
  }

  /** Vérifie qu'une demande CHUB est accessible sans authentification en mode exigé. */
  function guardChubAuthGate(rawPayload, ctxFull) {
    if (!required || ctxFull.userId) return;
    const meta = chubBus.meta(rawPayload?.demande);
    if (!meta || (!meta.publique && !PUBLIC_PATHS.has(`${meta.methode} ${meta.route}`))) {
      fail('AUTH_REQUIRED', 'Connexion requise.');
    }
  }

  // ---------- requêtes ----------

  async function handle(req, res) {
    const reqStart = Date.now();
    runtimeStats.requests += 1;
    const reqId = String(req.headers['x-request-id'] ?? '').replace(/[^\w.-]/g, '').slice(0, 64) || randomUUID();
    const trace = resolveTrace(req.headers.traceparent);
    res.setHeader('x-request-id', reqId);
    res.setHeader('traceparent', trace.traceparent);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    return withCorrelation({ reqId, traceId: trace.traceId }, () => handleCorrelated(req, res, { reqStart, reqId, trace }));
  }

  async function handleCorrelated(req, res, { reqStart, reqId, trace }) {
    /** @type {Record<string, any> | null} */
    let chubObs = null;
    const observeChub = (status, durationMs) => {
      if (!chubObs) return;
      const issue = status >= 500 ? 'serverError' : (status >= 400 ? 'clientError' : 'ok');
      runtimeStats.chub.demandes += 1;
      if (status >= 400) runtimeStats.chub.erreurs += 1;
      runtimeStats.chub.parIssue[issue] += 1;
      if (chubObs.acteur) {
        runtimeStats.chub.parActeur[chubObs.acteur] = (runtimeStats.chub.parActeur[chubObs.acteur] ?? 0) + 1;
      }
      promMetrics.observeChub(chubObs.domaine, chubObs.effet, durationMs);
      if (status >= 500 || process.env.SOCLE_LOG_JSON === '1' || process.env.SOCLE_LOG === '1') {
        logEvent(status >= 500 ? 'error' : (status >= 400 ? 'warn' : 'info'), 'chub.demande', {
          instanceId,
          reqId,
          traceId: trace.traceId,
          demande: chubObs.demande ?? null,
          domaine: chubObs.domaine ?? null,
          acteur: chubObs.acteur ?? null,
          effet: chubObs.effet ?? null,
          transport: chubObs.transport ?? 'json',
          status,
          issue,
          durationMs,
          ecritureEffective: Boolean(chubObs.ecritureEffective),
        });
      }
    };
    const send = (status, payload, headers = {}) => {
      const durationMs = Date.now() - reqStart;
      promMetrics.observe(durationMs);
      if (status >= 500) runtimeStats.errors5xx += 1;
      else if (status >= 400) runtimeStats.errors4xx += 1;
      observeChub(status, durationMs);
      if (req.url !== '/api/health' && req.url !== '/metrics' && (status >= 500 || process.env.SOCLE_LOG_JSON === '1' || process.env.SOCLE_LOG === '1')) {
        logEvent(status >= 500 ? 'error' : (status >= 400 ? 'warn' : 'info'), 'http.request', {
          instanceId, reqId, traceId: trace.traceId, method: req.method, path: req.url?.split('?')[0], status, durationMs,
        });
      }
      return envoyerJson(res, status, JSON.stringify(payload), { acceptEncoding: req.headers['accept-encoding'], headers });
    };
    try {
      checkRequest(req);
      let url;
      try {
        url = new URL(req.url, `http://${req.headers.host}`);
      } catch {
        fail('VALIDATION', 'Adresse de requête invalide.');
      }
      // Point de santé (sonde d'un hébergeur ou d'un proxy) : ouvert sans connexion, ne dit rien des données.
      // Pendant un arrêt progressif (rolling restart), renvoie 503 pour que le répartiteur cesse d'envoyer du trafic.
      if (req.method === 'GET' && url.pathname === '/api/health') {
        if (draining) {
          return send(503, { status: 'draining', engine: engine.constructor.id, auth: authMode }, { 'x-socle-draining': '1' });
        }
        if (!multiMoteur) {
          const infosMode = moteurUnique
            ? { mode: `${moteurUnique}-autonome`, schema: socle.schema ?? engine.defaultSchema ?? null }
            : {};
          try {
            await engine.ping?.();
            return send(200, { status: 'ok', engine: engine.constructor.id, auth: authMode, ...infosMode });
          } catch {
            return send(503, { status: 'unavailable', engine: engine.constructor.id, auth: authMode, ...infosMode });
          }
        }
        /** @type {Array<[string, { status: string, schema: string | null }]>} */
        const etats = await Promise.all([...moteursMap].map(async ([moteurId, cibleSocle]) => {
          const cibleEngine = cibleSocle.store.engine;
          try {
            await cibleEngine.ping?.();
            return /** @type {[string, { status: string, schema: string | null }]} */ ([moteurId, { status: 'ok', schema: cibleSocle.schema ?? cibleEngine.defaultSchema ?? null }]);
          } catch {
            return /** @type {[string, { status: string, schema: string | null }]} */ ([moteurId, { status: 'unavailable', schema: cibleSocle.schema ?? cibleEngine.defaultSchema ?? null }]);
          }
        }));
        const moteursHealth = Object.fromEntries(etats);
        const principalOk = moteursHealth.principal?.status === 'ok';
        const tousOk = etats.every(([, v]) => v.status === 'ok');
        const statusLabel = tousOk ? 'ok' : (principalOk ? 'degraded' : 'unavailable');
        return send(tousOk ? 200 : 503, { status: statusLabel, engine: engine.constructor.id, auth: authMode, moteurs: moteursHealth });
      }
      const ctxFull = await contextOf(req);
      const ctx = { userId: ctxFull.userId };
      // Transport CHUB #2 — Flux temps réel SSE (`CHUB.TEMPS_REEL.ABONNER`).
      if (req.method === 'GET' && url.pathname === '/api/chub/flux') {
        runtimeStats.chub.demandes += 1;
        runtimeStats.chub.parActeur.chub = (runtimeStats.chub.parActeur.chub ?? 0) + 1;
        return await openChanges(req, res, url, ctxFull);
      }
      // Exposition Prometheus (`GET /metrics`) : autorisée par jeton Bearer SOCLE_METRICS_TOKEN, ou par session admin.
      if (req.method === 'GET' && url.pathname === '/metrics') {
        const expectedToken = process.env.SOCLE_METRICS_TOKEN;
        const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
        const tokenOk = Boolean(
          expectedToken
          && bearer
          && timingSafeEqual(
            createHash('sha256').update(bearer).digest(),
            createHash('sha256').update(expectedToken).digest(),
          ),
        );
        if (!tokenOk) {
          if (required && (!ctxFull.identity || ctxFull.identity.role !== 'admin')) {
            return send(ctxFull.identity ? 403 : 401, { error: { code: ctxFull.identity ? 'FORBIDDEN' : 'AUTH_REQUIRED', message: 'Accès métriques réservé.' } });
          }
        }
        const moteursProm = multiMoteur
          ? [...moteursMap]
            .filter(([id]) => id !== 'principal')
            .map(([id, cibleSocle]) => ({
              id,
              schema: cibleSocle.schema ?? cibleSocle.store.engine.defaultSchema ?? null,
              store: cibleSocle.store.metrics(),
              pg: typeof cibleSocle.store.engine.poolStats === 'function' ? cibleSocle.store.engine.poolStats() : null,
            }))
          : null;
        const storeMetrics = socle.store.metrics();
        const relectureStats = typeof socle.store.relectureMetrics === 'function' ? socle.store.relectureMetrics() : null;
        const body = promMetrics.format({
          instanceId,
          draining,
          startedAt,
          runtimeStats,
          sseActive: listeners.size,
          store: relectureStats ? { ...storeMetrics, ...relectureStats } : storeMetrics,
          pg: typeof engine.poolStats === 'function' ? engine.poolStats() : null,
          moteurs: moteursProm,
        });
        res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8', 'cache-control': 'no-store' });
        res.end(body);
        return;
      }
      // Transport CHUB #3 — Téléchargements binaires (CSV / ZIP) avec authentification, droits et ciblage SEC-07.
      if (req.method === 'POST' && url.pathname === '/api/chub/telecharger') {
        chubObs = { transport: 'telechargement', effet: 'telechargement', ecritureEffective: false };
        checkChubRateLimit(req, ctxFull);
        const rawPayload = await readBody(req);
        if (typeof rawPayload?.demande === 'string') chubObs.demande = rawPayload.demande.trim();
        guardChubAuthGate(rawPayload, ctxFull);
        const { entry, targetPath, params, query, body, contexte } = chubBus.resoudre(rawPayload);
        chubObs = { demande: entry.demande, domaine: entry.domaine, acteur: entry.acteur, effet: 'telechargement', transport: 'telechargement', ecritureEffective: false };
        if (entry.transport !== 'telechargement') {
          fail('VALIDATION', `La demande ${entry.demande} n'est pas un téléchargement binaire CHUB.`, { demande: entry.demande, transport: entry.transport });
        }
        const { result, moteur } = await executeModuleRoute({
          req,
          method: entry.methode,
          targetPath,
          routeDef: entry.cible,
          params,
          query,
          body,
          ctxFull,
          ctx,
          requestedTargetUserId: contexte.targetUserId ?? query.get('userId') ?? null,
          explicitTargetUserId: contexte.targetUserId !== undefined,
          effet: 'telechargement',
          publique: entry.publique,
          demande: entry.demande,
        });
        if (!result?.__download) {
          fail('INTERNAL', `Réponse binaire attendue pour ${entry.demande}.`);
        }
        observeChub(200, Date.now() - reqStart);
        res.writeHead(200, {
          'content-type': result.__type,
          'content-disposition': `attachment; filename="${result.__download}"`,
          'cache-control': 'no-store',
          'x-chub-demande': entry.demande,
          'x-chub-effect': 'telechargement',
          'x-chub-written': '0',
          ...(multiMoteur ? { 'x-chub-moteur': moteur } : {}),
        });
        return res.end(result.__body);
      }
      // Transport CHUB #1 — Demandes JSON (lectures, aperçus, mutations, session/auth, runtime, catalogue).
      if (req.method === 'POST' && url.pathname === '/api/chub/demande') {
        chubObs = { transport: 'json', ecritureEffective: false };
        checkChubRateLimit(req, ctxFull);
        const compacte = req.headers[CHUB_ENTETE_ENVELOPPE] === 'compacte';
        const rawPayload = await readBody(req);
        if (typeof rawPayload?.demande === 'string') chubObs.demande = rawPayload.demande.trim();
        guardChubAuthGate(rawPayload, ctxFull);
        const { entry, targetPath, params, query, body, contexte } = chubBus.resoudre(rawPayload);
        const effet = entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation');
        chubObs = { demande: entry.demande, domaine: entry.domaine, acteur: entry.acteur, effet, transport: entry.transport ?? 'json', ecritureEffective: false };
        if (entry.transport === 'flux') {
          fail('VALIDATION', `La demande ${entry.demande} utilise le transport temps réel GET /api/chub/flux.`, { demande: entry.demande, transport: 'flux' });
        }
        if (entry.transport === 'telechargement') {
          fail('VALIDATION', `La demande ${entry.demande} utilise le transport binaire POST /api/chub/telecharger.`, { demande: entry.demande, transport: 'telechargement' });
        }

        // Cibles spéciales HTTP (session/auth avec Set-Cookie, runtime admin, introspection catalogue).
        if (entry.cible.httpSpecial === 'auth') {
          if (!users) return send(404, { error: { code: 'NOT_FOUND', message: 'Acteur authentification indisponible.' } });
          const authReq = { ...req, method: entry.methode, headers: req.headers, socket: req.socket };
          const out = await authRoute(authReq, targetPath, body, ctxFull);
          if (!out) return send(404, { error: { code: 'NOT_FOUND', message: 'Route inconnue.' } });
          if (out.created?.replayed === false) {
            announce({ revision: null, userId: out.created.userId, clientId: req.headers['x-client-id'] || null, module: 'users' });
          }
          const ecritureEffective = Boolean(
            effet !== 'lecture'
            && (out.created ? out.created.replayed === false : entry.methode !== 'GET'),
          );
          chubObs.ecritureEffective = ecritureEffective;
          return send(
            out.status ?? 200,
            chubBus.projeter(entry, out.payload, { ecritureEffective, compacte }),
            {
              'x-chub-effect': effet,
              'x-chub-written': ecritureEffective ? '1' : '0',
              ...(out.cookie ? { 'set-cookie': out.cookie } : {}),
            },
          );
        }
        if (entry.cible.httpSpecial === 'runtime') {
          const runtimeData = await readRuntime(ctxFull, ctx);
          return send(
            200,
            chubBus.projeter(entry, runtimeData, { ecritureEffective: false, compacte }),
            { 'x-chub-effect': 'lecture', 'x-chub-written': '0' },
          );
        }
        if (entry.cible.httpSpecial === 'catalogue') {
          guard('GET', '/api/chub/catalogue', ctxFull);
          return send(
            200,
            chubBus.projeter(entry, chubBus.cataloguePublic(), { ecritureEffective: false, compacte }),
            { 'x-chub-effect': 'lecture', 'x-chub-written': '0' },
          );
        }
        if (entry.cible.httpSpecial === 'schemas') {
          guard('GET', '/api/chub/schemas', ctxFull);
          const filtre = {
            demande: query.get('demande') ?? undefined,
            domaine: query.get('domaine') ?? undefined,
            acteur: query.get('acteur') ?? undefined,
          };
          return send(
            200,
            chubBus.projeter(entry, chubBus.schemasPublic(filtre), { ecritureEffective: false, compacte }),
            { 'x-chub-effect': 'lecture', 'x-chub-written': '0' },
          );
        }
        if (entry.cible.httpSpecial === 'openapi') {
          guard('GET', '/api/chub/openapi', ctxFull);
          const filtre = {
            demande: query.get('demande') ?? undefined,
            domaine: query.get('domaine') ?? undefined,
            acteur: query.get('acteur') ?? undefined,
          };
          return send(
            200,
            chubBus.projeter(entry, chubBus.openApiPublic(filtre), { ecritureEffective: false, compacte }),
            { 'x-chub-effect': 'lecture', 'x-chub-written': '0' },
          );
        }

        const { result, ecritureEffective, status, moteur } = await executeModuleRoute({
          req,
          method: entry.methode,
          targetPath,
          routeDef: entry.cible,
          params,
          query,
          body,
          ctxFull,
          ctx,
          requestedTargetUserId: contexte.targetUserId ?? query.get('userId') ?? null,
          explicitTargetUserId: contexte.targetUserId !== undefined,
          effet,
          publique: entry.publique,
          demande: entry.demande,
        });
        chubObs.ecritureEffective = ecritureEffective;
        return send(
          status,
          chubBus.projeter(entry, result, { ecritureEffective, compacte }),
          {
            'x-chub-effect': effet,
            'x-chub-written': ecritureEffective ? '1' : '0',
            ...(multiMoteur ? { 'x-chub-moteur': moteur } : {}),
          },
        );
      }
      // Tome 10 §19 (P4.1) : fermeture stricte de toutes les routes HTTP directes quand CHUB est actif.
      if (fermerRoutesDirectes) {
        runtimeStats.chub.horsChubRejected += 1;
        if (process.env.SOCLE_LOG_JSON === '1' || process.env.SOCLE_LOG === '1') {
          logEvent('warn', 'chub.hors_chub_rejected', {
            instanceId, reqId, traceId: trace.traceId, method: req.method, path: url.pathname,
          });
        }
        return send(404, {
          error: {
            code: 'NOT_FOUND',
            horsChub: true,
            message: 'Route directe fermée : utiliser le bus CHUB (/api/chub/demande, /api/chub/flux, /api/chub/telecharger).',
          },
        });
      }
      // Mode moteur générique sans catalogue CHUB (applications tierces M1–M5 uniquement).
      if (req.method === 'GET' && url.pathname === '/api/changes') return await openChanges(req, res, url, ctxFull);
      if (url.pathname.startsWith('/api/auth/')) {
        if (!users) return send(404, { error: { code: 'NOT_FOUND', message: 'Route inconnue.' } });
        const body = req.method === 'GET' ? {} : await readBody(req);
        const out = await authRoute(req, url.pathname, body, ctxFull);
        if (!out) return send(404, { error: { code: 'NOT_FOUND', message: 'Route inconnue.' } });
        if (out.created?.replayed === false) announce({ revision: null, userId: out.created.userId, clientId: req.headers['x-client-id'] || null, module: 'users' });
        return send(out.status ?? 200, out.payload, out.cookie ? { 'set-cookie': out.cookie } : {});
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/runtime') {
        return send(200, await readRuntime(ctxFull, ctx));
      }
      if (req.method === 'GET' && url.pathname === '/api/chub/catalogue') {
        guard(req.method, url.pathname, ctxFull);
        return send(200, chubBus.cataloguePublic());
      }
      const match = routes.filter((r) => r.method === req.method).map((r) => ({ r, m: r.re.exec(url.pathname) })).find((x) => x.m);
      if (!match) return send(404, { error: { code: 'NOT_FOUND', message: 'Route inconnue.' } });
      if (required && req.method === 'GET' && url.pathname === '/api/users') {
        guard(req.method, url.pathname, ctxFull);
        const { alreadyRefreshed } = await checkAdminRights(req.method, url.pathname, ctxFull, ctx);
        return send(200, [await socle.store.within(ctx.userId, () => users.userSummary(ctx.userId), { skipRefresh: alreadyRefreshed, lotsApres: [] })].filter(Boolean));
      }
      let params;
      try {
        params = Object.fromEntries(match.r.keys.map((k, i) => [k, decodeURIComponent(match.m[i + 1])]));
      } catch {
        fail('VALIDATION', 'Paramètre d’adresse invalide.');
      }
      const body = req.method === 'GET' ? {} : await readBody(req);
      const { result, status } = await executeModuleRoute({
        req,
        method: req.method,
        targetPath: url.pathname,
        routeDef: match.r,
        params,
        query: url.searchParams,
        body,
        ctxFull,
        ctx,
        requestedTargetUserId: url.searchParams.has('userId') ? url.searchParams.get('userId') : null,
      });
      if (result?.__download) {
        res.writeHead(200, { 'content-type': result.__type, 'content-disposition': `attachment; filename="${result.__download}"`, 'cache-control': 'no-store' });
        return res.end(result.__body);
      }
      return send(status, result ?? null);
    } catch (err) {
      if (err instanceof DomainError) {
        const retryAfter = /** @type {Record<string, unknown>} */ (err.details ?? {}).retryAfterSeconds;
        const extra = (err.code === 'RATE_LIMITED' || err.code === 'AUTH_THROTTLED') && retryAfter
          ? { 'retry-after': String(retryAfter) }
          : {};
        return send(ERROR_HTTP[err.code] ?? 400, { error: err.toJSON() }, extra);
      }
      const errCode = err instanceof Error ? /** @type {NodeJS.ErrnoException} */ (err).code : null;
      const clientAborted = Boolean(
        req.aborted
        || (req.destroyed && !req.complete)
        || res.destroyed
        || req.socket?.destroyed
        || (err instanceof Error && (
          err.message === 'aborted'
          || errCode === 'ECONNRESET'
          || errCode === 'ERR_STREAM_PREMATURE_CLOSE'
        )),
      );
      if (clientAborted) {
        logEvent('info', 'http.client_aborted', { reqId, method: req.method, url: req.url, message: err instanceof Error ? err.message : String(err) });
        if (!res.writableEnded && !res.headersSent) {
          return send(499, { error: { code: 'CLIENT_CLOSED', message: 'Connexion interrompue par le client.' } });
        }
        return;
      }
      logEvent('error', 'http.unhandled_error', { reqId, method: req.method, url: req.url, message: err instanceof Error ? err.message : String(err) });
      return send(500, { error: { code: 'INTERNAL', message: 'Erreur interne inattendue.' } });
    }
  }

  handle.ready = Promise.all(unsubscribesChanges.map((u) => u.ready ?? Promise.resolve())).then(() => {});
  handle.setDraining = (value = true) => { draining = Boolean(value); };
  handle.instanceId = instanceId;
  handle.moteurs = [...moteursMap.keys()];
  handle.close = async () => {
    draining = true;
    for (const l of [...listeners]) l.close(true);
    await Promise.all(unsubscribesChanges.map((u) => u()));
  };
  return handle;
}
