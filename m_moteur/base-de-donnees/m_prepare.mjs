// CODE D'INSTALLATION DU MOTEUR — préparation des calculs (lot de nuit ou à la demande) et nettoyage du cache.
// Lit dynamiquement les sections déclarées dans M_procedures (zéro liste de lots codée en dur).
import pg from 'pg';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';

function jourLocal(date = new Date()) {
  return date.toLocaleDateString('sv-SE');
}

/** Contrôle que les catalogues installés (`M_formulas`, `M_settings`) sont bien présents. */
async function verifierCataloguesCalculs(client) {
  const { rows: [c] } = await client.query(
    'SELECT (SELECT count(*)::int FROM "M_formulas" WHERE origine) AS f, (SELECT count(*)::int FROM "M_settings") AS r',
  );
  if (c.f === 0 || c.r === 0) {
    throw new Error('Catalogues M_formulas / M_settings incomplets : réinstaller ou mettre à jour la base (« npm run base:mettre-a-jour »).');
  }
}

async function verifierVersion(client) {
  const { rows: [present] } = await client.query(`SELECT to_regclass('"M_store"') IS NOT NULL AS ok`);
  if (!present?.ok) throw new Error('Base non installée : lancer « npm run base:installer ».');
  const { rows: [v] } = await client.query('SELECT value FROM "M_store" WHERE key = $1', [CLE_VERSION]);
  const installee = v ? JSON.parse(v.value) : null;
  if (installee !== versionInstallation()) {
    throw new Error('Base non alignée avec les scripts du dépôt : lancer « npm run base:mettre-a-jour ».');
  }
}

/**
 * Prépare les tables de résultats de toutes les sections déclarées dans M_procedures pour un jour donné.
 * Les profils servis d'abord sont ceux qui ont changé le plus récemment. `dureeMaxMs` borne le travail : les profils restants
 * ne perdent rien, leurs calculs se font à la première ouverture d'un écran.
 * @param {string} url
 * @param {{ jour?: string, profil?: string | null, dureeMaxMs?: number | null }} [options]
 */
export async function preparer(url, { jour = jourLocal(), profil = null, dureeMaxMs = null } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new Error(`Jour invalide (attendu AAAA-MM-JJ) : ${jour}`);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const debutTotal = performance.now();
  try {
    await verifierVersion(client);
    await verifierCataloguesCalculs(client);
    // Les lectures simples (sans table de résultat) n'ont rien à préparer.
    const { rows: procs } = await client.query('SELECT nom FROM "M_procedures" WHERE "tableResultat" IS NOT NULL ORDER BY nom');
    const nomsProcs = procs.map((p) => p.nom);
    // Les profils à préparer, du plus récemment modifié au plus ancien, lus un à un : jamais la liste entière en mémoire.
    const { rowCount: total } = await client.query(`
      CREATE TEMP TABLE m_profils_a_preparer ON COMMIT PRESERVE ROWS AS
      SELECT row_number() OVER (ORDER BY p.updated_at DESC NULLS LAST, u.id) AS rang, u.id
      FROM "SY_users" u LEFT JOIN "M_partitions" p ON p.user_id = u.id
      WHERE $1::text IS NULL OR u.id = $1::text`, [profil]);
    await client.query('ALTER TABLE m_profils_a_preparer ADD PRIMARY KEY (rang)');
    const fin = dureeMaxMs === null ? Infinity : debutTotal + dureeMaxMs;
    let faits = 0;
    while (faits < total && performance.now() < fin) {
      const { rows: [{ id }] } = await client.query('SELECT id FROM m_profils_a_preparer WHERE rang = $1::bigint', [faits + 1]);
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      try {
        if (nomsProcs.length) {
          await client.query(
            'CALL "M_PROC_open_batches"($1::text, $2::date, $3::text[], $4::text, true, NULL, NULL, NULL, NULL, NULL)',
            [id, jour, nomsProcs, 'enregistrer'],
          );
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      }
      faits += 1;
    }
    const { rows: [stats] } = await client.query('SELECT count(*)::int AS empreintes FROM "M_fingerprints"');
    return {
      jour,
      profils: faits,
      restants: total - faits,
      dureeMs: Number((performance.now() - debutTotal).toFixed(2)),
      empreintes: stats.empreintes,
    };
  } finally {
    await client.end();
  }
}

/**
 * Purge le journal des lancements au-delà de `retentionJours` (défaut 30) et supprime les lignes orphelines.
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
    const { rows: [r] } = await client.query('CALL "M_PROC_clean_cache"($1::integer, NULL, NULL)', [jours]);
    return {
      retentionJours: jours,
      lancementsSupprimes: Number(r.lancements_supprimes ?? 0),
      orphelinsSupprimes: Number(r.orphelins_supprimes ?? 0),
    };
  } finally {
    await client.end();
  }
}

/**
 * Archive / purge les anciennes entrées de `M_journal` selon `moteur.journalRetentionJours` (0 = tout garder, ou >= 7).
 * @param {string} url
 * @param {{ retentionJours?: number, dryRun?: boolean }} [options]
 */
export async function archiverJournal(url, { retentionJours, dryRun = false } = {}) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await verifierVersion(client);
    let jours = retentionJours;
    if (jours === undefined || jours === null) {
      const { rows: [reg] } = await client.query(`SELECT coalesce("M_FUNC_setting_integer"('moteur.journalRetentionJours'), 0) AS j`);
      jours = Number(reg?.j ?? 0);
    }
    if (!Number.isInteger(jours) || jours < 0 || (jours > 0 && jours < 7)) {
      throw new Error(`Rétention du journal invalide (0 ou entier >= 7) : ${jours}`);
    }
    if (jours === 0) return { retentionJours: 0, dryRun: Boolean(dryRun), supprimees: 0 };
    const { rows: [r] } = await client.query(
      'CALL "M_PROC_archive_journal"($1::integer, $2::boolean, NULL)',
      [jours, Boolean(dryRun)],
    );
    return {
      retentionJours: jours,
      dryRun: Boolean(dryRun),
      supprimees: Number(r?.supprimees ?? 0),
    };
  } finally {
    await client.end();
  }
}
