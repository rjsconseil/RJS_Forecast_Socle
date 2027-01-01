#!/usr/bin/env node
// Dispatcheur Bi-CHUB (Façade de routage Jambe 1 ↔ Jambe 2) — Plateforme RJS Forecast V3.0.
// Utilisé à la fois :
//   1. dans `scripts/site-server.mjs` en production (port 4300, même origine que le bundle Angular) ;
//   2. en processus léger de développement (port 3400) derrière le proxy d'Angular `ng serve` → parité 100 % dev/prod.
//
// Capacités :
//   - Routage transparent vers CHUB #1 (`:3410`) ou CHUB #2 (`:3420`) par préfixe `/api/j1|/api/j2`, en-tête `x-rjs-jambe`,
//     inspection légère de la clé `"demande"` sur `POST /api/chub/demande` & `/api/chub/telecharger`, ou préfixe de route ;
//   - Multiplexage temps réel SSE `GET /api/chub/flux` des deux instances CHUB dans un seul flux navigateur ;
//   - Exposition lecture seule `GET /api/topologie` (zéro secret) et sonde consolidée multi-jambes `GET /healthz`.
import { Agent, createServer, request } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHUB_HEADER, chubsOf, cookiesForChub, doorResponse, replicaUrls, readCookies, resolveChub, sessionCookieName, setCookiesFromChub } from '../shared/exploitation/chubs.mjs';
import { chargerTopologie, resoudreJambeRequete, topologiePublique } from '../shared/exploitation/topologie-plateforme.mjs';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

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

/** Extrait la clé d'affinité de session (`rjs_session`, sinon `authorization`, sinon `x-user-id`) pour le routage sticky. */
function extraireCleAffinite(req) {
  const cookie = req.headers?.cookie;
  if (typeof cookie === 'string' && cookie) {
    const m = /(?:^|;\s*)rjs_session=([^;]+)/.exec(cookie);
    if (m?.[1]) return m[1];
  }
  const auth = req.headers?.authorization;
  if (typeof auth === 'string' && auth.trim()) return auth.trim();
  const uid = req.headers?.['x-user-id'];
  if (typeof uid === 'string' && uid.trim()) return uid.trim();
  return null;
}

/** Construit la liste des réplicas CHUB #1 (1 seule par défaut, N réplicas sticky si `SOCLE_J1_REPLICAS_URLS` ou `jambe1NbInstances > 1`). */
function resoudreCiblesJambe1(topologie, replicasUrls = null) {
  const baseChubId = topologie.jambe1.chubId;
  const rawEnv = replicasUrls ?? process.env.SOCLE_J1_REPLICAS_URLS ?? '';
  const urlsEnv = Array.isArray(rawEnv)
    ? rawEnv.map((u) => String(u).trim()).filter(Boolean)
    : String(rawEnv).split(',').map((u) => u.trim()).filter(Boolean);
  if (urlsEnv.length > 0) {
    return urlsEnv.map((u, i) => ({
      ...parseOrigin(u),
      chubId: urlsEnv.length === 1 ? baseChubId : `${baseChubId}#${i + 1}`,
      instanceIndex: i,
    }));
  }
  return ciblesDuChub(chubsOf(topologie).find((c) => c.principal));
}

/** Les répliques d'un CHUB : même base, un port après l'autre. */
function ciblesDuChub(chub) {
  const urls = replicaUrls(chub);
  return urls.map((u, i) => ({ ...parseOrigin(u), chubId: urls.length === 1 ? chub.chubId : `${chub.chubId}#${i + 1}`, instanceIndex: i }));
}

/** Santé d'un CHUB : celle de sa seule instance, ou la synthèse de ses répliques. */
async function sonderChub(chub, cibles, agent = undefined) {
  if (!chub.active || !cibles.length) return { actif: false, ok: false, status: 'inactive' };
  const sondes = await Promise.all(cibles.map((c) => sonderJambe(c, 1500, agent)));
  if (sondes.length === 1) return sondes[0];
  const saines = sondes.filter((s) => s.ok).length;
  const ok = saines === sondes.length;
  return {
    actif: true,
    ok,
    statusCode: ok ? 200 : 503,
    latencyMs: Math.max(...sondes.map((s) => s.latencyMs ?? 0)),
    chubId: chub.chubId,
    url: cibles[0].origin,
    status: ok ? 'ok' : (saines > 0 ? 'degraded' : 'down'),
    healthyReplicas: saines,
    totalReplicas: sondes.length,
    replicas: sondes,
  };
}

