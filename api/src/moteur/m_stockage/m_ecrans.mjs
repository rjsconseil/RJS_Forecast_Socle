// Lectures nommées, côté SITE : les requêtes viennent de la base installée (catalogue PARAM_lectures, écrit par
// l'installateur depuis base-de-donnees/objets/03-lectures.sql) ; le moteur les exécute pour un profil et un jour,
// et appelle les procédures de calcul installées. Aucune DDL ici.
import { logEvent } from '../m_services/m_journal_log.mjs';

// Le pilote retourne int8, numeric et double precision comme chaînes. Les requêtes ne sélectionnent que des entiers
// (centimes, décomptes : int8 ou numeric, exacts, sinon erreur), des décimaux arrondis par la base (pourcentages,
// heures : double precision, lus tels quels), du texte, des listes de textes, des booléens, des jours et des horodatages.
// Clé générique d'une ligne SQL : `id` s'il est présent, sinon les colonnes d'identité texte/date en tête de projection.
const KEY_OIDS = new Set([25, 1043, 1042, 1082]);

function resolveKeyCols(fields, rows) {
  if (fields.some((f) => f.name === 'id') || (rows.length > 0 && 'id' in rows[0])) return ['id'];
  const cols = [];
  for (const f of fields) {
    if (KEY_OIDS.has(f.dataTypeID)) cols.push(f.name);
    else if (cols.length) break;
  }
  return cols.length ? cols : [fields[0]?.name].filter(Boolean);
}

function rowKey(row, keyCols) {
  if (keyCols.length === 1) return row[keyCols[0]];
  return keyCols.map((c) => row[c]).join('\0');
}

export function typedRows({ rows, fields }) {
  for (const { name, dataTypeID } of fields) {
    // Texte, booléen, jour (« AAAA-MM-JJ ») et horodatage ISO : déjà des chaînes ou des booléens ; liste de textes
    // (text[]) : déjà un tableau de chaînes.
    if ([25, 1043, 1042, 16, 1082, 1184, 1009].includes(dataTypeID)) continue;
    // Flottant (double precision) : la valeur calculée et arrondie par la base (pourcentages, heures), telle quelle.
    if ([700, 701].includes(dataTypeID)) {
      for (const row of rows) if (row[name] !== null) row[name] = Number(row[name]);
      continue;
    }
    if (![20, 23, 1700].includes(dataTypeID)) throw new TypeError('Type SQL inattendu pour ' + name);
    for (const row of rows) {
      if (row[name] === null) continue;
      const raw = String(row[name]);
      if (!/^-?\d+(\.0+)?$/.test(raw) || !Number.isSafeInteger(Number(raw))) throw new RangeError('Entier inexact pour ' + name);
      row[name] = Number(raw);
    }
  }
  const keyCols = resolveKeyCols(fields, rows);
  const index = new Map();
  for (const row of rows) {
    const key = rowKey(row, keyCols);
    if (key == null || index.has(key)) throw new Error('Clé absente ou dupliquée dans une lecture SQL');
    index.set(key, row);
  }
  return index;
}

/** Enregistrements lancés en arrière-plan après une lecture (attendus à la fermeture du moteur). */
export const enArrierePlan = new Set();

/**
 * Une lecture qui appelle une procédure de calcul (« CALL "PROC_<SEC>_<traitement>"($1::text,$2::date,$3::text,…) ») : la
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
 * 'enregistrer', sur sa propre connexion), et chaque lancement (mode 'total' et mode 'enregistrer') est noté dans le
 * journal PARAM_lancements. Les tâches d'arrière-plan d'un même pool passent l'une après l'autre (une seule connexion
 * dédiée), les enregistrements d'un même lot partagent UNE transaction REPEATABLE READ (et les empreintes de famille
 * mémoïsées), et une même `(userId, day, procedure, empreinte)` déjà en file n'est jamais enregistrée deux fois.
 */
const fileDuPool = new WeakMap();
const enAttenteParPool = new WeakMap();

/**
 * Mode 'enregistrer' dans UNE photo de la base (REPEATABLE READ) : l'empreinte des entrées et le résultat enregistré
 * sont lus dans le même état. En READ COMMITTED, chaque requête de la procédure voit le dernier état validé : une
 * écriture validée entre la lecture des entrées et le calcul du résultat rangeait un résultat sous l'empreinte d'un
 * autre état, réutilisé ensuite à tort quand cet état revenait (ex. tâche terminée, rouverte, puis terminée).
 */
