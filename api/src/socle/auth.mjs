// Authentification — outils techniques du socle, sans règle métier : mots de passe hachés (scrypt salé, comparaison en
// temps constant), jetons de session signés (HMAC-SHA256, vérifiés sans lire la base : plusieurs serveurs partagent le
// même secret), limitation des essais de connexion. Les comptes eux-mêmes sont des objets du module users.
//
// Modes (SOCLE_AUTH) :
// - `local` (défaut, poste de travail) : le user vient du jeton s'il y en a un, sinon de l'en-tête `x-user-id`
//   (choix du profil sur le poste, comme avant) ;
// - `required` (site en ligne) : seul un jeton valide donne un user ; l'en-tête est ignoré.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { promisify } from 'node:util';
import { fail } from './errors.mjs';

export const AUTH_MODES = ['local', 'required'];
export const SESSION_COOKIE = 'rjs_session';
/** Longueur minimale d'un mot de passe [P]. */
export const PASSWORD_MIN = 10;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 };
const b64 = (buf) => Buffer.from(buf).toString('base64url');

/** Identifiant de connexion : une adresse e-mail, en minuscules. */
export function normalizeLogin(value) {
  const login = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login) || login.length > 200) fail('VALIDATION', 'Adresse e-mail invalide.', { field: 'email' });
  return login;
}

export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > 200) {
    fail('VALIDATION', `Le mot de passe doit compter au moins ${PASSWORD_MIN} caractères.`, { field: 'password' });
  }
  return password;
}

// scrypt asynchrone : le calcul (environ 50 ms) tourne dans le pool de libuv, sans bloquer les autres requêtes.
const scryptAsync = promisify(scrypt);