/**
 * Construit un routeur Bi-CHUB + Moteurs Autonomes injectable dans `site-server.mjs` ou exposé en serveur HTTP autonome.
 * @param {ReturnType<typeof chargerTopologie>} topologie
 */
export function createBiChubRouter(topologie, {
  proxyTimeoutMs = Number(process.env.SOCLE_PROXY_TIMEOUT_MS) || 30000,
  jambe1ReplicasUrls = null,
  bodyLimit = null,
} = {}) {
  // Un CHUB, une pile : ses répliques, et son moteur de Financement autonome s'il en déclare un.
  const chubs = chubsOf(topologie);
  const ciblesJambe1 = topologie.jambe1.actif ? resoudreCiblesJambe1(topologie, jambe1ReplicasUrls) : [];
  const ciblesParChub = new Map(chubs.map((c) => [c.id, c.principal ? ciblesJambe1 : (c.active ? ciblesDuChub(c) : [])]));
  const financementParChub = new Map(chubs.filter((c) => c.active && c.financing.serviceUrl).map((c) => [c.id, {
    ...parseOrigin(c.financing.serviceUrl), id: 'financement', moteurId: `moteur-financement-${c.id}`, schema: c.financing.schema,
  }]));
  const cibles = {
    jambe1: ciblesJambe1[0] ?? null,
    jambe2: topologie.jambe2.actif ? { ...parseOrigin(topologie.jambe2.url), chubId: topologie.jambe2.chubId } : null,
  };
  let tour = 0;
  /** La réplique d'un CHUB pour cette requête : toujours la même pour une même session, sinon chacune son tour. */
  function choisirCibleDuChub(chub, req) {
    const candidates = chub ? ciblesParChub.get(chub.id) : [];
    if (candidates.length <= 1) return candidates[0] ?? null;
    const cle = readCookies(req.headers.cookie).get(sessionCookieName(chub)) ?? extraireCleAffinite(req);
    if (cle) return candidates[fnv1a32(cle) % candidates.length];
    tour += 1;
    return candidates[tour % candidates.length];
  }

  /** En-têtes envoyés à la cible : la session du CHUB choisi, et son nom pour l'annuaire de la Jambe 2. */
  function entetesPourChub(req, chub) {
    const { [CHUB_HEADER]: _nomme, ...headers } = req.headers;
    const cookie = cookiesForChub(req.headers.cookie, chub);
    if (cookie) headers.cookie = cookie;
    else delete headers.cookie;
    return { ...headers, ...(chub ? { [CHUB_HEADER]: chub.id } : {}) };
  }
  const refuserChub = (res, id) => {
    res.writeHead(404, JSON_HEADERS);
    res.end(JSON.stringify({ error: { code: 'CHUB_INCONNU', message: `Le CHUB « ${String(id).slice(0, 40)} » n’existe pas dans la topologie.` } }));
  };
  const ciblesMoteurs = Object.fromEntries(
    Object.entries(topologie.moteursAutonomes ?? {})
      .filter(([, m]) => Boolean(m?.actif))
      .map(([id, m]) => [id, { ...parseOrigin(m.url), id, moteurId: m.moteurId, schema: m.schema }]),
  );
  // Un autre CHUB prend la place de la Jambe 1 dans les règles de routage : mêmes demandes, mêmes adresses, autre pile.
  const vues = new Map(chubs.filter((c) => !c.principal && c.active).map((c) => [c.id, {
    ...topologie,
    jambe1: { ...topologie.jambe1, actif: true },
    moteursAutonomes: {
      ...topologie.moteursAutonomes,
      financement: { ...topologie.moteursAutonomes.financement, actif: financementParChub.has(c.id) },
    },
    routageChub: { ...topologie.routageChub, jambeParDefaut: 'jambe1' },
  }]));
  const vueDuChub = (chub) => (chub ? vues.get(chub.id) : null) ?? topologie;
  // Chacun son moteur de Financement : sans service déclaré, un CHUB n'emprunte jamais celui d'un autre.
  const financementDe = (chub) => (chub.principal ? ciblesMoteurs.financement : financementParChub.get(chub.id)) ?? null;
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

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
      'x-rjs-bi-chub-sse': jambesCibles.join(','),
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
      const target = j === 'jambe1' ? choisirCibleDuChub(chub, req) : cibles[j];
      const headers = {
        ...entetesPourChub(req, chub),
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
            // Enrichit les payloads JSON `data: {...}` avec `jambe` sans jamais casser les frames non JSON.
            const lignes = frame.split('\n').map((l) => {
              if (!l.startsWith('data:')) return l;
              const raw = l.slice(5).trim();
              try {
                const obj = JSON.parse(raw);
                if (obj && typeof obj === 'object' && !Array.isArray(obj) && !('jambe' in obj)) {
                  return `data: ${JSON.stringify({ ...obj, jambe: j })}`;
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

  /** Relaye une requête HTTP/CHUB vers l'instance CHUB cible (`jambe1` ou `jambe2`). */
  async function relayerApi(req, res) {
    // Le CHUB d'abord (adresse, en-tête, porte ouverte, défaut), puis la jambe ou le moteur.
    const choix = resolveChub({ url: req.url, headers: req.headers, chubs });
    if (choix.unknown) return refuserChub(res, choix.unknown);
    const { chub, url } = choix;
    const pathname = url.split('?')[0];

    // Porte d'un CHUB : `/api/c/<id>/enter?to=/…` y installe ce navigateur, puis ouvre la page demandée.
    if (choix.explicit && pathname === '/api/enter' && (req.method === 'GET' || req.method === 'HEAD')) {
      const porte = doorResponse(url, chub, { secure: process.env.SOCLE_COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https' });
      res.writeHead(302, { location: porte.location, 'set-cookie': porte.cookies, 'cache-control': 'no-store' });
      res.end();
      return;
    }

    // Endpoint public de topologie (0 secret)
    if (pathname === '/api/topologie' && (req.method === 'GET' || req.method === 'HEAD')) {
      const body = JSON.stringify(topologiePublique(topologie));
      res.writeHead(200, JSON_HEADERS);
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
    const target = estMoteurAutonome
      ? (decision.moteur === 'financement' && chub ? financementDe(chub) : ciblesMoteurs[decision.moteur])
      : (decision.jambe === 'jambe1' ? choisirCibleDuChub(chub, req) : cibles[decision.jambe]);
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

    const forwarded = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
    const headers = {
      ...entetesPourChub(req, chub),
      'x-forwarded-for': forwarded,
      'x-forwarded-proto': req.headers['x-forwarded-proto'] ?? 'http',
      'x-rjs-route-raison': decision.raison,
    };
    if (bodyBuf !== null) {
      headers['content-length'] = String(bodyBuf.length);
      delete headers['transfer-encoding'];
    }

    const proxy = request({ host: target.host, port: target.port, path: decision.path, method: req.method, headers, agent: proxyAgent }, (upstream) => {
      const outHeaders = {
        ...upstream.headers,
        'x-rjs-jambe': decision.jambe,
        ...(estMoteurAutonome
          ? { 'x-rjs-moteur': decision.moteur, 'x-rjs-moteur-id': target.moteurId }
          : { 'x-rjs-chub-id': target.chubId }),
        ...(chub ? { [CHUB_HEADER]: chub.id } : {}),
      };
      if (outHeaders['set-cookie']) outHeaders['set-cookie'] = setCookiesFromChub(outHeaders['set-cookie'], chub);
      res.writeHead(upstream.statusCode, outHeaders);
      upstream.pipe(res);
    });

    if (proxyTimeoutMs > 0) {
      proxy.setTimeout(proxyTimeoutMs, () => proxy.destroy(Object.assign(new Error('UPSTREAM_TIMEOUT'), { code: 'ETIMEDOUT' })));
    }
    proxy.on('error', (err) => {
      if (!res.headersSent) {
        const timeout = err?.code === 'ETIMEDOUT';
        const labelCible = estMoteurAutonome ? `moteur:${decision.moteur} (${target.moteurId})` : `${decision.jambe} (${target.chubId})`;
        res.writeHead(timeout ? 504 : 502, JSON_HEADERS);
        res.end(JSON.stringify({
          error: {
            code: timeout ? 'API_TIMEOUT' : (estMoteurAutonome ? 'MOTEUR_UNAVAILABLE' : 'JAMBE_UNAVAILABLE'),
            message: timeout
              ? `L’instance ${labelCible} met trop de temps à répondre.`
              : `L’instance ${labelCible} est momentanément indisponible.`,
            ...(estMoteurAutonome ? { moteur: decision.moteur } : { jambe: decision.jambe }),
          },
        }));
      } else {
        res.end();
      }
    });
    res.on('close', () => { if (!res.writableEnded) proxy.destroy(); });
    req.on('aborted', () => proxy.destroy());

    if (bodyBuf !== null) {
      proxy.end(bodyBuf);
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      proxy.end();
    } else {
      req.pipe(proxy);
    }
  }

  /** Sonde de santé consolidée `/healthz` couvrant Jambe 1 (mono ou multi-workers sticky), Jambe 2, les moteurs autonomes hors-jambe et `F_`. */
  async function gererHealthz(req, res) {
    const clesMoteurs = Object.keys(ciblesMoteurs);
    const autresChubs = chubs.filter((c) => !c.principal && c.active);
    const [j1, autres, financements, j2, ...sondesMoteurs] = await Promise.all([
      sonderChub(chubs.find((c) => c.principal), ciblesJambe1, healthAgent),
      Promise.all(autresChubs.map((c) => sonderChub(c, ciblesParChub.get(c.id), healthAgent))),
      Promise.all(autresChubs.map((c) => sonderJambe(financementParChub.get(c.id), 1500, healthAgent))),
      sonderJambe(cibles.jambe2, 1500, healthAgent),
      ...clesMoteurs.map((id) => sonderJambe(ciblesMoteurs[id], 1500, healthAgent)),
    ]);
    const moteursAutonomes = Object.fromEntries(clesMoteurs.map((id, i) => [id, sondesMoteurs[i]]));
    const actives = [j1, ...autres, ...financements, j2, ...sondesMoteurs].filter((j) => j.actif);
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
      ...(autresChubs.length ? { chubs: Object.fromEntries(autresChubs.map((c, i) => [c.id, { ...autres[i], ...(financements[i].actif ? { financement: financements[i] } : {}) }])) } : {}),
      ...(clesMoteurs.length > 0 ? { moteursAutonomes } : {}),
      financement: topologie.financement,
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
    cibles,
    ciblesJambe1,
    ciblesParChub,
    ciblesMoteurs,
    relayerApi,
    gererHealthz,
    setDraining: (v = true) => { draining = Boolean(v); },
    close,
  };
}

/** Démarre un serveur HTTP dispatcheur Bi-CHUB autonome (utilisé en dev derrière Angular `ng serve` ou en test). */
export async function demarrerDispatcheurBiChub({
  topologie = null,
  port = null,
  host = null,
  bodyLimit = null,
  silencieux = false,
} = {}) {
  const topo = topologie || chargerTopologie();
  const router = createBiChubRouter(topo, { bodyLimit });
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
    res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Route hors périmètre API du dispatcheur Bi-CHUB.' } }));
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
    console.log(`Dispatcheur Bi-CHUB V${topo.versionPlateforme} (${topo.mode}) sur http://${hostEffectif}:${realPort} → J1:${j1Label} | J2:${topo.jambe2.actif ? topo.jambe2.url : 'off'}${moteursActifs ? ` | Moteurs:${moteursActifs}` : ''}`);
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

const estMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (estMain) {
  const inst = await demarrerDispatcheurBiChub();
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, async () => {
      await inst.close();
      process.exit(0);
    });
  }
}
