// Outils des essais du moteur de Financement (f_moteur/) : le moteur seul, dans un schéma jetable de la base d'essai.
// Les connexions n'ont aucun schéma par défaut (`search_path` vide) : rien du moteur ne peut compter dessus.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { f_createEngine } from '../../f_moteur/api/f_engine.mjs';
import { f_install } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';

/** Clé de demande neuve, pour une création. */
export const cle = () => randomUUID();

/** Un schéma jetable pour le moteur, et le nom d'un autre pour l'hôte que l'essai lui invente ; supprimés à la fin. */
export function ouvrirSchema(t) {
  const essai = `essai_${randomUUID().slice(0, 8)}`;
  const [schema, hote] = [`${essai}_Financement`, `${essai}_hote`];
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 6, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}", "${hote}" CASCADE`);
    await pool.end();
  });
  return { schema, hote, pool };
}

/** Installe un assemblage du moteur dans un schéma ; `avant` : ce que l'hôte pose d'abord dans la même transaction. */
export async function installer({ pool, schema }, assembly, { avant, ...options } = {}) {
  const client = await pool.connect();
  try {
    if (avant) await avant(client);
    return await f_install(client, { assembly, schema, ...options });
  } finally {
    client.release();
  }
}

/**
 * Le moteur monté et installé, avec une horloge que l'essai avance lui-même (`jour.today = '2026-11-28'`).
 * @param {import('node:test').TestContext} t
 * @param {{ organs?: any[], providers?: any[], locale?: string, today?: string, keepResults?: boolean, context?: any }} [options]
 */
export async function ouvrirMoteur(t, { organs, providers, locale = 'fr', today = '2026-11-10', keepResults, context } = {}) {
  const { schema, pool } = ouvrirSchema(t);
  const assembly = f_assemble({ organs, providers, locale });
  await installer({ pool, schema }, assembly);
  const jour = { today };
  return { schema, pool, assembly, jour, engine: f_createEngine({ assembly, pool, schema, keepResults, context, today: () => jour.today }) };
}
