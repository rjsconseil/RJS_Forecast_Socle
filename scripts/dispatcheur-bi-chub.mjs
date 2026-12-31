#!/usr/bin/env node
// Dispatcheur Bi-CHUB (Façade de routage Jambe 1 ↔ Jambe 2) — Plateforme RJS Forecast V2.0.
// Utilisé à la fois :
//   1. dans `scripts/site-server.mjs` en production (port 4300, même origine que le bundle Angular) ;
//   2. en processus léger de développement (port 3400) derrière le proxy d'Angular `ng serve` → parité 100 % dev/prod.
//
// Capacités :
//   - Routage transparent vers CHUB #1 (`:3410`) ou CHUB #2 (`:3420`) par préfixe `/api/j1|/api/j2`, en-tête `x-rjs-jambe`,
//     inspection légère de la clé `"demande"` sur `POST /api/chub/demande` & `/api/chub/telecharger`, ou préfixe de route ;
//   - Multiplexage temps réel SSE `GET /api/chub/flux` des deux instances CHUB dans un seul flux navigateur ;
//   - Exposition lecture seule `GET /api/topologie` (zéro secret) et sonde consolidée multi-jambes `GET /healthz`.
import { createHash } from 'node:crypto';
import { Agent, createServer, request } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import {
  CHUB_HEADER,
  CHUB_POOL_COOKIE,
  CHUB_POOL_HEADER,
  CHUB_TIER_HEADER,
  chubsOf,
  cookiesForChub,
  doorResponse,
  poolCookieName,
  readCookies,
  resolveChub,
  sessionCookieName,
  setCookiesFromChub,
} from '../shared/exploitation/chubs.mjs';
import { deriveChubStacks } from '../shared/exploitation/chub-stacks.mjs';
import { chargerTopologie, resoudreJambeRequete, topologiePublique } from '../shared/exploitation/topologie-plateforme.mjs';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

// CA-06 — Index O(1) pré-calculé une seule fois au démarrage : demandes purement lecture JSON éligibles au single-flight.
// Exclut explicitement les mutations, les transports non-JSON, `CHUB.SESSION.*` (cookies/auth) et `CHUB.2IAM.*` (protocole).
const SINGLE_FLIGHT_LECTURES = new Map(
  CHUB_CATALOGUE
    .filter((entry) => (
      entry.effet === 'lecture' &&
      entry.transport === 'json' &&
      !entry.demande.startsWith('CHUB.SESSION.') &&
      !entry.demande.startsWith('CHUB.2IAM.')
    ))
    .map((entry) => [entry.demande, { publique: Boolean(entry.publique) }]),
);
const DEFAULT_SINGLE_FLIGHT_MAX_IN_FLIGHT = 2048;
const DEFAULT_SINGLE_FLIGHT_MAX_BYTES = 512 * 1024;

function parseOrigin(urlStr) {
  const u = new URL(urlStr);
  return {
    origin: u.origin,
    host: u.hostname,
    port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
  };
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;
const MIN_DRAIN_CAP = 16 * 1024 * 1024;

function resoudreLimiteCorps(explicit = null) {
  if (explicit !== null && explicit !== undefined) {
    const n = Number(explicit);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  const envVal = Number(process.env.SOCLE_BODY_LIMIT);
  if (Number.isFinite(envVal) && envVal > 0) return Math.floor(envVal);
  return DEFAULT_BODY_LIMIT;
}

/** Lit le corps d'une requête JSON jusqu'à `maxBytes` afin d'extraire la clé `"demande"` sans altérer le payload. */
function lireCorps(req, maxBytes = resoudreLimiteCorps()) {
  return new Promise((res, rej) => {
    const chunks = [];
    let settled = false;
    let total = 0;
    let drained = 0;
    const drainCap = Math.max(maxBytes * 4, MIN_DRAIN_CAP);

    const cleanup = () => {
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onError);
      req.off('close', onClose);
    };

    const failTooLarge = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      // Draine le flux sans bufferiser pour permettre au client de recevoir la réponse HTTP 413 sans ECONNRESET,
      // tout en bornant le drainage contre un flux abusif illimité.
      const onDrainData = (c) => {
        drained += c.length;
        if (drained > drainCap) {
          req.off('data', onDrainData);
          req.destroy();
        }
      };
      const onDrainEnd = () => { req.off('data', onDrainData); };
      req.on('error', () => {});
      req.on('data', onDrainData);
      req.once('end', onDrainEnd);
      req.once('close', onDrainEnd);
      req.resume();
      rej(Object.assign(new Error('BODY_TOO_LARGE'), { status: 413 }));
    };

    const onData = (c) => {
      total += c.length;
      if (total > maxBytes) {
        failTooLarge();
        return;
      }
      chunks.push(c);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      res(Buffer.concat(chunks));
    };

    const onError = (err) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      rej(err);
    };

    const onClose = () => {
      if (settled || req.complete) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      rej(Object.assign(new Error('REQUEST_ABORTED'), { status: 400 }));
    };

    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > maxBytes) {
      failTooLarge();
      return;
    }

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('close', onClose);
  });
}

function extraireDemandeJson(buf) {
  if (!buf?.length) return null;
  try {
    const parsed = JSON.parse(buf.toString('utf8'));
    return typeof parsed?.demande === 'string' ? parsed.demande : null;
  } catch {
    return null;
  }
}

