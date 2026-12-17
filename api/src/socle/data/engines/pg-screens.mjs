import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { logEvent } from '../../logger.mjs';

const sql = name => readFileSync(new URL('./sql/' + name + '.sql', import.meta.url), 'utf8');
// Filtres et règles (fonctions SQL), relations, calculs, contrôles puis échéances : les vues s'appuient sur les
// filtres et les règles.
// Les procédures de calcul (08) viennent en dernier : elles s'appuient sur tout le reste et sur la boîte à outils.
const base = ['00-filtres', '00-regles', '01-relations', '02-calculs', '05-controles', '06-echeances', '07-cycles', '08-procedures'].map(sql).join('\n');
// Une lecture par bloc « -- lecture <nom> » ; l'en-tête du fichier (avant la première lecture) n'est que commentaire.
const queries = sql('03-lectures').split(/^-- lecture (\w+)\s*$/m).slice(1).reduce((all, part, i, parts) =>
  i % 2 ? all : [...all, [part, parts[i + 1].trim()]], []);
const extension = sql('04-application-projets');
export const screenNames = queries.map(([name]) => name);

// Chaque schéma (y compris une recette isolée) possède ses vues. Aucun DDL sur les lectures HTTP.
export async function installScreens(pool, tables) {
  // Tables du catalogue, plus celles que les scripts créent eux-mêmes (entrées et résultats des procédures, PARAM_).
  const available = new Set([...tables.values(),
    ...Array.from(base.matchAll(/CREATE (?:TABLE IF NOT EXISTS|OR REPLACE FUNCTION) "(\w+)"/g), m => m[1])]);
  const supported = script => [...script.matchAll(/(?:FROM|JOIN|INTO) "(\w+)"/g)].every(m => available.has(m[1]));
  if (!supported(base)) return false;
  const scripts = supported(extension) ? base + '\n' + extension : base;
  const version = createHash('sha256').update(scripts).digest('hex');
  // Version du code SQL, lue par l'empreinte des procédures : un code changé invalide tous les résultats enregistrés.
  const ddl = `CREATE SCHEMA IF NOT EXISTS outils;
CREATE OR REPLACE FUNCTION outils.version_code() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '${version}'::text $$;
${scripts}`;
  const views = Array.from(ddl.matchAll(/CREATE OR REPLACE VIEW (\w+)/g), m => m[1]);
  // Procédures et fonctions à résultat en table : remplacées seulement après suppression (leur signature peut changer).
  const routines = [
    ...Array.from(ddl.matchAll(/CREATE OR REPLACE PROCEDURE ((?:outils\.)?"?\w+"?)/g), m => `PROCEDURE IF EXISTS ${m[1]}`),
    ...Array.from(ddl.matchAll(/CREATE OR REPLACE FUNCTION ((?:outils\.)?"?\w+"?)\([^)]*\)\s*RETURNS TABLE/g), m => `FUNCTION IF EXISTS ${m[1]}`),
  ];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='5s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':forecast_views'))");
    // La boîte à outils est commune à tous les schémas de la base : un seul installateur à la fois.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('forecast_outils'))");
    const { rows } = await client.query(`
      SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace
      WHERE s.nspname=current_schema() AND c.relkind='v' AND c.relname=ANY($1)
        AND obj_description(c.oid,'pg_class')=$2`, [views, version]);
    if (rows[0].n !== views.length) {
      // Une vue dont les colonnes changent de type ne peut pas être remplacée : on repart de zéro.
      await client.query(`DROP VIEW IF EXISTS ${views.join(', ')} CASCADE`);
      for (const routine of routines) await client.query(`DROP ${routine} CASCADE`);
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
// des entiers (centimes, centièmes d'heure, décomptes), du texte, des booléens, des jours et des horodatages.
// Clé d'une ligne lue : son champ `id` quand la lecture en a un, sinon la clé composée des règlements par période.
function rowKey(row) {
  if (row.id !== undefined) return row.id;
  if (row.periodStart !== undefined) return [row.cycleLinkId, row.budgetId, row.periodStart, row.periodEnd].join('\0');
  return row.id ?? row.cycleLinkId ?? row.budgetId;
}

export function typedRows({ rows, fields }) {
  for (const { name, dataTypeID } of fields) {
    // Texte, booléen, jour (« AAAA-MM-JJ ») et horodatage ISO : déjà des chaînes ou des booléens.
    if ([25, 1043, 1042, 16, 1082, 1184].includes(dataTypeID)) continue;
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

/** Enregistrements lancés en arrière-plan après une lecture (attendus à la fermeture du moteur). */
export const enArrierePlan = new Set();

/**
 * Une lecture qui appelle une procédure de calcul (« CALL "<SEC>_<traitement>"($1::text,$2::date,$3::text,…) ») : la
 * procédure rend un curseur (résultat enregistré ou calcul direct) ; on en lit toutes les lignes.
 */
async function lireProcedure(client, statement, params) {
  const debut = performance.now();
  const { rows: [sortie] } = await client.query(statement, params);
  const lignes = await client.query(`FETCH ALL FROM "${String(sortie.resultat).replace(/"/g, '""')}"`);
  await client.query(`CLOSE "${String(sortie.resultat).replace(/"/g, '""')}"`);
  return { lignes, issue: sortie.issue, empreinte: sortie.empreinte, dureeMs: performance.now() - debut };
}

/**
 * Après la réponse à l'écran : une procédure qui a recalculé enregistre ses entrées et son résultat (mode
 * 'enregistrer', sur sa propre connexion), et chaque lancement est noté dans le journal PARAM_lancements.
 */
function apresLecture(pool, userId, day, lancements) {
  if (!lancements.length) return;
  const tache = (async () => {
    for (const l of lancements) {
      try {
        if (l.issue === 'recalcule') await pool.query(l.statement, [userId, day, 'enregistrer']);
        await pool.query('CALL outils.journaliser($1,$2,$3,$4,$5,$6,$7,$8)',
          [l.procedure, userId, 'total', `jour=${day}`, l.empreinte, l.issue, l.dureeMs.toFixed(3), l.lignes]);
      } catch (error) {
        logEvent('warn', 'procedure.enregistrement', { procedure: l.procedure, message: error.message });
      }
    }
  })();
  enArrierePlan.add(tache);
  tache.finally(() => enArrierePlan.delete(tache));
}

export async function readScreens(pool, userId, revision, day, names = screenNames) {
  const client = await pool.connect();
  const lancements = [];
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const same = await client.query('SELECT 1 FROM "SY_partitions" WHERE user_id=$1 AND revision=$2', [userId, revision]);
    const result = {};
    if (same.rowCount) {
      for (const [name, statement] of queries) {
        if (!names.includes(name)) continue;
        // $1 = profil ; $2 = jour de la lecture ; $3 = mode de lancement d'une procédure ('total').
        const params = /\$3\b/.test(statement) ? [userId, day, 'total'] : /\$2\b/.test(statement) ? [userId, day] : [userId];
        if (/^CALL\b/im.test(statement)) {
          const lu = await lireProcedure(client, statement, params);
          result[name] = typedRows(lu.lignes);
          lancements.push({ procedure: statement.match(/CALL\s+"?(\w+)"?/i)[1], statement, issue: lu.issue, empreinte: lu.empreinte, dureeMs: lu.dureeMs, lignes: lu.lignes.rowCount });
        } else {
          result[name] = typedRows(await client.query(statement, params));
        }
      }
    }
    await client.query('COMMIT');
    if (same.rowCount) apresLecture(pool, userId, day, lancements);
    return same.rowCount ? result : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
