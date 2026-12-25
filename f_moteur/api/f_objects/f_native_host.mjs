// MOTEUR DE FINANCEMENT F3 — Hôte natif : il tient les objets dans la base du moteur, quand aucun hôte n'est branché (F_EXT_C_host).
//
// Les organes travaillent d'une traite : ils demandent un objet ou une lecture, et l'ont tout de suite. Ici, tout vient de la base. Un
// travail qui demande ce qui n'est pas encore là s'interrompt ; l'hôte va le chercher, puis reprend le travail depuis le début, avec la
// même heure et les mêmes identifiants. Ce qui est chargé reste chargé : chaque reprise va plus loin que la précédente.
//
// Une écriture attend la fin du travail. Si une lecture calculée en dépend, ce qui est écrit jusque-là part d'abord dans la base ; la
// reprise récrit la même chose, et seules les différences partiront ensuite. Tout tient dans une transaction, une commande à la fois par
// profil.
//
// L'état d'un travail (`view` et `tx` sont le même objet) : { client, userId, day, now, writable, writes }.
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { f_initialValue } from '../../shared/f_fields.mjs';
import { f_query } from '../f_storage/f_database.mjs';

const F_MAX_ROUNDS = 200;
const F_RECEIPT_DAYS = 30;
/** Au-delà de ces demandes séparées sur un même champ, tous les objets du genre sont chargés d'un coup. */
const F_PIECEMEAL = { id: 8, other: 2 };
/** Deux lectures simultanées peuvent vouloir garder les mêmes résultats : la seconde recommence, et les trouve gardés. */
const F_READ_RETRY = new Set(['40001', '40P01', '23505']);

class F_Interruption extends Error {}

