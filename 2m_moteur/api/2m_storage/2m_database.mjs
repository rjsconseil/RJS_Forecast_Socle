// MOTEUR 2IAM (2M2) — Base PostgreSQL 17 (Partie I · Général) : connexions, transactions, conversions et traduction d'erreurs.
import { _2m_installedVersion } from '../../base-de-donnees/2m_version.mjs';
import { _2M_EngineError } from '../2m_registry/2m_errors.mjs';

const _2m_isoTime = (value) => new Date(value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).toISOString();

/** Analyse un tableau PostgreSQL 1D (`{a,"b,c",NULL}`) sans dépendance externe. */
function _2m_parsePgArray(raw, transform = (v) => v) {
  if (typeof raw !== 'string' || raw.length < 2 || raw[0] !== '{' || raw.at(-1) !== '}') return raw;
  if (raw === '{}') return [];
  const items = [];
  let i = 1;
  const end = raw.length - 1;
  while (i < end) {
    if (raw[i] === '"') {
      let buf = '';
      i += 1;
      while (i < end) {
        if (raw[i] === '\\' && i + 1 < end) {
          buf += raw[i + 1];
          i += 2;
        } else if (raw[i] === '"') {
          i += 1;
          break;
        } else {
          buf += raw[i];
          i += 1;
        }
      }
      items.push(transform(buf));
      if (raw[i] === ',') i += 1;
    } else {
      let start = i;
      while (i < end && raw[i] !== ',') i += 1;
      const token = raw.slice(start, i);
      items.push(token === 'NULL' ? null : transform(token));
      if (raw[i] === ',') i += 1;
    }
  }
  return items;
}

const _2M_PARSERS = new Map([
  [16, (value) => value === 't'],
  ...[20, 21, 23, 700, 701, 1700].map((oid) => [oid, Number]),
  ...[114, 3802].map((oid) => [oid, JSON.parse]),
  [1184, _2m_isoTime],
  [1000, (value) => _2m_parsePgArray(value, (v) => v === 't')],
  ...[1007, 1016].map((oid) => [oid, (value) => _2m_parsePgArray(value, Number)]),
  ...[1009, 1015].map((oid) => [oid, (value) => _2m_parsePgArray(value)]),
]);
const _2M_TYPES = Object.freeze({ getTypeParser: (oid) => _2M_PARSERS.get(oid) ?? ((value) => value) });

/** Exécute une requête SQL avec les conversions typées du moteur. */
export const _2m_query = (client, text, values) => client.query({ text, values, types: _2M_TYPES });

const _2M_CONFLICTS = new Set(['40001', '40P01']);
const _2M_REFUSED_VALUE = /^(22|23502|23514|21000)/;
const _2M_CONNECTION_LOST = /^(08|57P|53300|ECONNRESET$|ECONNREFUSED$|ETIMEDOUT$|EPIPE$|ENOTFOUND$|EHOSTUNREACH$|Connection terminated|Client has encountered|timeout exceeded)/;

/**
 * Gère l'accès transactionnel au schéma PG 17 du moteur avec contrôle de version au premier appel.
 * @param {{ pool: any, schema: string, expectedVersion: () => string, registry: any }} options
 */
export function _2m_createDatabase({ pool, schema, expectedVersion, registry: { fail, refusal } }) {
  let ready = null;

  function translate(cause) {
    if (cause instanceof _2M_EngineError) return cause;
    const { code, constraint } = cause;
    const details = constraint ? { constraint } : {};
    let refused = null;
    if (code === '23505') refused = refusal('UNIQUENESS_VIOLATION', 'storage.unique', details);
    else if (_2M_CONFLICTS.has(code) || code === '23503') refused = refusal('STORAGE_CONFLICT', 'storage.conflict', details);
    else if (_2M_REFUSED_VALUE.test(code ?? '')) refused = refusal('VALIDATION', 'storage.refused', details, { reason: cause.message });
    else if (_2M_CONNECTION_LOST.test(code ?? cause.message ?? '')) refused = refusal('STORAGE_UNAVAILABLE', 'storage.unavailable');
    return refused ? Object.assign(refused, { cause }) : cause;
  }

  async function checkVersion(client) {
    const installed = await _2m_installedVersion(client, schema);
    const expected = expectedVersion();
    if (installed === null) fail('STORAGE_NOT_READY', 'storage.notInstalled', { schema });
    if (installed !== expected) fail('STORAGE_NOT_READY', 'storage.outdated', { schema, installed, expected });
    ready = true;
  }

  async function connect() {
    if (!pool) fail('STORAGE_UNAVAILABLE', 'storage.missing');
    let client;
    try {
      client = await pool.connect();
    } catch (cause) {
      throw Object.assign(refusal('STORAGE_UNAVAILABLE', 'storage.unavailable'), { cause });
    }
    if (ready === true) return client;
    try {
      ready ??= checkVersion(client);
      await ready;
      return client;
    } catch (cause) {
      ready = null;
      client.release();
      throw cause;
    }
  }

  async function transaction(work, { isolation = 'READ COMMITTED', retries = 0, retryOn = _2M_CONFLICTS } = {}) {
    const client = await connect();
    let lost = null;
    try {
      for (let left = retries; ; left -= 1) {
        let end = 'COMMIT';
        try {
          await client.query(`BEGIN ISOLATION LEVEL ${isolation}`);
          const value = await work(client, () => { end = 'ROLLBACK'; });
          await client.query(end);
          return value;
        } catch (cause) {
          await client.query('ROLLBACK').catch((broken) => { lost = broken; });
          if (left <= 0 || lost || !retryOn.has(cause.code)) throw translate(cause);
        }
      }
    } finally {
      client.release(lost ?? undefined);
    }
  }

  return Object.freeze({ transaction });
}
