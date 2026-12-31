// MOTEUR DE FINANCEMENT F2 — Boîtes d'entrée : pour un hôte qui verse ses lignes au moteur au lieu de brancher ses tables.
import { f_quote } from '../../base-de-donnees/f_names.mjs';
import { f_tablesOf } from '../../base-de-donnees/f_schema.mjs';
import { f_query } from './f_database.mjs';

const F_STAGE_0 = 'F_EXT_0_';

export function f_createIntake({ assembly, names, database, registry: { fail, checks } }) {
  const { buses } = assembly.catalog;
  const entries = new Map(f_tablesOf(assembly).filter((t) => t.role === 'intake').map((t) => [t.bus.slice(F_STAGE_0.length), t]));
  const plugged = new Set(assembly.branches.map((branch) => branch.bus));

  function entryOf(into) {
    const entry = entries.get(into);
    if (!entry) fail('VALIDATION', 'intake.unknown', { field: 'into' }, { into: String(into), entries: [...entries.keys()].join(', ') });
    if (plugged.has(entry.bus)) fail('FORBIDDEN_BY_RULE', 'intake.plugged', { into });
    return entry;
  }

  /** Une ligne versée : ses colonnes sont celles de la prise, sauf le profil, que donne le contexte. */
  function checkRow(into, columns, row, field = 'rows') {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      fail('VALIDATION', 'intake.rows', { field, into });
    }
    const known = new Set(columns.map(([name]) => name));
    for (const column of Object.keys(row)) if (!known.has(column)) fail('VALIDATION', 'intake.column', { into, column });
    const missing = columns.find(([name, , initial]) => initial === undefined && (!Object.hasOwn(row, name) || row[name] === undefined));
    if (missing) fail('VALIDATION', 'intake.missing', { into, column: missing[0] });
  }

  /** Prépare et valide un lot de lignes à verser dans une boîte d'entrée (sans toucher encore à PostgreSQL). */
  function prepareEntry(into, { rows = [], remove = [], replace = false } = {}) {
    const table = entryOf(checks.requiredId('into', into));
    for (const [field, list] of Object.entries({ rows, remove })) if (!Array.isArray(list)) fail('VALIDATION', 'intake.rows', { field });
    const columns = buses[table.bus].columns.filter(([name]) => name !== 'user_id');
    const key = table.key.filter((name) => name !== 'user_id');
    const gone = remove.map((value) => (key.length === 1 && typeof value !== 'object' ? { [key[0]]: value } : value));
    for (const row of rows) checkRow(into, columns, row, 'rows');
    for (const row of gone) checkRow(into, columns.filter(([name]) => key.includes(name)).map(([name, type]) => [name, type]), row, 'remove');
    return { into, table, rows, gone, replace: Boolean(replace), key };
  }

  /** Applique une boîte d'entrée préparée sur une connexion PostgreSQL déjà en transaction. */
  async function applyPrepared(client, userId, { into, table, rows, gone, replace, key }) {
    const typed = table.columns.filter((c) => c.name !== 'user_id');
    const recordset = (list) => `jsonb_to_recordset($2::jsonb) AS x(${list.map((c) => `${f_quote(c.name)} ${c.type}`).join(', ')})`;
    const given = (c) => (c.initial === null ? `x.${f_quote(c.name)}` : `coalesce(x.${f_quote(c.name)}, ${c.initial})`);
    const others = typed.filter((c) => !key.includes(c.name));

    let removed = 0;
    if (replace) {
      removed = (await f_query(client, `DELETE FROM ${names.of(table.name)} WHERE user_id = $1::text`, [userId])).rowCount;
    } else if (gone.length > 0) {
      removed = (await f_query(client, `DELETE FROM ${names.of(table.name)} t USING ${recordset(typed.filter((c) => key.includes(c.name)))}
WHERE t.user_id = $1::text AND (${key.map((name) => `t.${f_quote(name)}`).join(', ')}) = (${key.map((name) => `x.${f_quote(name)}`).join(', ')})`, [userId, JSON.stringify(gone)])).rowCount;
    }
    const conflictSet = others.length
      ? `DO UPDATE SET ${others.map((c) => `${f_quote(c.name)} = EXCLUDED.${f_quote(c.name)}`).join(', ')}`
      : 'DO NOTHING';
    const written = rows.length === 0 ? 0 : (await f_query(client, `INSERT INTO ${names.of(table.name)} (user_id, ${typed.map((c) => f_quote(c.name)).join(', ')})
SELECT $1::text, ${typed.map(given).join(', ')} FROM ${recordset(typed)}
ON CONFLICT (${table.key.map(f_quote).join(', ')}) ${conflictSet}`, [userId, JSON.stringify(rows)])).rowCount;
    return replace ? { into, written, removed, replaced: true } : { into, written, removed };
  }

  /**
   * F_EXT_L_feed — verse des lignes, et en retire (ou remplace tout le cliché du profil si `replace: true`).
   * @param {{ userId: string }} ctx
   * @param {{ into?: string, rows?: Record<string, any>[], remove?: any[], replace?: boolean }} [input]
   */
  async function feed(ctx, { into, rows = [], remove = [], replace = false } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    const prepared = prepareEntry(into, { rows, remove, replace });
    return database.transaction((client) => applyPrepared(client, ctx.userId, prepared));
  }

  /** Valide et applique un lot multi-boîtes sur une connexion déjà en transaction (utilisé par `feedBatch` et `compute`). */
  async function applyBatchOnClient(client, userId, entriesMap) {
    if (!entriesMap || typeof entriesMap !== 'object' || Array.isArray(entriesMap)) {
      fail('VALIDATION', 'intake.batch', { field: 'entries' });
    }
    const preparedList = Object.entries(entriesMap).map(([into, spec]) => {
      if (Array.isArray(spec)) return prepareEntry(into, { rows: spec, replace: true });
      return prepareEntry(into, spec ?? {});
    });
    const out = {};
    for (const prepared of preparedList) {
      out[prepared.into] = await applyPrepared(client, userId, prepared);
    }
    return out;
  }

  /**
   * F_EXT_L_feedBatch — alimente atomiquement plusieurs boîtes d'entrée en une transaction PostgreSQL.
   * @param {{ userId: string }} ctx
   * @param {{ entries?: Record<string, any[] | { rows?: any[], remove?: any[], replace?: boolean }> }} [input]
   */
  async function feedBatch(ctx, { entries: entriesMap } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    return database.transaction(async (client) => ({
      entries: await applyBatchOnClient(client, ctx.userId, entriesMap),
    }));
  }

  /** Noms et schémas des boîtes d'entrée exposées par le contrat du moteur. */
  const intakeContract = () => Object.fromEntries([...entries.entries()].map(([name, table]) => [
    name,
    {
      table: table.name,
      bus: table.bus,
      plugged: plugged.has(table.bus),
      key: table.key.filter((c) => c !== 'user_id'),
      columns: table.columns.filter((c) => c.name !== 'user_id').map((c) => ({ name: c.name, type: c.type, required: c.required })),
    },
  ]));

  return Object.freeze({ feed, feedBatch, applyBatchOnClient, intakeContract });
}
