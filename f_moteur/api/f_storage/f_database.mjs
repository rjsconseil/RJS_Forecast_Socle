// MOTEUR DE FINANCEMENT F2 — Base : connexions, transactions, conversion des valeurs et des refus de PostgreSQL.
// Le moteur reçoit ses connexions (`pool`, au format de `pg`) ; il n'en ouvre aucune, et ne change aucun réglage de la bibliothèque.
import { f_installedVersion } from '../../base-de-donnees/f_version.mjs';

const f_isoTime = (value) => new Date(value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00')).toISOString();

/** Valeurs rendues au moteur, par type PostgreSQL ; le reste (textes, dates AAAA-MM-JJ) est gardé tel quel. */
const F_PARSERS = new Map([
  [16, (value) => value === 't'],
  ...[20, 21, 23, 700, 701, 1700].map((oid) => [oid, Number]),
  ...[114, 3802].map((oid) => [oid, JSON.parse]),
  [1184, f_isoTime],
]);
const F_TYPES = Object.freeze({ getTypeParser: (oid) => F_PARSERS.get(oid) ?? ((value) => value) });

/** Lance une requête avec les conversions du moteur. Sans `values`, `text` peut réunir plusieurs instructions en un aller-retour. */
export const f_query = (client, text, values) => client.query({ text, values, types: F_TYPES });

const F_CONFLICTS = new Set(['40001', '40P01']);
const F_REFUSED_VALUE = /^(22|23502|23514|21000)/;
const F_CONNECTION_LOST = /^(08|57P|53300|E[A-Z]+$|Connection terminated|Client has encountered|timeout exceeded)/;

/**
 * @param {{ pool: any, schema: string, expectedVersion: () => string, registry: any }} options
 */
export function f_createDatabase({ pool, schema, expectedVersion, registry: { fail, refusal } }) {
  let ready = null;

  /** Refus de PostgreSQL → refus du moteur. Une erreur que rien n'explique reste telle quelle : c'est un défaut, pas un refus. */
  function translated(cause) {
    const { code, constraint } = cause;
    const details = constraint ? { constraint } : {};
    let refused = null;
    if (code === '23505') refused = refusal('UNIQUENESS_VIOLATION', 'storage.unique', details);
    else if (F_CONFLICTS.has(code) || code === '23503') refused = refusal('STORAGE_CONFLICT', 'storage.conflict', details);
    else if (F_REFUSED_VALUE.test(code)) refused = refusal('VALIDATION', 'storage.refused', details, { reason: cause.message });
    else if (F_CONNECTION_LOST.test(code ?? cause.message)) refused = refusal('STORAGE_UNAVAILABLE', 'storage.unavailable');
    return refused ? Object.assign(refused, { cause }) : cause;
  }

  /** Une fois par serveur : la base porte-t-elle la version que ce code attend ? */
  async function checkVersion(client) {
    const [installed, expected] = [await f_installedVersion(client, schema), expectedVersion()];
    if (installed === null) fail('STORAGE_NOT_READY', 'storage.notInstalled', { schema });
    if (installed !== expected) fail('STORAGE_NOT_READY', 'storage.outdated', { schema, installed, expected });
  }

  async function connect() {
    if (!pool) fail('STORAGE_UNAVAILABLE', 'storage.missing');
    let client;
    try {
      client = await pool.connect();
    } catch (cause) {
      throw Object.assign(refusal('STORAGE_UNAVAILABLE', 'storage.unavailable'), { cause });
    }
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

  /**
   * Un travail dans une transaction : `work(client, abandon)`. Appeler `abandon()` défait les écritures, et la valeur est rendue quand même.
   * `retries` : nombre de nouvelles tentatives quand une autre écriture a pris les mêmes lignes au même moment.
   * @param {(client: any, abandon: () => void) => Promise<any>} work
   * @param {{ isolation?: string, retries?: number, retryOn?: Set<string> }} [options]
   */
  async function transaction(work, { isolation = 'READ COMMITTED', retries = 0, retryOn = F_CONFLICTS } = {}) {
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
          if (left <= 0 || lost || !retryOn.has(cause.code)) throw translated(cause);
        }
      }
    } finally {
      client.release(lost ?? undefined);
    }
  }

  return Object.freeze({ transaction });
}
