// Client Node générique du bus CHUB (Central HUB — Enveloppe JS Moteur N-1, 100 % agnostique produit).
// Utilisé par les scripts d'exploitation, les jeux d'essai, la certification, les contrats et les tests HTTP
// afin que 100 % des échanges HTTP passent par les 3 transports CHUB (/api/chub/demande, /flux, /telecharger).
import { CHUB_CONTEXTE_CLES_AUTORISEES } from './m_chub_bus.mjs';

function compilerCatalogue(catalogue) {
  const routes = [];
  for (const entry of catalogue) {
    if (entry.parametresFixes) continue;
    const keys = [];
    const re = new RegExp(`^${entry.route.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)'))}$`);
    const staticSegments = entry.route.split('/').filter((s) => s && !s.startsWith(':')).length;
    routes.push({ entry, re, keys, staticSegments });
  }
  routes.sort((a, b) => b.staticSegments - a.staticSegments || a.keys.length - b.keys.length);
  return routes;
}

function extraireCookie(res) {
  const raw = res.headers.get('set-cookie');
  return raw ? raw.split(';')[0] : null;
}

function estRouteCiblageAdmin(path) {
  return path.startsWith('/api/om/') || path === '/api/admin/journal';
}

/**
 * Construit un client HTTP CHUB contre une base URL donnée (`http://127.0.0.1:PORT`).
 * @param {{ base: string, catalogue: readonly any[], headers?: Record<string, string> }} options
 */
export function createChubClient({ base, catalogue = [], headers: defaultHeaders = {} }) {
  const compiled = compilerCatalogue(catalogue);
  const baseClean = String(base).replace(/\/+$/, '');

  function resoudreRoute(method, pathWithQuery, rawBody = undefined, extraTargetUserId = undefined) {
    const m = String(method || 'GET').toUpperCase();
    const url = new URL(pathWithQuery, 'http://chub.local');
    const path = url.pathname;
    let found = null;
    for (const item of compiled) {
      if (item.entry.methode !== m) continue;
      const match = item.re.exec(path);
      if (match) {
        found = { item, match };
        break;
      }
    }
    if (!found) {
      throw new Error(`CHUB client : aucune demande catalogue ne correspond à ${m} ${path}.`);
    }
    const { item, match } = found;
    /** @type {Record<string, any>} */
    const entree = {};
    /** @type {Record<string, any>} */
    const contexte = {};

    item.keys.forEach((k, i) => {
      const val = decodeURIComponent(match[i + 1]);
      const champ = item.entry.aliasParams?.[k] ?? k;
      entree[champ] = val;
    });

    for (const [k, v] of url.searchParams.entries()) {
      if (k === 'userId' && estRouteCiblageAdmin(path)) {
        contexte.targetUserId = v;
      } else if (CHUB_CONTEXTE_CLES_AUTORISEES.has(k)) {
        contexte[k] = v;
      } else {
        entree[k] = v;
      }
    }

    if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
      for (const [k, v] of Object.entries(rawBody)) {
        if (v === undefined) continue;
        if (CHUB_CONTEXTE_CLES_AUTORISEES.has(k)) contexte[k] = v;
        else entree[k] = v;
      }
    }

    if (extraTargetUserId !== undefined) contexte.targetUserId = extraTargetUserId;

    return { entry: item.entry, entree, contexte };
  }

  async function demande(code, { entree = {}, contexte = {}, headers = {}, cookie = null, userId = null } = {}) {
    /** @type {Record<string, string>} */
    const reqHeaders = {
      'content-type': 'application/json',
      origin: baseClean,
      ...defaultHeaders,
      ...headers,
    };
    if (cookie) reqHeaders.cookie = cookie;
    if (userId) reqHeaders['x-user-id'] = userId;
    /** @type {Record<string, any>} */
    const payload = { demande: code };
    if (entree && Object.keys(entree).length > 0) payload.entree = entree;
    if (contexte && Object.keys(contexte).length > 0) payload.contexte = contexte;
    const res = await fetch(`${baseClean}/api/chub/demande`, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    const estEnveloppe = Boolean(parsed && typeof parsed === 'object' && parsed.protocole && Object.hasOwn(parsed, 'donnees'));
    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      cookie: extraireCookie(res),
      setCookie: res.headers.get('set-cookie'),
      enveloppe: estEnveloppe ? parsed : null,
      donnees: estEnveloppe ? parsed.donnees : null,
      body: estEnveloppe ? parsed.donnees : parsed,
    };
  }

  async function telecharger(code, { entree = {}, contexte = {}, headers = {}, cookie = null, userId = null } = {}) {
    /** @type {Record<string, string>} */
    const reqHeaders = {
      'content-type': 'application/json',
      origin: baseClean,
      ...defaultHeaders,
      ...headers,
    };
    if (cookie) reqHeaders.cookie = cookie;
    if (userId) reqHeaders['x-user-id'] = userId;
    /** @type {Record<string, any>} */
    const payload = { demande: code };
    if (entree && Object.keys(entree).length > 0) payload.entree = entree;
    if (contexte && Object.keys(contexte).length > 0) payload.contexte = contexte;
    const res = await fetch(`${baseClean}/api/chub/telecharger`, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify(payload),
    });
    const buffer = Buffer.from(await res.arrayBuffer());
    const text = buffer.toString('utf8');
    let parsed = null;
    if (!res.ok) {
      try { parsed = text ? JSON.parse(text) : null; } catch { parsed = null; }
    }
    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      cookie: extraireCookie(res),
      buffer,
      text,
      body: parsed ?? text,
    };
  }

  async function appelerRoute(method, pathWithQuery, { body = undefined, headers = {}, cookie = null, userId = null, targetUserId = undefined } = {}) {
    const { entry, entree, contexte } = resoudreRoute(method, pathWithQuery, body, targetUserId);
    if (entry.transport === 'telechargement') {
      return telecharger(entry.demande, { entree, contexte, headers, cookie, userId });
    }
    return demande(entry.demande, { entree, contexte, headers, cookie, userId });
  }

  return { demande, telecharger, resoudreRoute, appelerRoute };
}
