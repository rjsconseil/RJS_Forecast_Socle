// Lectures nommées, côté SITE : les requêtes viennent de la base installée (catalogue M_readings, rempli par
// M_PROC_declare_procedure à l'installation) ; le moteur les exécute pour un profil et un jour,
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
 * Après la réponse à l'écran : file coalescente par pool.
 * - Chaque lancement observé (`total` ou `enregistrer`) est journalisé fidèlement dans `M_runs` par lots.
 * - En cas de rafale d'écritures sur un même `(userId, day)`, les procédures à enregistrer (`issue === 'recalcule'`)
 *   sont coalescées par `(userId, day, procedure)` : seul l'état le plus récent est recalculé et stocké dans
 *   `<SEC>_res_*` / `M_fingerprints` en 1 seul aller-retour (`M_PROC_open_batches(..., p_fermer => true)`), évitant
 *   d'empiler N enregistrements obsolètes en arrière-plan.
 */
const etatParPool = new WeakMap();

function obtenirEtatPool(pool) {
  let etat = etatParPool.get(pool);
  if (!etat) {
    etat = {
      /** Map<`${userId}\0${day}`, { userId, day, procs: Map<string, object> }> */
      aEnregistrer: new Map(),
      journal: [],
      draineur: null,
    };
    etatParPool.set(pool, etat);
  }
  return etat;
}

/**
 * Mode 'enregistrer' dans UNE photo de la base (REPEATABLE READ) : l'empreinte des entrées et le résultat enregistré
 * sont lus dans le même état. Exécuté en 1 seul aller-retour via `M_PROC_open_batches(..., p_fermer => true)` dans
 * l'ordre alphabétique canonique anti-deadlock.
 */
