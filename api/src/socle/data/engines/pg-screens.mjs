import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { logEvent } from '../../logger.mjs';

const sql = name => readFileSync(new URL('./sql/' + name + '.sql', import.meta.url), 'utf8');
// Filtres et règles (fonctions SQL), relations, calculs, contrôles puis échéances : les vues s'appuient sur les
// filtres et les règles.
// Les procédures de calcul (08) viennent en dernier : elles s'appuient sur tout le reste et sur la boîte à outils.
const FICHIERS = ['00-filtres', '00-regles', '01-relations', '02-calculs', '05-controles', '06-echeances', '07-cycles', '08-procedures'];
const base = FICHIERS.map(sql).join('\n');
// Une lecture par bloc « -- lecture <nom> » ; l'en-tête du fichier (avant la première lecture) n'est que commentaire.
const queries = sql('03-lectures').split(/^-- lecture (\w+)\s*$/m).slice(1).reduce((all, part, i, parts) =>
  i % 2 ? all : [...all, [part, parts[i + 1].trim()]], []);
const extension = sql('04-application-projets');
export const screenNames = queries.map(([name]) => name);

/**
 * Catalogue des objets SQL installés (PARAM_objets_sql) : une ligne par vue, fonction, procédure, table et index que
 * créent les fichiers SQL, avec son fichier. Tiré des fichiers eux-mêmes.
 */