/** Sonde `/api/health` d'une instance CHUB ou d'un moteur autonome hors-jambe avec timeout court. */
function sonderJambe(cible, timeoutMs = 1500, agent = undefined) {
  if (!cible) return Promise.resolve({ actif: false, ok: false, status: 'inactive' });
  return new Promise((res) => {
    const started = Date.now();
    const req = request({ host: cible.host, port: cible.port, path: '/api/health', method: 'GET', timeout: timeoutMs, ...(agent ? { agent } : {}) }, (upstream) => {
      const chunks = [];
      upstream.on('data', (c) => chunks.push(c));
      upstream.on('end', () => {
        let payload = null;
        try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
        const ok = upstream.statusCode === 200 && upstream.headers['x-socle-draining'] !== '1';
        res({
          actif: true,
          ok,
          statusCode: upstream.statusCode,
          latencyMs: Date.now() - started,
          ...(cible.chubId ? { chubId: cible.chubId } : {}),
          ...(cible.moteurId ? { moteurId: cible.moteurId } : {}),
          ...(cible.schema ? { schema: cible.schema } : {}),
          url: cible.origin,
          status: ok ? 'ok' : (upstream.headers['x-socle-draining'] === '1' ? 'draining' : 'degraded'),
          ...(payload?.mode ? { mode: payload.mode } : {}),
          ...(payload?.version ? { version: payload.version } : {}),
          ...(typeof payload?.hermetique === 'boolean' ? { hermetique: payload.hermetique } : {}),
          ...(typeof payload?.dependancesExternesSql === 'number' ? { dependancesExternesSql: payload.dependancesExternesSql } : {}),
          ...(typeof payload?.anomalies === 'number' ? { anomalies: payload.anomalies } : {}),
        });
      });
    });
    req.on('timeout', () => {
      req.destroy();
      res({
        actif: true,
        ok: false,
        status: 'timeout',
        ...(cible.chubId ? { chubId: cible.chubId } : {}),
        ...(cible.moteurId ? { moteurId: cible.moteurId } : {}),
        url: cible.origin,
      });
    });
    req.on('error', () => {
      res({
        actif: true,
        ok: false,
        status: 'unreachable',
        ...(cible.chubId ? { chubId: cible.chubId } : {}),
        ...(cible.moteurId ? { moteurId: cible.moteurId } : {}),
        url: cible.origin,
      });
    });
    req.end();
  });
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Extrait la clé d'affinité FNV-1a bornée au CHUB choisi (session du CHUB, puis identité d'appel, sinon tour de rôle). */
function extraireCleAffinite(req, chub = null) {
  const cookieHeader = req.headers?.cookie;
  if (typeof cookieHeader === 'string' && cookieHeader) {
    const token = readCookies(cookieHeader).get(sessionCookieName(chub));
    if (token) return token;
  }
  const auth = req.headers?.authorization;
  if (typeof auth === 'string' && auth.trim()) return auth.trim();
  const uid = req.headers?.['x-user-id'];
  if (typeof uid === 'string' && uid.trim()) return uid.trim();
  return null;
}

/** Santé d'un CHUB : celle de sa seule instance, ou la synthèse de ses répliques. */
async function sonderChub(stack, cibles, agent = undefined) {
  if (!stack?.active || !cibles.length) {
    return {
      actif: false,
      ok: false,
      status: 'inactive',
      ...(stack?.chubId ? { chubId: stack.chubId } : {}),
      configuredReplicas: stack?.configuredReplicas ?? 0,
      healthyReplicas: 0,
      totalReplicas: 0,
      replicas: [],
    };
  }
  const sondes = await Promise.all(cibles.map((c) => sonderJambe(c, 1500, agent)));
  if (sondes.length === 1) {
    return {
      ...sondes[0],
      configuredReplicas: stack.configuredReplicas,
      healthyReplicas: sondes[0].ok ? 1 : 0,
      totalReplicas: 1,
      replicas: sondes,
    };
  }
  const saines = sondes.filter((s) => s.ok).length;
  const ok = saines === sondes.length;
  return {
    actif: true,
    ok,
    statusCode: ok ? 200 : 503,
    latencyMs: Math.max(...sondes.map((s) => s.latencyMs ?? 0)),
    chubId: stack.chubId,
    url: cibles[0].origin,
    status: ok ? 'ok' : (saines > 0 ? 'degraded' : 'down'),
    configuredReplicas: stack.configuredReplicas,
    healthyReplicas: saines,
    totalReplicas: sondes.length,
    replicas: sondes,
  };
}

/**
 * Construit un routeur Multi-CHUB + Moteurs Autonomes injectable dans `site-server.mjs` ou exposé en serveur HTTP autonome.
 * Alias historique conservé : `createBiChubRouter`.
 * @param {ReturnType<typeof chargerTopologie>} topologie
 */
