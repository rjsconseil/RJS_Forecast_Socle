// Les champs optionnels absents lors de la migration historique ont pu être enregistrés
// en jsonb. Conversion seulement pour des scalaires déclarés de type homogène.
import { bumpSchemaVersion, loadCatalogSchemas, lockPayload } from './pg-payload.mjs';
import { declaredColumnsOf } from './pg-schema.mjs';
import { q } from './tables.mjs';

const kinds = { numeric: 'number', bigint: 'number', integer: 'number', text: 'string', date: 'string', timestamptz: 'string', boolean: 'boolean' };
function candidates(tables, schemas) {
  const result = [];
  for (const [collection, table] of tables) {
    const schema = schemas.get(table);
    if (!schema) continue;
    const fields = [];
    for (const [key, type] of declaredColumnsOf(collection)) {
      const field = schema.fields.get(key);
      if (field?.type === 'jsonb' && Object.hasOwn(kinds, type)) fields.push({ col: field.col, type });
    }
    if (fields.length) result.push({ table, fields });
  }
  return result;
}

export async function restoreScalars(pool, tables, schemas) {
  if (!candidates(tables, schemas).length) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='5s'");
    await lockPayload(client, true);
    const changes = candidates(tables, await loadCatalogSchemas(client));
    for (const { table, fields } of changes) {
      const clauses = [];
      for (const { col, type } of fields) {
        const check = await client.query(`SELECT 1 FROM ${q(table)}
          WHERE ${q(col)} IS NOT NULL AND jsonb_typeof(${q(col)}) <> $1 LIMIT 1`, [kinds[type]]);
        if (check.rowCount) throw new Error(`Type hétérogène : ${table}.${col}, conversion annulée`);
        clauses.push(`ALTER COLUMN ${q(col)} TYPE ${type} USING (${q(col)} #>> '{}')::${type}`);
        await client.query('UPDATE "SY_payload_columns" SET column_type=$3 WHERE table_name=$1 AND column_name=$2', [table, col, type]);
      }
      await client.query(`ALTER TABLE ${q(table)} ${clauses.join(', ')}`);
    }
    if (changes.length) await bumpSchemaVersion(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