async function enregistrerLot(pool, userId, day, aEnregistrer, avantLectures = []) {
  const client = await pool.connect();
  const parProc = new Map(aEnregistrer.map((l) => [l.procedure, l]));
  const procs = [...parProc.keys()].sort((a, b) => a.localeCompare(b));
  const nomsLots = [...new Set(aEnregistrer.flatMap((l) => l.lectures ?? []))];
  const ctxAvant = nomsLots.length
    ? { noms: nomsLots, aLire: nomsLots, procedures: procs, phase: 'enregistrer' }
    : { procedures: procs, phase: 'enregistrer' };
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    for (const preparer of avantLectures) await preparer(client, userId, day, ctxAvant);
    const { rows: [lot] } = await client.query(
      'CALL "M_PROC_open_batches"($1::text, $2::date, $3::text[], $4::text, true, NULL, NULL, NULL, NULL, NULL)',
      [userId, day, procs, 'enregistrer'],
    );
    await client.query('COMMIT');
    return (lot.procedures ?? []).map((procedure, i) => {
      const l = parProc.get(procedure);
      return {
        procedure,
        empreinte: lot.empreintes?.[i] ?? l?.empreinte ?? null,
        issue: lot.issues?.[i] ?? 'enregistre',
        dureeMs: Number(lot.durees?.[i] ?? 0),
        lignes: l?.lignes ?? 0,
      };
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function viderJournal(pool, entrees) {
  if (!entrees.length) return;
  try {
    await pool.query(
      `INSERT INTO "M_runs" (procedure, user_id, mode, parametres, empreinte, issue, "dureeMs", lignes)
       SELECT j.procedure, j.user_id, j.mode, j.parametres, j.empreinte, j.issue, j."dureeMs", j.lignes
       FROM jsonb_to_recordset($1::jsonb)
         AS j(procedure text, user_id text, mode text, parametres text, empreinte text, issue text, "dureeMs" numeric, lignes integer)`,
      [JSON.stringify(entrees)],
    );
  } catch (error) {
    logEvent('warn', 'procedure.journal', { count: entrees.length, message: error.message });
  }
}

const MAX_PENDING_LOTS = Math.max(32, Number(process.env.SOCLE_MAX_PENDING_LOTS) || 256);
const MAX_JOURNAL_BUFFER = Math.max(256, Number(process.env.SOCLE_MAX_JOURNAL_BUFFER) || 4096);

/**
 * Mode de journalisation `M_runs` (`SOCLE_M_RUNS_MODE`, lu dynamiquement) :
 * - `'all'` (défaut) : trace toutes les exécutions hors `'direct'` (`recalcule`, `enregistre`, `reutilise`, `deja_enregistre`) ;
 * - `'writes'` : ne trace que les calculs/enregistrements (`recalcule`, `enregistre`) et ignore les hits triviaux ;
 * - `'off'` : n'écrit rien dans `M_runs` (l'enregistrement asynchrone `aEnregistrer` continue normalement).
 */
export function mRunsMode() {
  const raw = String(process.env.SOCLE_M_RUNS_MODE ?? 'all').trim().toLowerCase();
  if (raw === 'off' || raw === 'writes' || raw === 'all') return raw;
  return 'all';
}

function doitJournaliserRun(issue, mode = mRunsMode()) {
  if (mode === 'off') return false;
  if (mode === 'writes') return issue === 'recalcule' || issue === 'enregistre';
  return true;
}

export function apresLecture(pool, userId, day, lancements, avantLectures = []) {
  // Lecture simple (`direct`) : ni résultat à garder, ni décision de cache à tracer.
  const aSuivre = lancements.filter((l) => l.issue !== 'direct');
  if (!aSuivre.length) return;
  const etat = obtenirEtatPool(pool);
  if (avantLectures?.length) etat.avantLectures = avantLectures;
  const runMode = mRunsMode();
  for (const l of aSuivre) {
    if (doitJournaliserRun(l.issue, runMode) && etat.journal.length < MAX_JOURNAL_BUFFER) {
      etat.journal.push({
        procedure: l.procedure, user_id: userId, mode: l.mode ?? 'total', parametres: `jour=${day}`,
        empreinte: l.empreinte ?? null, issue: l.issue, dureeMs: Number(l.dureeMs.toFixed(3)), lignes: l.lignes,
      });
    }
    if (l.issue === 'recalcule') {
      const cleLot = `${userId}\0${day}`;
      let cible = etat.aEnregistrer.get(cleLot);
      if (!cible) {
        // Garde-fou anti-OOM sous rafale froide massive : déleste l'enregistrement cache best-effort si saturé.
        if (etat.aEnregistrer.size >= MAX_PENDING_LOTS) continue;
        cible = { userId, day, procs: new Map() };
        etat.aEnregistrer.set(cleLot, cible);
      }
      cible.procs.set(l.procedure, l);
    }
  }
  if (etat.draineur || (etat.journal.length === 0 && etat.aEnregistrer.size === 0)) return;

  const tache = (async () => {
    try {
      while (etat.journal.length > 0 || etat.aEnregistrer.size > 0) {
        const journalLot = etat.journal.splice(0, etat.journal.length);
        const lots = [...etat.aEnregistrer.values()];
        etat.aEnregistrer.clear();
        const tracesJournal = [...journalLot];

        for (const lot of lots) {
          const liste = [...lot.procs.values()];
          if (!liste.length) continue;
          let traces = [];
          try {
            traces = await enregistrerLot(pool, lot.userId, lot.day, liste, etat.avantLectures ?? []);
          } catch (error) {
            for (const l of liste) {
              try {
                traces.push(...await enregistrerLot(pool, lot.userId, lot.day, [l], etat.avantLectures ?? []));
              } catch (err) {
                // Un autre serveur garde le même résultat au même instant : le sien suffit.
                if (err.code === '40001') continue;
                logEvent('warn', 'procedure.enregistrement', { procedure: l.procedure, message: err.message });
              }
            }
            if (!traces.length && error.code !== '40001') logEvent('warn', 'procedure.enregistrement', { message: error.message });
          }
          const modeTrace = mRunsMode();
          for (const t of traces) {
            if (!doitJournaliserRun(t.issue, modeTrace)) continue;
            tracesJournal.push({
              procedure: t.procedure, user_id: lot.userId, mode: 'enregistrer', parametres: `jour=${lot.day}`,
              empreinte: t.empreinte ?? null, issue: t.issue, dureeMs: Number(t.dureeMs.toFixed(3)), lignes: t.lignes,
            });
          }
        }
        await viderJournal(pool, tracesJournal);
      }
    } finally {
      etat.draineur = null;
      enArrierePlan.delete(tache);
    }
  })();

  etat.draineur = tache;
  enArrierePlan.add(tache);
}

/** `lectures` : les lectures nommées installées, `[nom, texte SQL]`. */
export async function readScreens(pool, lectures, userId, revision, day, names, avantLectures = []) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const same = await client.query('SELECT 1 FROM "M_partitions" WHERE user_id=$1 AND revision=$2', [userId, revision]);
    const lu = same.rowCount ? await lireLots(client, lectures, userId, day, names, { mode: 'total' }) : null;
    await client.query('COMMIT');
    if (lu) apresLecture(pool, userId, day, lu.lancements, avantLectures);
    return lu ? lu.lots : null;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

const RE_PROC_CADRE = /^CALL\s+"?(PROC_\w+)"?\s*\(\$1::text,\s*\$2::date,\s*\$3::text/i;

/**
 * Les lots demandés d'un profil, lus sur une connexion déjà en transaction : celle d'une lecture d'écran
 * (`readScreens`, mode `'total'`) ou celle d'une écriture définitive avant `COMMIT` (mode `'enregistrer'`
 * write-through en une passe unique, ou `'total'` pour un aperçu `SAVEPOINT`).
 * Les procédures du cadre `M_procedures` sont ouvertes en 1 seul aller-retour via `M_PROC_open_batches`, puis
 * toutes les lectures (`FETCH ALL`, `CLOSE`, vues `SELECT`) sont pipelinées en rafale sur le socket PG.
 */
export async function lireLots(client, lectures, userId, day, names, { mode = 'total' } = {}) {
  const lots = {};
  const lancements = [];
  const aLire = names ? lectures.filter(([name]) => names.includes(name)) : lectures;
  if (!aLire.length) return { lots, lancements };

  const procParNom = new Map();
  const selects = [];
  const appelsLibres = [];
  for (const [name, statement] of aLire) {
    const m = RE_PROC_CADRE.exec(statement);
    if (m) {
      const procedure = m[1];
      if (!procParNom.has(procedure)) procParNom.set(procedure, []);
      procParNom.get(procedure).push({ name, statement });
    } else if (/^CALL\b/im.test(statement)) {
      appelsLibres.push([name, statement]);
    } else {
      selects.push([name, statement]);
    }
  }

  let lotOuvert = null;
  if (procParNom.size > 0) {
    const { rows: [lot] } = await client.query(
      'CALL "M_PROC_open_batches"($1::text, $2::date, $3::text[], $4::text, false, NULL, NULL, NULL, NULL, NULL)',
      [userId, day, [...procParNom.keys()], mode],
    );
    lotOuvert = lot;
  }

  // Un seul aller-retour simple-query pour récupérer et fermer tous les curseurs ouverts (zéro warning pg@9).
  const procsOuvertes = lotOuvert?.procedures ?? [];
  if (procsOuvertes.length > 0) {
    const batchSql = procsOuvertes.map((_, i) => {
      const cur = String(lotOuvert.curseurs[i]).replace(/"/g, '""');
      return `FETCH ALL FROM "${cur}"; CLOSE "${cur}"`;
    }).join('; ');
    const bruts = await client.query(batchSql);
    const resultats = Array.isArray(bruts) ? bruts : [bruts];
    for (let i = 0; i < procsOuvertes.length; i += 1) {
      const procedure = procsOuvertes[i];
      const lignes = resultats[i * 2];
      const index = typedRows(lignes);
      const entrees = procParNom.get(procedure) ?? [];
      for (const { name } of entrees) lots[name] = index;
      lancements.push({
        procedure,
        lectures: entrees.map((e) => e.name),
        statement: entrees[0]?.statement,
        mode,
        issue: lotOuvert.issues[i],
        empreinte: lotOuvert.empreintes[i],
        dureeMs: Number(lotOuvert.durees?.[i] ?? 0),
        lignes: lignes.rowCount,
      });
    }
  }

  for (const [name, statement] of selects) {
    const params = /\$3\b/.test(statement) ? [userId, day, mode] : /\$2\b/.test(statement) ? [userId, day] : [userId];
    lots[name] = typedRows(await client.query(statement, params));
  }

  for (const [name, statement] of appelsLibres) {
    const params = /\$3\b/.test(statement) ? [userId, day, mode] : /\$2\b/.test(statement) ? [userId, day] : [userId];
    const lu = await lireProcedure(client, statement, params);
    lots[name] = typedRows(lu.lignes);
    lancements.push({
      procedure: statement.match(/CALL\s+"?(\w+)"?/i)[1],
      lectures: [name],
      statement,
      mode,
      issue: lu.issue,
      empreinte: lu.empreinte,
      dureeMs: lu.dureeMs,
      lignes: lu.lignes.rowCount,
    });
  }

  return { lots, lancements };
}
