// Étape 1 : ajoute et vérifie les colonnes sans changer le contrat de lecture/écriture de l'API.
import pg from 'pg';
import { loadSiteConfig } from '../src/config.mjs';
import { migratePayloadColumns } from '../src/socle/data/engines/pg-payload.mjs';

loadSiteConfig();
if (!process.env.SOCLE_PG_URL) throw new Error('Indiquer la base à migrer avec SOCLE_PG_URL.');
const client = new pg.Client({ connectionString: process.env.SOCLE_PG_URL });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout = '10s'");
  const tables = await migratePayloadColumns(client);
  await client.query('COMMIT');
  console.log(JSON.stringify({ tables: tables.length, rows: tables.reduce((sum, t) => sum + t.rows, 0),
    fields: tables.reduce((sum, t) => sum + t.fields, 0) }));
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
