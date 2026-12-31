// Serveur HTTP Pivot générique pour tout Moteur Autonome hors-jambe (`rjs-moteur-autonome-v1`).
// 100 % agnostique des Jambes 1 & 2 et 100 % agnostique du moteur embarqué (2IAM aujourd'hui, Financement ou tout futur moteur demain) :
//   - Authentification SSO HMAC stateless partagée avec CHUB #1 & CHUB #2 (zéro secret en base, zéro dépendance à SY_users) ;
//   - Même garde d'adresse et d'origine que les CHUB, compte vérifié à l'annuaire (session fermée, administrateur) + propagation AsyncLocalStorage (`cookie`, `authorization`, `userId`, `hop`, `traceId`) ;
//   - Sonde standard `GET /api/health` + `GET /healthz` + `GET /api/moteur/info` ;
//   - Bus CHUB canonique `POST /api/chub/demande` avec enveloppe 100 % ISO et en-têtes `x-rjs-moteur` / `x-rjs-moteur-pivot`.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import {
  AUTH_MODES,
  SESSION_COOKIE,
  authSecret,
  cookieOf,
  createSessions,
} from '../../m_moteur/api/m_services/m_auth.mjs';
import { createRequestGuard } from '../../m_moteur/api/m_services/m_http.mjs';
import { CHUB_HEADER } from '../exploitation/chubs.mjs';
import {
  MoteurAutonomeError,
  SCHEMA_PIVOT_MOTEUR,
  construireEnveloppeChubMoteur,
  traduireErreurHttpMoteur,
  validerDescripteurMoteurAutonome,
} from './contrat-pivot.mjs';

const JSON_HEADERS = Object.freeze({
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
});

const contextePivotHttp = new AsyncLocalStorage();

/** Lit le contexte HTTP courant propagé dans le Pivot (cookie, authorization, userId, hop, traceId). */
export function lireContextePivotHttp() {
  return contextePivotHttp.getStore() ?? null;
}

/** Exécute `fn` dans un contexte HTTP Pivot explicite. */
export function executerDansContextePivotHttp(meta, fn) {
  return contextePivotHttp.run(Object.freeze({
    cookie: meta?.cookie ? String(meta.cookie) : null,
    authorization: meta?.authorization ? String(meta.authorization) : null,
    userId: meta?.userId ? String(meta.userId) : null,
    hop: Math.max(0, Number.parseInt(String(meta?.hop ?? '0'), 10) || 0),
    demande: meta?.demande ? String(meta.demande) : null,
    traceId: meta?.traceId ? String(meta.traceId) : randomUUID(),
  }), fn);
}

function lireJsonCorps(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((res, rej) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        req.destroy();
        rej(new MoteurAutonomeError('BODY_TOO_LARGE', 'Corps de requête trop volumineux.', { status: 413 }));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return res({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return rej(new MoteurAutonomeError('BAD_REQUEST', 'Corps JSON objet attendu.', { status: 400 }));
        }
        return res(parsed);
      } catch {
        return rej(new MoteurAutonomeError('BAD_REQUEST', 'JSON invalide.', { status: 400 }));
      }
    });
    req.on('error', rej);
  });
}

const DROITS_GARDES_MS = 5000;

/**
 * Le compte derrière une session, demandé à l'annuaire des CHUB : une session fermée n'ouvre plus rien ici non plus.
 * `administrateur` : `true`, `false`, ou `null` quand aucun CHUB ne répond (les droits sont alors inconnus).
 */
function creerVerificateurDeCompte(annuaire) {
  const gardes = new Map();
  async function compteDe(userId, hint) {
    const garde = gardes.get(userId);
    if (garde && Date.now() < garde.jusque) return garde.reponse;
    const reponse = await annuaire.find(userId, { hint });
    if (gardes.size >= 4096) gardes.delete(gardes.keys().next().value);
    // Un CHUB muet est redemandé plus vite qu'un compte connu.
    gardes.set(userId, { reponse, jusque: Date.now() + (reponse.found ? DROITS_GARDES_MS : 1000) });
    return reponse;
  }
  return async (session, hint) => {
    const { found, unavailable } = await compteDe(session.userId, hint);
    if (!found) return unavailable.length ? { valide: true, administrateur: null } : { valide: false };
    const compte = found.credential;
    if (!compte || session.issuedAt < compte.sessionsFrom || Object.hasOwn(compte.revokedSessions ?? {}, session.sessionId ?? '')) return { valide: false };
    return { valide: true, administrateur: Boolean(found.chub.keepRoles) && compte.role === 'admin' };
  };
}

/**
 * Démarre un service HTTP autonome autour de n'importe quel descripteur conforme `rjs-moteur-autonome-v1`.
 */