function f_canonical(value) {
  if (Array.isArray(value)) return `[${value.map(f_canonical).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  return `{${Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${f_canonical(value[key])}`).join(',')}}`;
}
const f_contentHash = (content) => createHash('sha256').update(f_canonical(content)).digest('hex');

const f_defined = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

export function f_createNativeHost({ registry: { fail, vocabulary }, storage: { database, names, rows }, kinds, today }) {
  const sql = names.sql;

  // ---------- le travail et ses reprises ----------

  /** @returns {any} */
  const open = (client, userId, writable) => ({
    client, userId, writable, day: today(), now: new Date().toISOString(),
    loaded: new Map(), asked: new Map(), ids: [],
    originals: new Map(Object.keys(kinds).map((kind) => [kind, new Map()])),
    stored: new Map(),
  });
  /** Ce qu'une reprise oublie : tout ce que le travail a écrit, puisqu'il va le récrire. */
  const rewind = (session) => Object.assign(session, { missing: null, changes: new Map(), indexes: new Map(), writes: 0, created: [], updated: new Set() });

  /**
   * Une donnée que le travail attend : rendue si elle est chargée, sinon le travail s'interrompt le temps d'aller la chercher.
   * Un branchement de l'hôte (F_EXT_C_targets…) peut s'en servir pour ses propres données.
   * @param {any} session
   * @param {string} key nom de la donnée, unique dans le travail
   * @param {(session: any) => Promise<any>} load
   * @param {{ afterWrites?: boolean }} [options] `afterWrites` : elle dépend de ce que le travail vient d'écrire
   */
  function need(session, key, load, { afterWrites = false } = {}) {
    const name = afterWrites && session.writes ? `${key} @${session.writes}` : key;
    if (!session.loaded.has(name)) {
      session.missing ??= { name, load, afterWrites };
      throw new F_Interruption(name);
    }
    return session.loaded.get(name);
  }

  async function run(session, work) {
    for (let round = 0; round < F_MAX_ROUNDS; round += 1) {
      rewind(session);
      let value;
      let stopped = null;
      try {
        value = work(session, session.userId);
      } catch (cause) {
        stopped = cause;
      }
      // Une donnée manque : ce que le travail a rendu, ou le refus qu'il a lancé sans elle, ne compte pas.
      if (session.missing) {
        const { name, load, afterWrites } = session.missing;
        if (afterWrites) await flush(session);
        session.loaded.set(name, await load(session));
      } else if (stopped) throw stopped;
      else if (typeof value?.then === 'function') throw new Error('Un travail du moteur ne rend pas de promesse : il doit finir d’une traite.');
      else return value;
    }
    throw new Error(`Un travail du moteur a été repris ${F_MAX_ROUNDS} fois sans finir : une donnée n’est jamais la même d’une reprise à l’autre.`);
  }

  // ---------- les objets ----------

  /** Range un objet lu. Le travail garde la première version qu'il a vue, et ne relit jamais ce qu'il a créé lui-même. */
  function keep(session, object) {
    if (session.stored.has(object.id) || session.ids.includes(object.id)) return;
    session.stored.set(object.id, Object.freeze(object));
    session.originals.get(object.kind).set(object.id, object);
    session.indexes.clear();
  }

  function needObjects(session, kind, field, value) {
    const everything = `${kind} *`;
    const some = `${kind}.${field} = ${JSON.stringify(value)}`;
    if (session.loaded.has(everything) || (field && session.loaded.has(some))) return;
    const asked = session.asked.get(`${kind}.${field}`) ?? 0;
    const whole = !field || asked >= (F_PIECEMEAL[field] ?? F_PIECEMEAL.other);
    need(session, whole ? everything : some, async () => {
      session.asked.set(`${kind}.${field}`, asked + 1);
      for (const object of await rows.load(session.client, session.userId, kind, whole ? undefined : { field, value })) keep(session, object);
    });
  }

  /** Objets d'un genre dans leur état du moment, rangés par valeur d'un champ. */
  function indexOf(session, kind, field) {
    const key = `${kind}.${field}`;
    if (!session.indexes.has(key)) {
      const index = new Map();
      const add = (object) => (index.get(object[field]) ?? index.set(object[field], []).get(object[field])).push(object);
      for (const [id, object] of session.originals.get(kind)) add(session.changes.get(id) ?? object);
      for (const id of session.created) if (session.changes.get(id).kind === kind) add(session.changes.get(id));
      session.indexes.set(key, index);
    }
    return session.indexes.get(key);
  }

  function get(session, kind, id) {
    if (typeof id !== 'string') return null;
    const changed = session.changes.get(id);
    if (changed) return changed.kind === kind ? changed : null;
    if (!session.originals.get(kind).has(id)) needObjects(session, kind, 'id', id);
    return session.originals.get(kind).get(id) ?? null;
  }

  function by(session, kind, field, value) {
    needObjects(session, kind, field, value);
    return [...(indexOf(session, kind, field).get(value) ?? [])];
  }

  function list(session, kind, predicate = () => true) {
    needObjects(session, kind);
    return [...indexOf(session, kind, 'kind').values()].flat().filter(predicate);
  }

  function change(session, object) {
    if (!session.writable) throw new Error('Écriture pendant une lecture : passer par une commande du moteur.');
    session.changes.set(object.id, Object.freeze(object));
    session.indexes.clear();
    session.writes += 1;
    return object;
  }

  /** Champs d'un objet nouveau : ceux que la fiche connaît, avec leur valeur d'origine quand rien n'est donné. */
  function complete(kind, given) {
    const valuesOf = (fields, values) => Object.fromEntries(fields.map((field) => [field.name, values[field.name] ?? f_initialValue(field, vocabulary)]));
    const details = Object.entries(kinds[kind].details).map(([name, detail]) => [name, detail.shape === 'map' ? { ...given[name] } : given[name] ? valuesOf(detail.fields, given[name]) : null]);
    return { ...valuesOf(kinds[kind].fields, given), ...Object.fromEntries(details) };
  }

  function create(session, kind, fields) {
    const id = session.ids[session.created.length] ??= `${kinds[kind].prefix}_${randomUUID()}`;
    session.created.push(id);
    return change(session, { id, kind, userId: session.userId, revision: 1, createdAt: session.now, updatedAt: session.now, ...complete(kind, fields) });
  }

  function update(session, { kind, id }, patch, { keepRevision = false } = {}) {
    const object = get(session, kind, id);
    if (!session.created.includes(id)) session.updated.add(id);
    return change(session, { ...object, ...f_defined(patch), revision: object.revision + (keepRevision ? 0 : 1), updatedAt: session.now });
  }

  /** Envoie à la base ce que le travail a écrit et qu'elle ne porte pas encore. */
  async function flush(session) {
    const changes = [...session.changes.values()].map((object) => ({ object, previous: session.stored.get(object.id) ?? null })).filter(({ object, previous }) => !isDeepStrictEqual(object, previous));
    const conflict = await rows.save(session.client, changes);
    if (conflict) fail('STALE_VERSION', 'object.stale', { id: conflict });
    for (const { object } of changes) session.stored.set(object.id, object);
  }

  // ---------- lire et commander ----------

  function userIdOf(ctx) {
    if (typeof ctx?.userId !== 'string' || !ctx.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    return ctx.userId;
  }

  const read = async (ctx, work) => {
    const userId = userIdOf(ctx);
    return database.transaction((client) => run(open(client, userId, false), work), { isolation: 'REPEATABLE READ', retries: 3, retryOn: F_READ_RETRY });
  };

  /** Reçu d'une création déjà faite sous cette clé ; le même contenu rend le même résultat, un autre est refusé. */
  async function replay(client, userId, action, { requestKey, contentHash }) {
    const { rows: [receipt] } = await f_query(client, sql('SELECT r.action, r.content_hash, r.result FROM "F_receipts" r WHERE (r.user_id, r.request_key) = ($1::text, $2::text)'), [userId, requestKey]);
    if (!receipt) return null;
    if (receipt.action !== action || receipt.content_hash !== contentHash) fail('IDEMPOTENCY_CONFLICT', 'object.requestKeyReused', { requestKey, action: receipt.action });
    return { ...receipt.result, replayed: true };
  }

  const F_SIGN_SQL = sql(`WITH receipt AS (
  INSERT INTO "F_receipts" (user_id, request_key, action, content_hash, result) SELECT $1::text, $3::text, $2::text, $4::text, $5::jsonb WHERE $3::text IS NOT NULL
), expired AS (
  DELETE FROM "F_receipts" r WHERE r.user_id = $1::text AND r.created_at < now() - make_interval(days => ${F_RECEIPT_DAYS})
)
INSERT INTO "F_journal" (user_id, action, request_key, created, updated) VALUES ($1::text, $2::text, $3::text, $6::text[], $7::text[])`);

  async function command(action, ctx, input, work, { creation = false } = {}) {
    const userId = userIdOf(ctx);
    const { requestKey, ...content } = input ?? {};
    if (creation && (typeof requestKey !== 'string' || requestKey.length < 8 || requestKey.length > 200)) fail('VALIDATION', 'object.requestKey', { field: 'requestKey' });
    const request = creation ? { requestKey, contentHash: f_contentHash(content) } : null;
    return database.transaction(async (client, abandon) => {
      await f_query(client, 'SELECT pg_advisory_xact_lock(hashtext($1))', [`F_ENGINE:${names.schema}:${userId}`]);
      const replayed = request && await replay(client, userId, action, request);
      if (replayed) return replayed;
      const session = open(client, userId, true);
      const value = await run(session, work);
      if (value === null) {
        abandon();
        return { written: false };
      }
      await flush(session);
      await f_query(client, F_SIGN_SQL, [userId, action, request?.requestKey ?? null, request?.contentHash ?? null, JSON.stringify(value), session.created, [...session.updated]]);
      return creation ? { ...value, replayed: false } : { ...value, written: true };
    }, { retries: 2 });
  }

  return Object.freeze({
    read, command, need, get, by, list, create, update, today,
    viewOf: (session) => session,
    userOf: (session) => session.userId,
  });
}