async function enregistrerLot(pool, userId, day, aEnregistrer) {
  const client = await pool.connect();
  const traces = [];
  // Ordre alphabétique canonique des verrous `FUNC_verrou(procedure, userId)` (identique à `PROC_executer_lot`).
  const ordonnes = [...aEnregistrer].sort((a, b) => a.procedure.localeCompare(b.procedure));
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    await client.query('SELECT "M_FUNC_figer_entrees"()');
    for (const l of ordonnes) {
      const debut = performance.now();
      const { rows: [sortie] } = await client.query(l.statement, [userId, day, 'enregistrer']);
      if (sortie?.resultat) await client.query(`CLOSE "${String(sortie.resultat).replace(/"/g, '""')}"`);
      const dureeMs = performance.now() - debut;
      traces.push({
        procedure: l.procedure,
        empreinte: sortie?.empreinte ?? l.empreinte,
        issue: sortie?.issue ?? 'enregistre',
        dureeMs,
        lignes: l.lignes,
      });
    }
    await client.query('COMMIT');
    return traces;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function apresLecture(pool, userId, day, lancements) {
  if (!lancements.length) return;
  let enAttente = enAttenteParPool.get(pool);
  if (!enAttente) { enAttente = new Set(); enAttenteParPool.set(pool, enAttente); }
  const aEnregistrer = [];
  const clesRetenues = [];
  for (const l of lancements) {
    if (l.issue !== 'recalcule') continue;
    const cle = `${userId}\0${day}\0${l.procedure}\0${l.empreinte ?? ''}`;
    if (enAttente.has(cle)) continue;
    enAttente.add(cle);
    clesRetenues.push(cle);
    aEnregistrer.push(l);
  }
  const precedente = fileDuPool.get(pool) ?? Promise.resolve();
  const tache = precedente.then(async () => {
    let tracesEnregistrement = [];
    if (aEnregistrer.length) {
      try {
        tracesEnregistrement = await enregistrerLot(pool, userId, day, aEnregistrer);
      } catch (error) {
        // Repli procédure par procédure si le lot entier a échoué (ex. concurrence ponctuelle).
        for (const l of aEnregistrer) {
          try {
            tracesEnregistrement.push(...await enregistrerLot(pool, userId, day, [l]));
          } catch (err) {
            logEvent('warn', 'procedure.enregistrement', { procedure: l.procedure, message: err.message });
          }
        }
        if (!tracesEnregistrement.length) logEvent('warn', 'procedure.enregistrement', { message: error.message });
      } finally {
        for (const cle of clesRetenues) enAttente.delete(cle);
      }
    }
    const journal = [
      ...lancements.map((l) => ({
        procedure: l.procedure, user_id: userId, mode: 'total', parametres: `jour=${day}`,
        empreinte: l.empreinte ?? null, issue: l.issue, dureeMs: Number(l.dureeMs.toFixed(3)), lignes: l.lignes,
      })),
      ...tracesEnregistrement.map((t) => ({
        procedure: t.procedure, user_id: userId, mode: 'enregistrer', parametres: `jour=${day}`,
        empreinte: t.empreinte ?? null, issue: t.issue, dureeMs: Number(t.dureeMs.toFixed(3)), lignes: t.lignes,
      })),
    ];
    if (journal.length) {
      try {
        await pool.query(
          `INSERT INTO "M_lancements" (procedure, user_id, mode, parametres, empreinte, issue, "dureeMs", lignes)
           SELECT j.procedure, j.user_id, j.mode, j.parametres, j.empreinte, j.issue, j."dureeMs", j.lignes
           FROM jsonb_to_recordset($1::jsonb)
             AS j(procedure text, user_id text, mode text, parametres text, empreinte text, issue text, "dureeMs" numeric, lignes integer)`,
          [JSON.stringify(journal)],
        );
      } catch (error) {
        logEvent('warn', 'procedure.journal', { count: journal.length, message: error.message });
      }
    }
  });
  fileDuPool.set(pool, tache);
  enArrierePlan.add(tache);
  tache.finally(() => enArrierePlan.delete(tache));
}

/** `lectures` : les lectures nommées installées, `[nom, texte SQL]`. */
export async function readScreens(pool, lectures, userId, revision, day, names) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const same = await client.query('SELECT 1 FROM "M_partitions" WHERE user_id=$1 AND revision=$2', [userId, revision]);
    const lu = same.rowCount ? await lireLots(client, lectures, userId, day, names) : null;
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
export async function lireLots(client, lectures, userId, day, names) {
  const lots = {};
  const lancements = [];
  const aLire = names ? lectures.filter(([name]) => names.includes(name)) : lectures;
  if (!aLire.length) return { lots, lancements };
  const nbAppels = aLire.filter(([, s]) => /^CALL\b/im.test(s)).length;
  // Dans une transaction d'écriture (relecture avant COMMIT), figer la mémoïsation des entrées de famille pendant ce
  // lot de lectures pures : aucune table métier ne change entre deux appels de la boucle.
  let figeAvant = null;
  if (nbAppels > 1) {
    const { rows: [r] } = await client.query(`SELECT CASE WHEN current_setting('transaction_read_only') = 'off' THEN "M_FUNC_figer_entrees"() ELSE NULL END AS avant`);
    if (r.avant !== null) figeAvant = r.avant;
  }
  for (const [name, statement] of aLire) {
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
  if (figeAvant !== null) {
    await client.query(`SELECT set_config('rjs.entrees_figees', $1, true)`, [figeAvant]);
  }
  return { lots, lancements };
}