/** Empreinte d'un mot de passe : scrypt salé ; seul ce résultat est enregistré. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(checkPassword(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return { algo: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, salt: b64(salt), hash: b64(hash) };
}

/** Vrai si le mot de passe correspond à l'empreinte (comparaison en temps constant). */
export async function verifyPassword(password, record) {
  if (typeof password !== 'string' || !record?.hash) return false;
  const expected = Buffer.from(record.hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(record.salt, 'base64url'), expected.length, { N: record.N, r: record.r, p: record.p });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Empreinte factice : un identifiant inconnu coûte le même temps qu'un mot de passe faux (calculée une fois). */
let decoy;
export const verifyDecoy = async (password) => {
  decoy ??= hashPassword('leurre-de-comparaison');
  await verifyPassword(String(password ?? ''), await decoy);
  return false;
};

/**
 * Secret de signature des jetons : `SOCLE_AUTH_SECRET` (obligatoire dès que plusieurs serveurs tournent), sinon un
 * secret tiré au hasard et gardé à côté de la base (`<base>.auth-secret`, lisible du seul propriétaire).
 */
export function authSecret(dataFile, { shared = false } = {}) {
  if (process.env.SOCLE_AUTH_SECRET) {
    if (process.env.SOCLE_AUTH_SECRET.length < 32) throw new Error('SOCLE_AUTH_SECRET trop court : 32 caractères au moins (par exemple `openssl rand -base64 32`).');
    return process.env.SOCLE_AUTH_SECRET;
  }
  // Plusieurs serveurs sur une même base (PostgreSQL) : un secret tiré par serveur ferait refuser à chacun les jetons
  // des autres. Le secret commun est donc exigé, au démarrage.
  if (shared) throw new Error('Connexion exigée avec une base partagée (PostgreSQL) : fixer SOCLE_AUTH_SECRET, le même pour tous les serveurs.');
  const file = `${dataFile.replace(/\.(json|sqlite)$/, '')}.auth-secret`;
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  mkdirSync(dirname(file), { recursive: true });
  const secret = b64(randomBytes(32));
  writeFileSync(file, secret + '\n', { mode: 0o600 });
  return secret;
}

/** Jetons de session : `<charge>.<signature>`, la charge portant le user, l'émission et l'expiration. */
export function createSessions({
  secret,
  previousSecret = process.env.SOCLE_AUTH_SECRET_PREVIOUS || null,
  ttlHours = Number(process.env.SOCLE_SESSION_HOURS) || 24 * 14,
}) {
  const signWith = (key, payload) => b64(createHmac('sha256', key).update(payload).digest());
  const sign = (payload) => signWith(secret, payload);
  const verifyKeys = [secret, ...(previousSecret && previousSecret.length >= 32 && previousSecret !== secret ? [previousSecret] : [])];
  const validSig = (payload, signature) => {
    const given = Buffer.from(signature);
    return verifyKeys.some((key) => {
      const expected = Buffer.from(signWith(key, payload));
      return expected.length === given.length && timingSafeEqual(expected, given);
    });
  };
  return {
    ttlSeconds: ttlHours * 3600,
    issue(userId, now = Date.now()) {
      // `sid` : identifiant de la session, révocable seul (« se déconnecter » sur cet appareil).
      const payload = b64(JSON.stringify({ u: userId, sid: b64(randomBytes(12)), iat: now, exp: now + ttlHours * 3600 * 1000 }));
      return `${payload}.${sign(payload)}`;
    },
    /** `{ userId, sessionId, issuedAt, expiresAt }` pour un jeton intègre et non expiré ; sinon `null`. */
    verify(token, now = Date.now()) {
      if (typeof token !== 'string') return null;
      const [payload, signature] = token.split('.');
      if (!payload || !signature) return null;
      if (!validSig(payload, signature)) return null;
      try {
        const { u, sid, iat, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return typeof u === 'string' && exp > now ? { userId: u, sessionId: typeof sid === 'string' ? sid : null, issuedAt: iat, expiresAt: exp } : null;
      } catch {
        return null;
      }
    },
  };
}

/**
 * Limitation des essais de connexion : au plus `max` échecs par clé (identifiant, adresse) sur une fenêtre glissante.
 * Les compteurs vivent dans `store` : la mémoire du serveur par défaut (un seul serveur, SQLite), ou la base partagée
 * (PostgreSQL : `engine.throttle…`) pour que plusieurs serveurs comptent ensemble. Les entrées échues sont purgées.
 */
export function createThrottle({ max = 8, windowMs = 15 * 60 * 1000, store = memoryThrottleStore() } = {}) {
  return {
    async check(keys, now = Date.now()) {
      for (const key of keys) {
        if ((await store.count(key, now - windowMs)) >= max) fail('AUTH_THROTTLED', 'Trop d’essais de connexion : réessayez dans quelques minutes.', { retryAfterSeconds: Math.ceil(windowMs / 1000) });
      }
    },
    async failed(keys, now = Date.now()) { await store.add(keys, now, now - windowMs); },
    async succeeded(keys) { await store.clear(keys); },
  };
}

/** Compteurs d'échecs en mémoire, purgés à chaque échec (aucune clé ne reste au-delà de la fenêtre). */
export function memoryThrottleStore() {
  const failures = new Map();
  return {
    failures,
    count: (key, since) => (failures.get(key) ?? []).filter((t) => t > since).length,
    add(keys, now, since) {
      for (const key of keys) failures.set(key, [...(failures.get(key) ?? []).filter((t) => t > since), now]);
      for (const [key, times] of failures) if (!times.some((t) => t > since)) failures.delete(key);
    },
    clear(keys) { for (const key of keys) failures.delete(key); },
  };
}

const isLoopback = (addr) => addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';

/**
 * Adresse du client : celle de la connexion, ou, derrière un proxy de confiance (serveur du site sur le poste, ou
 * `SOCLE_TRUST_PROXY=1` derrière un proxy d'hébergement), l'adresse client extraite de `X-Forwarded-For`.
 * `SOCLE_TRUSTED_HOPS` (entier >= 1, défaut 1) indique le nombre de proxies de confiance en chaîne (ex. 2 derrière
 * Caddy/nginx → site-server.mjs → API) ; les sauts loopback locaux ajoutés par site-server.mjs en bout de chaîne
 * sont également ignorés lorsque plusieurs adresses sont présentes.
 */
export function clientAddress(req, env = process.env) {
  const remote = String(req.socket?.remoteAddress ?? '');
  const loopback = isLoopback(remote);
  const forwarded = String(req.headers?.['x-forwarded-for'] ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  if (forwarded.length && (loopback || env.SOCLE_TRUST_PROXY === '1')) {
    const rawHops = Number(env.SOCLE_TRUSTED_HOPS);
    if (Number.isInteger(rawHops) && rawHops >= 1) {
      return forwarded[Math.max(0, forwarded.length - rawHops)];
    }
    // En double proxy local (Caddy/nginx → site-server.mjs → API), site-server.mjs peut ajouter 127.0.0.1/::1 en fin.
    let end = forwarded.length - 1;
    while (end > 0 && isLoopback(forwarded[end])) end -= 1;
    return forwarded[end];
  }
  return remote;
}

/** Lit un cookie d'un en-tête `Cookie`. */
export function cookieOf(header, name) {
  for (const part of String(header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) {
      try {
        return decodeURIComponent(v.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}
