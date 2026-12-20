// CODE D'INSTALLATION DE LA BASE — préparation des calculs (lot de nuit ou à la demande) et nettoyage du cache.
//
// `preparer(url, { jour, profil })` lance les quatre lots de section (`PROC_CL_lot`, `PROC_MB_lot`, `PROC_MP_lot`,
// `PROC_FN_lot`) en mode 'enregistrer' pour chaque profil actif (ou un seul), en REPEATABLE READ : fonctionne à chaud
// tourne (verrous consultatifs par procédure et profil), afin que les écrans du matin servent tout de suite des
// résultats enregistrés sans recalculer au changement de jour.
//
// `nettoyerCache(url, { retentionJours })` appelle `outils."PROC_nettoyer_cache"` pour purger le journal
// `PARAM_lancements` au-delà de la rétention et retirer les lignes de cache des profils supprimés.
import pg from 'pg';
import { CLE_VERSION, versionInstallation } from './version.mjs';

// Ordre alphabétique canonique des sections (CL, FN, MB, MP) cohérent avec `PROC_executer_lot` et `enregistrerLot`.
const LOTS = ['PROC_CL_lot', 'PROC_FN_lot', 'PROC_MB_lot', 'PROC_MP_lot'];
const TYPES_LUS_EN_BASE = ['integer', 'number', 'boolean', 'text', 'list'];

function jourLocal(date = new Date()) {
  return date.toLocaleDateString('sv-SE');
}

/**
 * Après une installation ou une mise à jour (`base:mettre-a-jour`), `PARAM_formules` et `PARAM_reglages` ne sont
 * remplis qu'à la première ouverture du site. Si `base:preparer` est lancé juste avant de redémarrer le site, on les
 * alimente ici une seule fois (aucune écriture quand ils sont déjà remplis pendant que le site tourne).
 */
async function assurerCataloguesCalculs(client) {
  const { rows: [c] } = await client.query(
    'SELECT (SELECT count(*)::int FROM "PARAM_formules") AS f, (SELECT count(*)::int FROM "PARAM_reglages") AS r',
  );
  if (c.f > 0 && c.r > 0) return;
  const [{ createSocle }, { SOCLE_MODULES }, { requetesDesFormulesDOrigine }] = await Promise.all([
    import('../../api/src/socle/index.mjs'),
    import('../../api/src/modules/index.mjs'),
    import('../../api/src/socle/calc/calculs-serveur.mjs'),
  ]);
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
  try {
    const { rows: paramsRegles } = await client.query(
      `SELECT key, value #>> '{}' AS formule FROM "REG_parameters" WHERE key LIKE 'calcul.%' AND NOT "isDefault"`,
    );
    const simples = [...socle.parameters.defs.values()].filter((d) => TYPES_LUS_EN_BASE.includes(d.type));
    await client.query('BEGIN');
    try {
      if (c.f === 0) {
        for (const { text, values } of requetesDesFormulesDOrigine(paramsRegles.map((r) => [r.key.slice('calcul.'.length), r.formule]))) {
          await client.query(text, values);
        }
      }
      if (c.r === 0) {
        await client.query('DELETE FROM "PARAM_reglages"');
        await client.query(
          `INSERT INTO "PARAM_reglages" (cle, type, portee, origine)
           SELECT r.cle, r.type, r.portee, r.origine FROM jsonb_to_recordset($1::jsonb) AS r(cle text, type text, portee text, origine jsonb)`,
          [JSON.stringify(simples.map((d) => ({ cle: d.key, type: d.type, portee: d.scope, origine: d.default ?? null })))],
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    }
  } finally {
    await socle.close();
  }
}

async function verifierVersion(client) {
  const { rows: [present] } = await client.query(`SELECT to_regclass('"PARAM_store"') IS NOT NULL AS ok`);
  if (!present?.ok) throw new Error('Base non installée : lancer « npm run base:installer ».');
  const { rows: [v] } = await client.query('SELECT value FROM "PARAM_store" WHERE key = $1', [CLE_VERSION]);
  const installee = v ? JSON.parse(v.value) : null;
  if (installee !== versionInstallation()) {
    throw new Error('Base non alignée avec les scripts du dépôt : lancer « npm run base:mettre-a-jour ».');
  }
}

/**
 * Prépare les tables de résultats des 3 sections (CL, MB, MP) pour un jour donné (défaut : aujourd'hui).
 * @param {string} url
 * @param {{ jour?: string, profil?: string }} [options]
 */
export async function preparer(url, { jour = jourLocal(), profil = null } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new Error(`Jour invalide (attendu AAAA-MM-JJ) : ${jour}`);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const debutTotal = performance.now();
  try {
    await verifierVersion(client);
    await assurerCataloguesCalculs(client);
    const { rows: profils } = profil
      ? await client.query('SELECT id FROM "SY_users" WHERE id = $1', [profil])
      : await client.query('SELECT id FROM "SY_users" ORDER BY id');
    const detail = [];
    for (const { id } of profils) {
      const debut = performance.now();
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      try {
        await client.query('SELECT outils."FUNC_figer_entrees"()');
        for (const lot of LOTS) {
          await client.query(`CALL "${lot}"($1::text, $2::date, 'enregistrer')`, [id, jour]);
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      }
      detail.push({ profil: id, dureeMs: Number((performance.now() - debut).toFixed(2)) });
    }
    const { rows: [stats] } = await client.query('SELECT count(*)::int AS empreintes FROM "PARAM_empreintes"');
    return {
      jour,
      profils: detail.length,
      dureeMs: Number((performance.now() - debutTotal).toFixed(2)),
      empreintes: stats.empreintes,
      detail,
    };
  } finally {
    await client.end();
  }
}

/**
 * Purge le journal des lancements au-delà de `retentionJours` (défaut 30) et supprime les entrées/résultats orphelins.
 * @param {string} url
 * @param {{ retentionJours?: number }} [options]
 */
export async function nettoyerCache(url, { retentionJours = 30 } = {}) {
  const jours = Number(retentionJours);
  if (!Number.isInteger(jours) || jours < 0) throw new Error(`Rétention invalide (entier >= 0) : ${retentionJours}`);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await verifierVersion(client);
    const { rows: [r] } = await client.query('CALL outils."PROC_nettoyer_cache"($1::integer, NULL, NULL)', [jours]);
    return {
      retentionJours: jours,
      lancementsSupprimes: Number(r.lancements_supprimes ?? 0),
      orphelinsSupprimes: Number(r.orphelins_supprimes ?? 0),
    };
  } finally {
    await client.end();
  }
}
