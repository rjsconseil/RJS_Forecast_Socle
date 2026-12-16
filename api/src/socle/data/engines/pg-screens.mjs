import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const sql = name => readFileSync(new URL('./sql/' + name + '.sql', import.meta.url), 'utf8');
const base = sql('01-relations') + '\n' + sql('02-calculs');
const queries = sql('03-lectures').trim().split(/\r?\n(?=-- )/).map(block => {
  const [name, ...lines] = block.split('\n');
  return [name.slice(3).trim(), lines.join('\n')];
});
const extension = sql('04-application-projets');
export const screenNames = queries.map(([name]) => name);

// Chaque schéma (y compris une recette isolée) possède ses vues. Aucun DDL sur les lectures HTTP.
export async function installScreens(pool, tables) {
  const available = new Set(tables.values());
  const supported = script => [...script.matchAll(/(?:FROM|JOIN) "(\w+)"/g)].every(m => available.has(m[1]));
  if (!supported(base)) return false;
  const ddl = supported(extension) ? base + '\n' + extension : base;
  const version = createHash('sha256').update(ddl).digest('hex');
  const views = Array.from(ddl.matchAll(/CREATE OR REPLACE VIEW (\w+)/g), m => m[1]);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='5s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':forecast_views'))");
    const { rows } = await client.query(`
      SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
      WHERE s.nspname=current_schema() AND c.relkind='v' AND c.relname=ANY($1)
        AND obj_description(c.oid,'pg_class')=$2`, [views, version]);
    if (rows[0].n !== views.length) {
      await client.query(ddl);
      for (const view of views) await client.query(`COMMENT ON VIEW ${view} IS '${version}'`);
    }
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

// Le pilote retourne int8 et numeric comme chaînes. Les requêtes ne sélectionnent que
// des entiers (centimes, centièmes d'heure, décomptes), du texte et des booléens.
function rowKey(row) {
  if (row.periodStart !== undefined) return [row.cycleLinkId, row.budgetId, row.periodStart, row.periodEnd].join('\0');
  return row.id ?? row.cycleLinkId ?? row.budgetId;
}

export function typedRows({ rows, fields }) {
  for (const { name, dataTypeID } of fields) {
    if ([25, 1043, 1042, 16].includes(dataTypeID)) continue;
    if (![20, 23, 1700].includes(dataTypeID)) throw new TypeError('Type SQL inattendu pour ' + name);
    for (const row of rows) {
      if (row[name] === null) continue;
      const raw = String(row[name]);
      if (!/^-?\d+(\.0+)?$/.test(raw) || !Number.isSafeInteger(Number(raw))) throw new RangeError('Entier inexact pour ' + name);
      row[name] = Number(raw);
    }
  }
  const index = new Map();
  for (const row of rows) {
    const key = rowKey(row);
    if (key == null || index.has(key)) throw new Error('Clé absente ou dupliquée dans une lecture SQL');
    index.set(key, row);
  }
  return index;
}

export async function readScreens(pool, userId, revision, day, names = screenNames) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const same = await client.query('SELECT 1 FROM "SY_partitions" WHERE user_id=$1 AND revision=$2', [userId, revision]);
    const result = {};
    if (same.rowCount) {
      for (const [name, statement] of queries) {
        if (!names.includes(name)) continue;
        result[name] = typedRows(await client.query(statement, name === 'monthly' ? [userId, day] : [userId]));
      }
      if (result.postings) {
        result.postingsByBudget = new Map();
        for (const row of result.postings.values()) {
          if (!result.postingsByBudget.has(row.budgetId)) result.postingsByBudget.set(row.budgetId, []);
          result.postingsByBudget.get(row.budgetId).push(row);
        }
      }
      if (result.monthly) result.recurring = new Map([...result.monthly.values()].map(row => [row.budgetId, row]));
    }
    await client.query('COMMIT');
    return same.rowCount ? result : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