export function objetsSql(fichiers = [...FICHIERS, '04-application-projets']) {
  const sortes = { VIEW: 'vue', FUNCTION: 'fonction', PROCEDURE: 'procedure', TABLE: 'table', INDEX: 'index' };
  const objets = [];
  for (const fichier of fichiers) {
    const texte = sql(fichier);
    const re = /CREATE (?:OR REPLACE |)(VIEW|FUNCTION|PROCEDURE|TABLE IF NOT EXISTS|INDEX IF NOT EXISTS) ((?:outils\.)?"?\w+"?)/g;
    for (const [, sorte, nom] of texte.matchAll(re)) {
      objets.push({ nom: nom.replace(/"/g, ''), sorte: sortes[sorte.split(' ')[0]], fichier: `${fichier}.sql` });
    }
  }
  return [...new Map(objets.map((o) => [`${o.sorte}:${o.nom}`, o])).values()];
}

/** Catalogue des lectures nommées (PARAM_lectures) : nom, procédure appelée, paramètres passés, texte SQL. */
export function lecturesSql() {
  return queries.map(([nom, statement]) => ({
    nom,
    procedure: statement.match(/^CALL\s+"?(\w+)"?/im)?.[1] ?? null,
    parametres: /\$3\b/.test(statement) ? 'profil text, jour date, mode text' : /\$2\b/.test(statement) ? 'profil text, jour date' : 'profil text',
    texte: statement,
  }));
}

/** Tables des deux catalogues, créées avec le schéma des vues. */
const CATALOGUES_DDL = `
CREATE TABLE IF NOT EXISTS "PARAM_objets_sql" (
  nom text NOT NULL, sorte text NOT NULL, fichier text NOT NULL, version text NOT NULL, "installeLe" timestamptz NOT NULL,
  PRIMARY KEY (sorte, nom));
CREATE TABLE IF NOT EXISTS "PARAM_lectures" (
  nom text PRIMARY KEY, procedure text, parametres text NOT NULL, texte text NOT NULL, version text NOT NULL,
  "installeLe" timestamptz NOT NULL);`;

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
    const { rows: [catalogue] } = await client.query(`SELECT to_regclass('"PARAM_objets_sql"') IS NOT NULL AS present`);
    const catalogueAJour = catalogue.present
      && (await client.query('SELECT 1 FROM "PARAM_objets_sql" WHERE version = $1 LIMIT 1', [version])).rowCount > 0;
    if (rows[0].n !== views.length || !catalogueAJour) {
      // Une vue dont les colonnes changent de type ne peut pas être remplacée : on repart de zéro.
      await client.query(`DROP VIEW IF EXISTS ${views.join(', ')} CASCADE`);
      for (const routine of routines) await client.query(`DROP ${routine} CASCADE`);
      await client.query(ddl);
      for (const view of views) await client.query(`COMMENT ON VIEW ${view} IS '${version}'`);
      // Catalogues de ce qui est installé : objets SQL et lectures nommées, à la version du code.
      await client.query(CATALOGUES_DDL);
      await client.query('DELETE FROM "PARAM_objets_sql"');
      const objets = objetsSql(supported(extension) ? undefined : FICHIERS);
      await client.query(`INSERT INTO "PARAM_objets_sql" (nom, sorte, fichier, version, "installeLe")
        SELECT o.nom, o.sorte, o.fichier, $2::text, now() FROM jsonb_to_recordset($1::jsonb) AS o(nom text, sorte text, fichier text)`,
      [JSON.stringify(objets), version]);
      await client.query('DELETE FROM "PARAM_lectures"');
      await client.query(`INSERT INTO "PARAM_lectures" (nom, procedure, parametres, texte, version, "installeLe")
        SELECT l.nom, l.procedure, l.parametres, l.texte, $2::text, now()
        FROM jsonb_to_recordset($1::jsonb) AS l(nom text, procedure text, parametres text, texte text)`,
      [JSON.stringify(lecturesSql()), version]);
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
 * Les tâches d'arrière-plan d'un même pool passent l'une après l'autre : une seule connexion leur est consacrée.
 */
const fileDuPool = new WeakMap();
export function apresLecture(pool, userId, day, lancements) {
  if (!lancements.length) return;
  const precedente = fileDuPool.get(pool) ?? Promise.resolve();
  const tache = precedente.then(async () => {
    for (const l of lancements) {
      try {
        if (l.issue === 'recalcule') await pool.query(l.statement, [userId, day, 'enregistrer']);
        await pool.query('CALL outils.journaliser($1,$2,$3,$4,$5,$6,$7,$8)',
          [l.procedure, userId, 'total', `jour=${day}`, l.empreinte, l.issue, l.dureeMs.toFixed(3), l.lignes]);
      } catch (error) {
        logEvent('warn', 'procedure.enregistrement', { procedure: l.procedure, message: error.message });
      }
    }
  });
  fileDuPool.set(pool, tache);
  enArrierePlan.add(tache);
  tache.finally(() => enArrierePlan.delete(tache));
}

export async function readScreens(pool, userId, revision, day, names = screenNames) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const same = await client.query('SELECT 1 FROM "PARAM_partitions" WHERE user_id=$1 AND revision=$2', [userId, revision]);
    const lu = same.rowCount ? await lireLots(client, userId, day, names) : null;
    await client.query('COMMIT');
    if (lu) apresLecture(pool, userId, day, lu.lancements);
    return lu ? lu.lots : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

/**
 * Les lots demandés d'un profil, lus sur une connexion déjà en transaction : celle d'une lecture d'écran
 * (readScreens) ou celle d'une écriture, juste après ses changements (lots relus avant le COMMIT, voir sgbd.commit).
 * Rend les lots et les lancements de procédures à noter après coup (apresLecture).
 */
export async function lireLots(client, userId, day, names = screenNames) {
  const lots = {};
  const lancements = [];
  for (const [name, statement] of queries) {
    if (!names.includes(name)) continue;
    // $1 = profil ; $2 = jour de la lecture ; $3 = mode de lancement d'une procédure ('total').
    const params = /\$3\b/.test(statement) ? [userId, day, 'total'] : /\$2\b/.test(statement) ? [userId, day] : [userId];
    if (/^CALL\b/im.test(statement)) {
      const lu = await lireProcedure(client, statement, params);
      lots[name] = typedRows(lu.lignes);
      lancements.push({ procedure: statement.match(/CALL\s+"?(\w+)"?/i)[1], statement, issue: lu.issue, empreinte: lu.empreinte, dureeMs: lu.dureeMs, lignes: lu.lignes.rowCount });
    } else {
      lots[name] = typedRows(await client.query(statement, params));
    }
  }
  return { lots, lancements };
}