export function createMultiChubRouter(topologie, {
  proxyTimeoutMs = Number(process.env.SOCLE_PROXY_TIMEOUT_MS) || 30000,
  jambe1ReplicasUrls = null,
  bodyLimit = null,
  singleFlight = process.env.SOCLE_SINGLE_FLIGHT !== '0',
  singleFlightMaxInFlight = DEFAULT_SINGLE_FLIGHT_MAX_IN_FLIGHT,
  singleFlightMaxBytes = DEFAULT_SINGLE_FLIGHT_MAX_BYTES,
} = {}) {
  // Vue commune des piles (`chub-stacks.mjs`) : chaque pile porte ses répliques, ses groupes (`CA-01`) et son moteur F_ compagnon.
  const overrideJambe1Urls = jambe1ReplicasUrls ?? (process.env.SOCLE_J1_REPLICAS_URLS || null);
  const stacks = deriveChubStacks(topologie, { jambe1ReplicasUrls: overrideJambe1Urls });
  const stackParId = new Map(stacks.map((s) => [s.id, s]));
  const principalStack = stacks.find((s) => s.principal) ?? null;
  const chubs = chubsOf(topologie);
  const ciblesJambe1 = principalStack?.active ? principalStack.replicas : [];
  const ciblesParChub = new Map(stacks.map((s) => [s.id, s.active ? s.replicas : []]));
  // CA-01 — Pré-indexation O(1) des groupes d'occurrences CHUB (`standard` vs `protected`) par pile.
  const poolsParChub = new Map(stacks.map((s) => {
    const byId = new Map();
    let defaultPool = null;
    for (const p of s.replicaPools) {
      const entry = {
        id: p.id,
        tier: p.tier,
        default: Boolean(p.default),
        maxUsers: p.maxUsers ?? null,
        configuredReplicas: p.configuredReplicas,
        replicas: s.active ? p.replicas : [],
      };
      byId.set(p.id, entry);
      if (entry.default) defaultPool = entry;
    }
    if (!defaultPool) defaultPool = byId.values().next().value ?? null;
    return [s.id, { defaultPool, byId }];
  }));
  const financementParChub = new Map(
    stacks
      .filter((s) => s.active && s.financing.active && s.financing.serviceUrl)
      .map((s) => [s.id, {
        ...parseOrigin(s.financing.serviceUrl),
        id: 'financement',
        moteurId: s.financing.moteurId,
        schema: s.financing.schema,
      }]),
  );
  const cibles = {
    jambe1: ciblesJambe1[0] ?? null,
    jambe2: topologie.jambe2.actif ? { ...parseOrigin(topologie.jambe2.url), chubId: topologie.jambe2.chubId } : null,
  };
  let tour = 0;

  /**
   * CA-01 — Résout le groupe d'occurrences CHUB en O(1) :
   *   1. paramètre explicite `queryPool` (sur `/enter?pool=`) ;
   *   2. en-tête explicite `x-rjs-chub-pool` ;
   *   3. cookie dédié `rjs_chub_pool` / `rjs_chub_pool_<id>` (uniquement si présent dans `req.headers.cookie`) ;
   *   4. groupe par défaut (`standard`, jamais `protected`).
   * Un groupe explicitement nommé mais inconnu renvoie `{ pool: null, unknown }` → 404 sans repli silencieux.
   */
  function resoudrePoolDuChub(chub, req, { queryPool = null } = {}) {
    if (!chub) return { pool: null, explicit: false, unknown: null };
    const info = poolsParChub.get(chub.id);
    if (!info) return { pool: null, explicit: false, unknown: null };
    const explicite = String(queryPool ?? req?.headers?.[CHUB_POOL_HEADER] ?? '').trim().toLowerCase();
    if (explicite) {
      const found = info.byId.get(explicite) ?? null;
      return found
        ? { pool: found, explicit: true, unknown: null }
        : { pool: null, explicit: true, unknown: explicite };
    }
    const cookieHeader = req?.headers?.cookie;
    if (typeof cookieHeader === 'string' && cookieHeader.includes(CHUB_POOL_COOKIE)) {
      const cVal = String(readCookies(cookieHeader).get(poolCookieName(chub)) ?? '').trim().toLowerCase();
      if (cVal) {
        const found = info.byId.get(cVal) ?? null;
        if (found) return { pool: found, explicit: false, unknown: null };
      }
    }
    return { pool: info.defaultPool, explicit: false, unknown: null };
  }

  /** La réplique d'un CHUB dans le groupe choisi : affinité FNV-1a isolée au cookie de ce CHUB, sinon tour de rôle. */
  function choisirCibleDuChub(chub, req, pool = null) {
    const candidates = pool?.replicas ?? (chub ? (ciblesParChub.get(chub.id) ?? []) : []);
    if (candidates.length <= 1) return candidates[0] ?? null;
    const cle = extraireCleAffinite(req, chub);
    if (cle) return candidates[fnv1a32(cle) % candidates.length];
    tour += 1;
    return candidates[tour % candidates.length];
  }

  /** En-têtes envoyés à la cible : la session du CHUB choisi, son nom pour J2, et le pool/tier résolus (CA-01). */
  function entetesPourChub(req, chub, target = null) {
    const {
      [CHUB_HEADER]: _nomme,
      [CHUB_POOL_HEADER]: _pool,
      [CHUB_TIER_HEADER]: _tier,
      ...headers
    } = req.headers;
    const cookie = cookiesForChub(req.headers.cookie, chub);
    if (cookie) headers.cookie = cookie;
    else delete headers.cookie;
    return {
      ...headers,
      ...(chub ? { [CHUB_HEADER]: chub.id } : {}),
      ...(target?.poolId ? { [CHUB_POOL_HEADER]: target.poolId, [CHUB_TIER_HEADER]: target.tier } : {}),
    };
  }
  const refuserChubInconnu = (res, id) => {
    res.writeHead(404, JSON_HEADERS);
    res.end(JSON.stringify({ error: { code: 'CHUB_INCONNU', message: `Le CHUB « ${String(id).slice(0, 40)} » n’existe pas dans la topologie.` } }));
  };
  const refuserPoolInconnu = (res, chub, poolId) => {
    res.writeHead(404, JSON_HEADERS);
    res.end(JSON.stringify({
      error: {
        code: 'CHUB_POOL_INCONNU',
        message: `Le groupe d’occurrences « ${String(poolId).slice(0, 40)} » n’existe pas sur le CHUB « ${chub.id} ».`,
        chub: chub.id,
        pool: String(poolId).slice(0, 40),
      },
    }));
  };
  const refuserChubInactif = (res, chub) => {
    res.writeHead(503, JSON_HEADERS);
    res.end(JSON.stringify({
      error: {
        code: 'CHUB_INACTIF',
        message: `Le CHUB « ${chub.id} » est inactif dans la topologie active (mode ${topologie.mode}).`,
        chub: chub.id,
      },
    }));
  };

  // CA-06 — Table bornée des lectures CHUB identiques en vol (0 ms de cache persistant = 0 donnée périmée).
  const singleFlightActif = Boolean(singleFlight);
  const sfInFlight = new Map();
  const sfStats = { enabled: singleFlightActif, leaders: 0, coalesced: 0, bypassed: 0 };

  function cleSingleFlight({ req, chub, target, decision, demande, bodyBuf }) {
    if (!singleFlightActif || !demande || !bodyBuf) return null;
    const spec = SINGLE_FLIGHT_LECTURES.get(demande);
    if (!spec) return null;
    const identite = extraireCleAffinite(req, chub);
    if (!identite && !spec.publique) return null;
    const corpsCle = bodyBuf.length <= 256
      ? bodyBuf.toString('utf8')
      : createHash('sha256').update(bodyBuf).digest('base64url');
    return `${chub?.id ?? ''}\0${target.origin}\0${decision.path}\0${demande}\0${identite || '__public__'}\0${corpsCle}`;
  }
  const ciblesMoteurs = Object.fromEntries(
    Object.entries(topologie.moteursAutonomes ?? {})
      .filter(([, m]) => Boolean(m?.actif))
      .map(([id, m]) => [id, { ...parseOrigin(m.url), id, moteurId: m.moteurId, schema: m.schema }]),
  );
  // Chaque pile active prend la place de la Jambe 1 dans les règles de routage : mêmes demandes, autre pile et son propre F_.
  const vues = new Map(stacks.filter((s) => !s.principal && s.active).map((s) => [s.id, {
    ...topologie,
    jambe1: { ...topologie.jambe1, actif: true },
    moteursAutonomes: {
      ...topologie.moteursAutonomes,
      financement: { ...topologie.moteursAutonomes.financement, actif: financementParChub.has(s.id) },
    },
    routageChub: { ...topologie.routageChub, jambeParDefaut: 'jambe1' },
  }]));
  const vueDuChub = (chub) => (chub ? vues.get(chub.id) : null) ?? topologie;
  // Chacun son moteur de Financement : sans service déclaré/actif, un CHUB n'emprunte jamais celui d'un autre.
  const financementDe = (chub) => (chub ? financementParChub.get(chub.id) : null) ?? null;
  const fluxOuverts = new Set();
  const proxyAgent = new Agent({ keepAlive: true, maxSockets: 256, keepAliveMsecs: 30000 });
  const healthAgent = new Agent({ keepAlive: true, maxSockets: 16, keepAliveMsecs: 15000 });
  let draining = false;

  /** Multiplexe les flux SSE `/api/chub/flux` des jambes actives dans une seule réponse EventSource. */
  function gererFluxSse(req, res, chub, url) {
    req.setTimeout?.(0);
    res.setTimeout?.(0);
    req.socket?.setTimeout?.(0);

    const entete = String(req.headers[topologie.routageChub.enteteCible] ?? '').trim().toLowerCase();
    const jambesCibles = entete === 'jambe1'
      ? (chub?.active ? ['jambe1'] : [])
      : entete === 'jambe2'
        ? (cibles.jambe2 ? ['jambe2'] : [])
        : ['jambe1', 'jambe2'].filter((j) => (j === 'jambe1' ? Boolean(chub?.active) : Boolean(cibles[j])));

    if (!jambesCibles.length) {
      res.writeHead(503, JSON_HEADERS);
      res.end(JSON.stringify({ error: { code: 'BI_CHUB_NO_UPSTREAM', message: 'Aucune instance CHUB active pour le flux SSE.' } }));
      return;
    }

    let poolSse = null;
    if (jambesCibles.includes('jambe1') && chub) {
      const choixPool = resoudrePoolDuChub(chub, req);
      if (choixPool.unknown) return refuserPoolInconnu(res, chub, choixPool.unknown);
      poolSse = choixPool.pool;
    }

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      'x-rjs-bi-chub-sse': jambesCibles.join(','),
      ...(chub ? { [CHUB_HEADER]: chub.id } : {}),
      ...(poolSse ? { [CHUB_POOL_HEADER]: poolSse.id, [CHUB_TIER_HEADER]: poolSse.tier } : {}),
    });
    res.write(`: bi-chub-v2 ${jambesCibles.join('+')}\n\n`);

    const upstreams = [];
    const fermerTout = () => {
      fluxOuverts.delete(fermerTout);
      for (const u of upstreams) u.destroy();
      if (!res.writableEnded) res.end();
    };
    fluxOuverts.add(fermerTout);

    const forwarded = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
    for (const j of jambesCibles) {
      const target = j === 'jambe1' ? choisirCibleDuChub(chub, req, poolSse) : cibles[j];
      const headers = {
        ...entetesPourChub(req, chub, j === 'jambe1' ? target : null),
        'x-forwarded-for': forwarded,
        'x-forwarded-proto': req.headers['x-forwarded-proto'] ?? 'http',
      };
      const uReq = request({ host: target.host, port: target.port, path: url, method: 'GET', headers }, (uRes) => {
        let rest = '';
        // Le décodeur garde un caractère accentué coupé entre deux paquets jusqu'à l'arrivée de sa fin.
        uRes.setEncoding('utf8');
        uRes.on('data', (chunk) => {
          if (res.writableEnded) return;
          rest += chunk;
          const frames = rest.split('\n\n');
          rest = frames.pop() ?? '';
          for (const frame of frames) {
            if (!frame.trim()) continue;
            if (frame.startsWith(':')) {
              res.write(`${frame}\n\n`);
              continue;
            }
            // Enrichit les payloads JSON `data: {...}` avec `jambe`, `chub` et `chubId` sans jamais casser les frames non JSON.
            const lignes = frame.split('\n').map((l) => {
              if (!l.startsWith('data:')) return l;
              const raw = l.slice(5).trim();
              try {
                const obj = JSON.parse(raw);
                if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                  const enriched = {
                    ...obj,
                    ...(!('jambe' in obj) ? { jambe: j } : {}),
                    ...(!('chub' in obj) ? { chub: chub?.id ?? null } : {}),
                    ...(!('chubId' in obj) ? { chubId: target.chubId } : {}),
                  };
                  return `data: ${JSON.stringify(enriched)}`;
                }
              } catch {}
              return l;
            });
            res.write(`${lignes.join('\n')}\n\n`);
          }
        });
        uRes.on('end', () => {
          if (!res.writableEnded) res.write(`: upstream-${j}-ended\n\n`);
        });
      });
      uReq.on('error', () => {
        if (!res.writableEnded) res.write(`: upstream-${j}-unavailable\n\n`);
      });
      uReq.end();
      upstreams.push(uReq);
    }

    req.on('close', fermerTout);
    res.on('close', fermerTout);
  }

  /** Relaye une requête HTTP/CHUB vers l'instance CHUB cible (`jambe1`, `jambe2` ou moteur autonome). */
  async function relayerApi(req, res) {
    // Le CHUB d'abord (adresse, en-tête, porte ouverte, défaut), puis la jambe ou le moteur.
    const choix = resolveChub({ url: req.url, headers: req.headers, chubs });
    if (choix.unknown) return refuserChubInconnu(res, choix.unknown);
    const { chub, url } = choix;
    const pathname = url.split('?')[0];

    // Endpoint public de topologie (0 secret) — toujours lisible même en mode dégradé ou J2 seule.
    if (!choix.explicit && pathname === '/api/topologie' && (req.method === 'GET' || req.method === 'HEAD')) {
      const body = JSON.stringify(topologiePublique(topologie));
      res.writeHead(200, JSON_HEADERS);
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }

    // Un CHUB explicitement désigné mais inactif est refusé immédiatement en 503 sans contacter aucune autre pile.
    if (choix.explicit && chub && !chub.active) {
      return refuserChubInactif(res, chub);
    }

    // Porte d'un CHUB : `/api/c/<id>/enter?to=/…[&pool=<poolId>]` (ou `/api/enter?pool=<poolId>&to=/…` sur `principal`).
    const queryPoolParam = pathname === '/api/enter' && url.includes('pool=')
      ? new URL(url, 'http://site').searchParams.get('pool')
      : null;
    if ((choix.explicit || queryPoolParam !== null) && pathname === '/api/enter' && (req.method === 'GET' || req.method === 'HEAD')) {
      if (!chub || !chub.active) return refuserChubInactif(res, chub ?? { id: 'principal' });
      const choixPool = queryPoolParam !== null && queryPoolParam.trim()
        ? resoudrePoolDuChub(chub, req, { queryPool: queryPoolParam })
        : { pool: null, unknown: null };
      if (choixPool.unknown) return refuserPoolInconnu(res, chub, choixPool.unknown);
      const porte = doorResponse(url, chub, {
        secure: process.env.SOCLE_COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https',
        pool: choixPool.pool,
      });
      res.writeHead(302, { location: porte.location, 'set-cookie': porte.cookies, 'cache-control': 'no-store' });
      res.end();
      return;
    }

    // Endpoint public de topologie adressé via un CHUB explicite actif
    if (pathname === '/api/topologie' && (req.method === 'GET' || req.method === 'HEAD')) {
      const body = JSON.stringify(topologiePublique(topologie));
      res.writeHead(200, { ...JSON_HEADERS, ...(chub ? { [CHUB_HEADER]: chub.id } : {}) });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }

    // Flux SSE multiplexé Bi-CHUB
    if ((pathname === '/api/chub/flux' || pathname === '/api/changes') && req.method === 'GET') {
      gererFluxSse(req, res, chub, url);
      return;
    }

    // Lecture légère du corps JSON uniquement pour les endpoints enveloppe CHUB (afin d'inspecter `demande`)
    const estEnveloppeChub = req.method === 'POST' && (
      pathname === '/api/chub/demande' ||
      pathname === '/api/chub/telecharger' ||
      pathname === '/api/j1/chub/demande' ||
      pathname === '/api/j2/chub/demande' ||
      pathname === '/api/j1/chub/telecharger' ||
      pathname === '/api/j2/chub/telecharger'
    );
    let bodyBuf = null;
    let demande = null;
    if (estEnveloppeChub) {
      try {
        bodyBuf = await lireCorps(req, resoudreLimiteCorps(bodyLimit));
        demande = extraireDemandeJson(bodyBuf);
      } catch (err) {
        const status = err?.status === 413 ? 413 : 400;
        res.writeHead(status, JSON_HEADERS);
        res.end(JSON.stringify({ error: { code: status === 413 ? 'BODY_TOO_LARGE' : 'BAD_REQUEST', message: 'Corps de requête CHUB invalide ou trop volumineux.' } }));
        return;
      }
    }

    const decision = resoudreJambeRequete({ url, headers: req.headers, demande, topologie: vueDuChub(chub) });
    const estMoteurAutonome = decision.cibleType === 'moteur';
    let poolChoisi = null;
    if (!estMoteurAutonome && decision.jambe === 'jambe1' && chub) {
      const choixPool = resoudrePoolDuChub(chub, req);
      if (choixPool.unknown) return refuserPoolInconnu(res, chub, choixPool.unknown);
      poolChoisi = choixPool.pool;
    }
    const target = estMoteurAutonome
      ? (decision.moteur === 'financement' && chub ? financementDe(chub) : ciblesMoteurs[decision.moteur])
      : (decision.jambe === 'jambe1' ? choisirCibleDuChub(chub, req, poolChoisi) : cibles[decision.jambe]);
    if (!target || decision.inactive) {
      res.writeHead(503, JSON_HEADERS);
      res.end(JSON.stringify({
        error: {
          code: estMoteurAutonome ? 'MOTEUR_INACTIF' : 'JAMBE_INACTIVE',
          message: estMoteurAutonome
            ? `Le moteur autonome ${decision.moteur} est désactivé dans la topologie active (mode ${topologie.mode}).`
            : `L’instance ${decision.jambe} est désactivée dans la topologie active (mode ${topologie.mode}).`,
          ...(estMoteurAutonome ? { moteur: decision.moteur } : { jambe: decision.jambe }),
        },
      }));
      return;
    }

    const proxyDirect = (clientReq, clientRes, extraOutHeaders = null) => {
      const forwarded = [clientReq.headers['x-forwarded-for'], clientReq.socket.remoteAddress].filter(Boolean).join(', ');
      const headers = {
        ...entetesPourChub(clientReq, chub, !estMoteurAutonome && decision.jambe === 'jambe1' ? target : null),
        'x-forwarded-for': forwarded,
        'x-forwarded-proto': clientReq.headers['x-forwarded-proto'] ?? 'http',
        'x-rjs-route-raison': decision.raison,
      };
      if (bodyBuf !== null) {
        headers['content-length'] = String(bodyBuf.length);
        delete headers['transfer-encoding'];
      }
      const proxy = request({ host: target.host, port: target.port, path: decision.path, method: clientReq.method, headers, agent: proxyAgent }, (upstream) => {
        const outHeaders = {
          ...upstream.headers,
          'x-rjs-jambe': decision.jambe,
          ...(estMoteurAutonome
            ? { 'x-rjs-moteur': decision.moteur, 'x-rjs-moteur-id': target.moteurId }
            : { 'x-rjs-chub-id': target.chubId }),
          ...(chub ? { [CHUB_HEADER]: chub.id } : {}),
          ...(!estMoteurAutonome && decision.jambe === 'jambe1' && target.poolId
            ? { [CHUB_POOL_HEADER]: target.poolId, [CHUB_TIER_HEADER]: target.tier }
            : {}),
          ...(extraOutHeaders ?? {}),
        };
        if (outHeaders['set-cookie']) outHeaders['set-cookie'] = setCookiesFromChub(outHeaders['set-cookie'], chub);
        clientRes.writeHead(upstream.statusCode, outHeaders);
        upstream.pipe(clientRes);
      });

      if (proxyTimeoutMs > 0) {
        proxy.setTimeout(proxyTimeoutMs, () => proxy.destroy(Object.assign(new Error('UPSTREAM_TIMEOUT'), { code: 'ETIMEDOUT' })));
      }
      proxy.on('error', (err) => {
        if (!clientRes.headersSent) {
          const timeout = err?.code === 'ETIMEDOUT';
          const labelCible = estMoteurAutonome ? `moteur:${decision.moteur} (${target.moteurId})` : `${decision.jambe} (${target.chubId})`;
          clientRes.writeHead(timeout ? 504 : 502, JSON_HEADERS);
          clientRes.end(JSON.stringify({
            error: {
              code: timeout ? 'API_TIMEOUT' : (estMoteurAutonome ? 'MOTEUR_UNAVAILABLE' : 'JAMBE_UNAVAILABLE'),
              message: timeout
                ? `L’instance ${labelCible} met trop de temps à répondre.`
                : `L’instance ${labelCible} est momentanément indisponible.`,
              ...(estMoteurAutonome ? { moteur: decision.moteur } : { jambe: decision.jambe }),
            },
          }));
        } else {
          clientRes.end();
        }
      });
      clientRes.on('close', () => { if (!clientRes.writableEnded) proxy.destroy(); });
      clientReq.on('aborted', () => proxy.destroy());

      if (bodyBuf !== null) {
        proxy.end(bodyBuf);
      } else if (clientReq.method === 'GET' || clientReq.method === 'HEAD') {
        proxy.end();
      } else {
        clientReq.pipe(proxy);
      }
    };

    // CA-06 — Single-flight en vol sur lectures CHUB JSON identiques (0 cache persistant, 0 surcoût pour le leader).
    const sfKey = (estEnveloppeChub && pathname.endsWith('/chub/demande'))
      ? cleSingleFlight({ req, chub, target, decision, demande, bodyBuf })
      : null;

    if (sfKey) {
      const enCours = sfInFlight.get(sfKey);
      if (enCours) {
        const waiter = { req, res, active: true };
        const onCancel = () => { waiter.active = false; };
        req.once('aborted', onCancel);
        res.once('close', onCancel);
        waiter.cleanup = () => {
          req.off('aborted', onCancel);
          res.off('close', onCancel);
        };
        enCours.waiters.push(waiter);
        sfStats.coalesced += 1;
        return;
      }

      if (sfInFlight.size >= singleFlightMaxInFlight) {
        sfStats.bypassed += 1;
        proxyDirect(req, res);
        return;
      }

      const entry = { waiters: [] };
      sfInFlight.set(sfKey, entry);
      sfStats.leaders += 1;
      let settled = false;
      const liberer = () => {
        if (!settled) {
          settled = true;
          if (sfInFlight.get(sfKey) === entry) sfInFlight.delete(sfKey);
        }
      };

      const forwarded = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
      const headers = {
        ...entetesPourChub(req, chub, !estMoteurAutonome && decision.jambe === 'jambe1' ? target : null),
        'x-forwarded-for': forwarded,
        'x-forwarded-proto': req.headers['x-forwarded-proto'] ?? 'http',
        'x-rjs-route-raison': decision.raison,
        'content-length': String(bodyBuf.length),
      };
      delete headers['transfer-encoding'];

      const proxy = request({ host: target.host, port: target.port, path: decision.path, method: req.method, headers, agent: proxyAgent }, (upstream) => {
        const outHeaders = {
          ...upstream.headers,
          'x-rjs-jambe': decision.jambe,
          ...(estMoteurAutonome
            ? { 'x-rjs-moteur': decision.moteur, 'x-rjs-moteur-id': target.moteurId }
            : { 'x-rjs-chub-id': target.chubId }),
          ...(chub ? { [CHUB_HEADER]: chub.id } : {}),
          ...(!estMoteurAutonome && decision.jambe === 'jambe1' && target.poolId
            ? { [CHUB_POOL_HEADER]: target.poolId, [CHUB_TIER_HEADER]: target.tier }
            : {}),
        };
        if (outHeaders['set-cookie']) outHeaders['set-cookie'] = setCookiesFromChub(outHeaders['set-cookie'], chub);

        const shareableStatus = upstream.statusCode >= 200 && upstream.statusCode < 300 && !upstream.headers['set-cookie'];
        let canShare = shareableStatus;
        const chunks = [];
        let totalBytes = 0;

        if (!res.writableEnded && !res.destroyed) {
          res.writeHead(upstream.statusCode, outHeaders);
        }
        upstream.on('data', (chunk) => {
          if (!res.writableEnded && !res.destroyed) res.write(chunk);
          if (canShare) {
            totalBytes += chunk.length;
            if (totalBytes <= singleFlightMaxBytes) chunks.push(chunk);
            else {
              canShare = false;
              chunks.length = 0;
            }
          }
        });
        let upstreamDone = false;
        const cloreWaitersErreur = () => {
          liberer();
          if (upstreamDone) return;
          upstreamDone = true;
          if (!res.writableEnded && !res.destroyed) res.end();
          for (const w of entry.waiters) {
            w.cleanup();
            if (!w.active || w.res.writableEnded || w.res.destroyed) continue;
            proxyDirect(w.req, w.res);
          }
          entry.waiters.length = 0;
        };
        upstream.on('aborted', cloreWaitersErreur);
        upstream.on('close', () => {
          if (!upstreamDone) cloreWaitersErreur();
        });
        upstream.on('end', () => {
          if (upstreamDone) return;
          upstreamDone = true;
          liberer();
          if (!res.writableEnded && !res.destroyed) res.end();
          if (entry.waiters.length === 0) return;
          const waiters = entry.waiters.splice(0, entry.waiters.length);
          if (canShare) {
            const payload = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, totalBytes);
            const sharedHeaders = {
              ...outHeaders,
              'content-length': String(payload.length),
              'x-rjs-single-flight': 'coalesced',
            };
            delete sharedHeaders['transfer-encoding'];
            for (const w of waiters) {
              w.cleanup();
              if (!w.active || w.res.writableEnded || w.res.destroyed) continue;
              w.res.writeHead(upstream.statusCode, sharedHeaders);
              w.res.end(payload);
            }
          } else {
            // Réponse non-2xx, avec Set-Cookie ou > maxBytes : relai transparent normal pour chaque waiter.
            for (const w of waiters) {
              w.cleanup();
              if (!w.active || w.res.writableEnded || w.res.destroyed) continue;
              proxyDirect(w.req, w.res);
            }
          }
        });
      });

      if (proxyTimeoutMs > 0) {
        proxy.setTimeout(proxyTimeoutMs, () => proxy.destroy(Object.assign(new Error('UPSTREAM_TIMEOUT'), { code: 'ETIMEDOUT' })));
      }
      proxy.on('error', (err) => {
        liberer();
        const timeout = err?.code === 'ETIMEDOUT';
        const statusErr = timeout ? 504 : 502;
        const labelCible = estMoteurAutonome ? `moteur:${decision.moteur} (${target.moteurId})` : `${decision.jambe} (${target.chubId})`;
        const errBody = JSON.stringify({
          error: {
            code: timeout ? 'API_TIMEOUT' : (estMoteurAutonome ? 'MOTEUR_UNAVAILABLE' : 'JAMBE_UNAVAILABLE'),
            message: timeout
              ? `L’instance ${labelCible} met trop de temps à répondre.`
              : `L’instance ${labelCible} est momentanément indisponible.`,
            ...(estMoteurAutonome ? { moteur: decision.moteur } : { jambe: decision.jambe }),
          },
        });
        if (!res.headersSent) {
          res.writeHead(statusErr, JSON_HEADERS);
          res.end(errBody);
        } else if (!res.writableEnded) {
          res.end();
        }
        for (const w of entry.waiters) {
          w.cleanup();
          if (!w.active || w.res.writableEnded || w.res.destroyed) continue;
          if (!w.res.headersSent) {
            w.res.writeHead(statusErr, JSON_HEADERS);
            w.res.end(errBody);
          } else {
            w.res.end();
          }
        }
      });
      res.on('close', () => {
        // Ne tue pas le leader si des waiters actifs attendent encore la même lecture.
        if (!res.writableEnded && entry.waiters.every((w) => !w.active)) proxy.destroy();
      });
      proxy.end(bodyBuf);
      return;
    }

    proxyDirect(req, res);
  }

  /** Sonde de santé consolidée `/healthz` couvrant toutes les piles (`chubStacks`), Jambe 2 et les moteurs autonomes hors-jambe. */
  async function gererHealthz(req, res) {
    const clesMoteursPartages = Object.keys(ciblesMoteurs).filter((id) => id !== 'financement');
    const [sondesPiles, sondesFinancements, j2, ...sondesMoteursPartages] = await Promise.all([
      Promise.all(stacks.map((s) => sonderChub(s, ciblesParChub.get(s.id) ?? [], healthAgent))),
      Promise.all(stacks.map((s) => sonderJambe(financementParChub.get(s.id), 1500, healthAgent))),
      sonderJambe(cibles.jambe2, 1500, healthAgent),
      ...clesMoteursPartages.map((id) => sonderJambe(ciblesMoteurs[id], 1500, healthAgent)),
    ]);

    const idxPrincipal = stacks.findIndex((s) => s.principal);
    const j1 = idxPrincipal >= 0 ? sondesPiles[idxPrincipal] : { actif: false, ok: false, status: 'inactive' };
    const finPrincipal = idxPrincipal >= 0 ? sondesFinancements[idxPrincipal] : { actif: false, ok: false, status: 'inactive' };
    const moteursAutonomes = {
      ...Object.fromEntries(clesMoteursPartages.map((id, i) => [id, sondesMoteursPartages[i]])),
      ...(ciblesMoteurs.financement ? { financement: finPrincipal } : {}),
    };

    const chubStacksHealth = stacks.map((s, i) => {
      const pile = sondesPiles[i];
      const fin = sondesFinancements[i];
      const finOk = !fin.actif || fin.ok;
      const stackOk = s.active ? Boolean(pile.ok && finOk) : true;
      const sondeParChubId = new Map((pile.replicas ?? []).map((r) => [r.chubId, r]));
      const replicaPoolsHealth = s.replicaPools.map((p) => {
        const sondesPool = p.replicas.map((r) => sondeParChubId.get(r.chubId)).filter(Boolean);
        const sainesPool = sondesPool.filter((r) => r.ok).length;
        const okPool = s.active && sondesPool.length > 0 && sainesPool === sondesPool.length;
        return {
          id: p.id,
          tier: p.tier,
          default: p.default,
          maxUsers: p.maxUsers,
          configuredReplicas: p.configuredReplicas,
          healthyReplicas: sainesPool,
          ok: s.active ? okPool : false,
          status: !s.active ? 'inactive' : (okPool ? 'ok' : (sainesPool > 0 ? 'degraded' : 'down')),
        };
      });
      return {
        id: s.id,
        name: s.name,
        principal: s.principal,
        active: s.active,
        configuredActive: s.configuredActive,
        chubId: s.chubId,
        cookieName: s.cookieName,
        schema: s.schema,
        ok: s.active ? stackOk : false,
        status: !s.active ? 'inactive' : (stackOk ? 'ok' : (pile.ok || (fin.actif && fin.ok) ? 'degraded' : 'down')),
        configuredReplicas: s.configuredReplicas,
        healthyReplicas: pile.healthyReplicas ?? (pile.ok ? 1 : 0),
        replicas: pile.replicas ?? [],
        replicaPools: replicaPoolsHealth,
        financing: {
          schema: s.financing.schema,
          moteurId: s.financing.moteurId,
          active: s.financing.active,
          configuredActive: s.financing.configuredActive,
          mode: s.financing.mode,
          ok: fin.actif ? fin.ok : null,
          status: fin.actif ? fin.status : 'embedded',
          ...(fin.latencyMs !== undefined ? { latencyMs: fin.latencyMs } : {}),
          ...(fin.url ? { url: fin.url } : {}),
        },
      };
    });

    const autresChubsEntries = stacks
      .map((s, i) => ({ stack: s, pile: sondesPiles[i], fin: sondesFinancements[i] }))
      .filter(({ stack }) => !stack.principal && stack.active);

    const actives = [...sondesPiles, ...sondesFinancements, j2, ...sondesMoteursPartages].filter((j) => j.actif);
    const saines = actives.filter((j) => j.ok);
    const allOk = !draining && actives.length > 0 && saines.length === actives.length;
    const partialOk = !draining && saines.length > 0;
    const status = draining ? 'draining' : (allOk ? 'ok' : (partialOk ? 'degraded' : 'down'));
    const body = JSON.stringify({
      status,
      versionPlateforme: topologie.versionPlateforme,
      mode: topologie.mode,
      upstreams: actives.length,
      healthy: saines.length,
      jambe1: j1,
      jambe2: j2,
      chubStacks: chubStacksHealth,
      ...(autresChubsEntries.length ? {
        chubs: Object.fromEntries(autresChubsEntries.map(({ stack, pile, fin }) => [
          stack.id,
          { ...pile, ...(fin.actif ? { financement: fin } : {}) },
        ])),
      } : {}),
      ...(Object.keys(moteursAutonomes).length > 0 ? { moteursAutonomes } : {}),
      financement: topologie.financement,
      singleFlight: { ...sfStats, active: sfInFlight.size },
    });
    res.writeHead(allOk ? 200 : 503, JSON_HEADERS);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function close() {
    draining = true;
    for (const fn of [...fluxOuverts]) fn();
    healthAgent.destroy();
    proxyAgent.destroy();
  }

  return {
    topologie,
    stacks,
    stackParId,
    poolsParChub,
    cibles,
    ciblesJambe1,
    ciblesParChub,
    financementParChub,
    ciblesMoteurs,
    relayerApi,
    gererHealthz,
    singleFlightStats: () => ({ ...sfStats, active: sfInFlight.size }),
    setDraining: (v = true) => { draining = Boolean(v); },
    close,
  };
}