export async function demarrerServiceMoteurAutonome({
  descripteur,
  pool = null,
  pgUrl = null,
  schema = null,
  port = null,
  host = '127.0.0.1',
  authMode = null,
  secret = null,
  gatewayUrl = null,
  getGatewayUrl = null,
  annuaire = null,
  allowedOrigins = [],
  config = {},
  silencieux = false,
} = {}) {
  const check = validerDescripteurMoteurAutonome(descripteur);
  if (!check.ok) {
    throw new Error(`Descripteur moteur autonome invalide : ${check.erreurs.join(' ; ')}`);
  }

  const modeAuth = authMode || (process.env.SOCLE_AUTH === 'required' ? 'required' : 'local');
  if (!AUTH_MODES.includes(modeAuth)) {
    throw new Error(`authMode invalide : ${modeAuth} (attendu : ${AUTH_MODES.join(' | ')})`);
  }

  const sessions = createSessions({
    secret: secret || authSecret({ shared: modeAuth === 'required' }),
  });

  const controlerRequete = createRequestGuard({
    required: modeAuth === 'required',
    env: { ...process.env, SOCLE_ALLOWED_ORIGINS: [process.env.SOCLE_ALLOWED_ORIGINS, ...allowedOrigins].filter(Boolean).join(',') },
  });
  const verifierCompte = annuaire ? creerVerificateurDeCompte(annuaire) : null;

  let gatewayActuel = gatewayUrl || null;
  const resoudreGateway = () => (typeof getGatewayUrl === 'function' ? getGatewayUrl() : gatewayActuel);

  const instance = await descripteur.monter({
    pool,
    pgUrl,
    schema: schema || descripteur.schemaDefaut || null,
    getGatewayUrl: resoudreGateway,
    config,
  });

  let draining = false;
  const enTetesBase = {
    ...JSON_HEADERS,
    'x-rjs-moteur': descripteur.id,
    'x-rjs-moteur-id': descripteur.moteurId,
    'x-rjs-moteur-pivot': SCHEMA_PIVOT_MOTEUR,
  };

  async function resoudreIdentite(req, specDemande) {
    const porteur = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    const token = porteur ?? cookieOf(req.headers.cookie, SESSION_COOKIE);
    const session = token ? sessions.verify(token) : null;
    // Sur le poste (connexion locale), le compte n'est pas contrôlé : son propriétaire peut tout.
    if (session && modeAuth === 'local') return { userId: session.userId, sessionId: session.sessionId, source: 'hmac-cookie', administrateur: true };
    if (session) {
      const compte = verifierCompte ? await verifierCompte(session, req.headers[CHUB_HEADER] ?? null) : { valide: true, administrateur: null };
      if (compte.valide) return { userId: session.userId, sessionId: session.sessionId, source: 'hmac-cookie', administrateur: compte.administrateur };
    }
    if (modeAuth === 'local') {
      const headerUser = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'].trim() : '';
      if (headerUser) return { userId: headerUser, sessionId: null, source: 'local-header', administrateur: true };
      return { userId: 'local-operator', sessionId: null, source: 'local-default', administrateur: true };
    }
    if (specDemande?.publique) return { userId: null, sessionId: null, source: 'public', administrateur: false };
    throw new MoteurAutonomeError('AUTH_REQUIRED', 'Connexion requise pour accéder au moteur autonome.', { status: 401 });
  }

  const server = createServer(async (req, res) => {
    const pathname = String(req.url || '/').split('?')[0];
    const started = performance.now();

    try {
      // 1. Sonde de santé canonique (format compatible dispatcheur Bi-CHUB `/healthz`)
      if ((pathname === '/api/health' || pathname === '/healthz') && (req.method === 'GET' || req.method === 'HEAD')) {
        const sante = await instance.verifierSante();
        const ok = !draining && Boolean(sante?.ok !== false);
        const headers = { ...enTetesBase, ...(draining ? { 'x-socle-draining': '1' } : {}) };
        const body = JSON.stringify({
          status: draining ? 'draining' : (ok ? 'ok' : 'degraded'),
          mode: 'moteur-autonome',
          pivot: SCHEMA_PIVOT_MOTEUR,
          moteur: descripteur.id,
          moteurId: descripteur.moteurId,
          version: instance.version ?? descripteur.version ?? '1.0.0',
          schema: instance.schema ?? descripteur.schemaDefaut ?? null,
          authMode: modeAuth,
          ...sante,
        });
        res.writeHead(ok ? 200 : 503, headers);
        res.end(req.method === 'HEAD' ? undefined : body);
        return;
      }

      // 2. Carte d'identité publique du moteur autonome (0 secret)
      if ((pathname === '/api/moteur/info' || pathname === `/api/moteurs/${descripteur.id}/info`) && req.method === 'GET') {
        const body = JSON.stringify({
          pivot: SCHEMA_PIVOT_MOTEUR,
          id: descripteur.id,
          moteurId: descripteur.moteurId,
          nom: descripteur.nom,
          version: instance.version ?? descripteur.version ?? '1.0.0',
          schema: instance.schema ?? descripteur.schemaDefaut ?? null,
          domaine: descripteur.domaine,
          authMode: modeAuth,
          demandes: Object.keys(descripteur.demandes),
        });
        res.writeHead(200, enTetesBase);
        res.end(body);
        return;
      }

      // 3. Bus CHUB canonique (`POST /api/chub/demande`)
      if (pathname === '/api/chub/demande' && req.method === 'POST') {
        controlerRequete(req);
        const body = await lireJsonCorps(req);
        const demande = typeof body.demande === 'string' ? body.demande.trim() : '';
        if (!demande) {
          throw new MoteurAutonomeError('VALIDATION_ERROR', 'Le champ "demande" est obligatoire.', { status: 400 });
        }
        const spec = descripteur.demandes[demande];
        if (!spec) {
          throw new MoteurAutonomeError(
            'NOT_FOUND',
            `Demande "${demande}" non prise en charge par le moteur autonome "${descripteur.id}".`,
            { status: 404 },
          );
        }

        const identite = await resoudreIdentite(req, spec);
        const hopHeader = Number.parseInt(String(req.headers['x-rjs-2iam-hop'] ?? req.headers['x-rjs-moteur-hop'] ?? '0'), 10) || 0;
        if (typeof spec.maxHops === 'number' && hopHeader >= spec.maxHops) {
          throw new MoteurAutonomeError(
            'FORBIDDEN_BY_RULE',
            `Anti-boucle moteur autonome "${descripteur.id}" : saut récursif bloqué (hop=${hopHeader} >= ${spec.maxHops}).`,
            { status: 422 },
          );
        }

        const entree = (body.entree && typeof body.entree === 'object') ? body.entree : {};
        const traceId = String(req.headers['x-trace-id'] || randomUUID());
        const metaHttp = {
          cookie: req.headers.cookie ? String(req.headers.cookie) : null,
          authorization: req.headers.authorization ? String(req.headers.authorization) : null,
          userId: identite.userId,
          hop: hopHeader,
          demande,
          traceId,
        };

        const resultat = await executerDansContextePivotHttp(metaHttp, () =>
          instance.executerDemande(demande, entree, {
            userId: identite.userId,
            sessionId: identite.sessionId,
            authSource: identite.source,
            administrateur: identite.administrateur,
            http: metaHttp,
          }),
        );

        const dureeMs = Math.max(0, Math.round(performance.now() - started));
        const enveloppe = construireEnveloppeChubMoteur({
          demande,
          domaine: descripteur.domaine,
          acteur: descripteur.moteurId,
          effet: spec.effet,
          donnees: resultat?.donnees ?? resultat,
          moteurId: descripteur.moteurId,
          dureeMs,
          ecritureEffective: Boolean(resultat?.ecritureEffective ?? (spec.effet === 'mutation')),
          pilotageExtra: resultat?.pilotage ?? {},
        });
        const statusCode = Number(resultat?.status) || 200;
        res.writeHead(statusCode, enTetesBase);
        res.end(JSON.stringify(enveloppe));
        return;
      }

      res.writeHead(404, enTetesBase);
      res.end(JSON.stringify({
        error: { code: 'NOT_FOUND', message: `Route "${req.method} ${pathname}" inconnue sur le moteur autonome "${descripteur.id}".` },
      }));
    } catch (err) {
      const e = traduireErreurHttpMoteur(err);
      if (e.status >= 500) console.error(`[moteur ${descripteur.id}] ${err?.stack ?? err}`);
      if (!res.headersSent) {
        res.writeHead(e.status, enTetesBase);
        res.end(JSON.stringify({ error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) } }));
      } else {
        res.end();
      }
    }
  });

  server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
  server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
  server.requestTimeout = Number(process.env.SOCLE_REQUEST_TIMEOUT_MS) || 60000;

  const portCible = port ?? descripteur.portDefaut;
  await new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(portCible, host, () => res());
  });
  const addr = server.address();
  const realPort = typeof addr === 'object' && addr ? addr.port : portCible;
  const url = `http://${host}:${realPort}`;

  if (!silencieux) {
    console.log(
      `Moteur Autonome [${descripteur.id}] (${descripteur.moteurId} v${instance.version ?? '1.0.0'}) sur ${url} `
      + `(schéma: "${instance.schema ?? 'sans-base'}", auth: ${modeAuth}, ${Object.keys(descripteur.demandes).length} demandes CHUB, hors-jambe)`,
    );
  }

  return {
    id: descripteur.id,
    moteurId: descripteur.moteurId,
    server,
    instance,
    port: realPort,
    host,
    url,
    setGatewayUrl: (nouvelleUrl) => { gatewayActuel = nouvelleUrl; },
    setDraining: (v = true) => { draining = Boolean(v); },
    close: async () => {
      draining = true;
      await new Promise((res) => server.close(() => res()));
      if (typeof instance.fermer === 'function') await instance.fermer().catch(() => {});
    },
  };
}
