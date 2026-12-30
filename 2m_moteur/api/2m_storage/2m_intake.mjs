// MOTEUR 2IAM (2M2) — Boîtes d'entrée (`intake`) : permet à un hôte de verser ses lignes JSON sans brancher ses tables PG.
import { _2m_quote } from '../../base-de-donnees/2m_names.mjs';
import { _2m_tablesOf } from '../../base-de-donnees/2m_schema.mjs';
import { _2m_query } from './2m_database.mjs';

const _2M_STAGE_0 = '2M_EXT_0_';

export function _2m_createIntake({ assembly, names, database, registry: { fail, checks } }) {
  const { buses } = assembly.catalog;
  const entries = new Map(
    _2m_tablesOf(assembly)
      .filter((t) => t.role === 'intake')
      .map((t) => [t.bus.slice(_2M_STAGE_0.length), t]),
  );
  const plugged = new Set(assembly.branches.map((branch) => branch.bus));

  function entryOf(into) {
    const entry = entries.get(into);
    if (!entry) {
      fail('VALIDATION', 'intake.unknown', { field: 'into' }, { into: String(into), entries: [...entries.keys()].join(', ') });
    }
    if (plugged.has(entry.bus)) fail('FORBIDDEN_BY_RULE', 'intake.plugged', { into });
    return entry;
  }

  function checkRow(into, columns, row) {
    const known = new Set(columns.map(([name]) => name));
    for (const column of Object.keys(row)) if (!known.has(column)) fail('VALIDATION', 'intake.column', { into, column });
    const missing = columns.find(([name, , initial]) => initial === undefined && row[name] === undefined);
    if (missing) fail('VALIDATION', 'intake.missing', { into, column: missing[0] });
  }

  /**
   * 2M_EXT_L_feed — Verse (upsert) et/ou retire (`remove`) des lignes dans une boîte d'entrée d'étage 0.
   * @param {{ scopeId?: string, userId?: string, actorId?: string }} ctx
   * @param {{ into?: string, rows?: Record<string, any>[], remove?: any[] }} [input]
   */
  async function feed(ctx, { into, rows = [], remove = [] } = {}) {
    const scopeId = ctx?.scopeId ?? ctx?.userId ?? ctx?.actorId;
    if (!scopeId) fail('CONTEXT_REQUIRED', 'context.missing');
    const table = entryOf(checks.requiredId('into', into));
    for (const [field, list] of Object.entries({ rows, remove })) {
      if (!Array.isArray(list)) fail('VALIDATION', 'intake.rows', { field });
    }
    const columns = buses[table.bus].columns.filter(([name]) => name !== 'scope_id');
    const key = table.key.filter((name) => name !== 'scope_id');
    const gone = remove.map((value) => (key.length === 1 && typeof value !== 'object' ? { [key[0]]: value } : value));
    for (const row of rows) checkRow(into, columns, row);
    for (const row of gone) {
      checkRow(into, columns.filter(([name]) => key.includes(name)).map(([name, type]) => [name, type]), row);
    }

    const typed = table.columns.filter((c) => c.name !== 'scope_id');
    const recordset = (list) => `jsonb_to_recordset($2::jsonb) AS x(${list.map((c) => `${_2m_quote(c.name)} ${c.type}`).join(', ')})`;
    const given = (c) => (c.initial === null ? `x.${_2m_quote(c.name)}` : `coalesce(x.${_2m_quote(c.name)}, ${c.initial})`);
    const others = typed.filter((c) => !key.includes(c.name));
    const conflictAction = others.length
      ? `DO UPDATE SET ${others.map((c) => `${_2m_quote(c.name)} = EXCLUDED.${_2m_quote(c.name)}`).join(', ')}`
      : 'DO NOTHING';

    return database.transaction(async (client) => {
      const removed = gone.length === 0 ? 0 : (await _2m_query(
        client,
        `DELETE FROM ${names.of(table.name)} t USING ${recordset(typed.filter((c) => key.includes(c.name)))}
WHERE t.scope_id = $1::text AND (${key.map((n) => `t.${_2m_quote(n)}`).join(', ')}) = (${key.map((n) => `x.${_2m_quote(n)}`).join(', ')})`,
        [scopeId, JSON.stringify(gone)],
      )).rowCount;
      const written = rows.length === 0 ? 0 : (await _2m_query(
        client,
        `INSERT INTO ${names.of(table.name)} (scope_id, ${typed.map((c) => _2m_quote(c.name)).join(', ')})
SELECT $1::text, ${typed.map(given).join(', ')} FROM ${recordset(typed)}
ON CONFLICT (${table.key.map(_2m_quote).join(', ')}) ${conflictAction}`,
        [scopeId, JSON.stringify(rows)],
      )).rowCount;
      return { into, written, removed };
    });
  }

  return Object.freeze({ feed });
}