/** Alias de compatibilité historique pour `createMultiChubRouter`. */
export const createBiChubRouter = createMultiChubRouter;

/** Démarre un serveur HTTP dispatcheur Multi-CHUB autonome (utilisé en dev derrière Angular `ng serve` ou en test). */
export async function demarrerDispatcheurMultiChub({
  topologie = null,
  port = null,
  host = null,
  bodyLimit = null,
  singleFlight = undefined,
  silencieux = false,
} = {}) {
  const topo = topologie || chargerTopologie();
  const router = createMultiChubRouter(topo, {
    bodyLimit,
    ...(singleFlight !== undefined ? { singleFlight } : {}),
  });
  const portEffectif = port ?? topo.facade.portDevDispatcheur ?? 3400;
  const hostEffectif = host || topo.facade.host || '127.0.0.1';

  const server = createServer(async (req, res) => {
    const pathname = String(req.url).split('?')[0];
    if (pathname === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
      await router.gererHealthz(req, res);
      return;
    }
    if (pathname.startsWith('/api/')) {
      await router.relayerApi(req, res);
      return;
    }
    res.writeHead(404, JSON_HEADERS);
    res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Route hors périmètre API du dispatcheur Multi-CHUB.' } }));
  });
  server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
  server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
  server.requestTimeout = 0;

  await new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(portEffectif, hostEffectif, () => res());
  });
  const addr = server.address();
  const realPort = typeof addr === 'object' && addr ? addr.port : portEffectif;
  if (!silencieux) {
    const moteursActifs = Object.entries(topo.moteursAutonomes ?? {})
      .filter(([, m]) => m?.actif)
      .map(([id, m]) => `${id}:${m.url}`)
      .join(', ');
    const j1Label = router.ciblesJambe1.length > 1
      ? `${router.ciblesJambe1.length}×sticky[${router.ciblesJambe1.map((c) => c.origin).join(',')}]`
      : (topo.jambe1.actif ? topo.jambe1.url : 'off');
    console.log(`Dispatcheur Multi-CHUB V${topo.versionPlateforme} (${topo.mode}) sur http://${hostEffectif}:${realPort} → J1:${j1Label} | J2:${topo.jambe2.actif ? topo.jambe2.url : 'off'}${moteursActifs ? ` | Moteurs:${moteursActifs}` : ''}`);
  }

  return {
    server,
    router,
    port: realPort,
    url: `http://${hostEffectif}:${realPort}`,
    close: async () => {
      router.close();
      server.closeIdleConnections?.();
      await new Promise((res) => server.close(() => res()));
    },
  };
}

/** Alias de compatibilité historique pour `demarrerDispatcheurMultiChub`. */
export const demarrerDispatcheurBiChub = demarrerDispatcheurMultiChub;

const estMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (estMain) {
  const inst = await demarrerDispatcheurMultiChub();
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, async () => {
      await inst.close();
      process.exit(0);
    });
  }
}
