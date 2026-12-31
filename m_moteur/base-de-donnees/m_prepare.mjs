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
    await verifierCataloguesCalculs(client);
    // Les lectures simples (sans table de résultat) n'ont rien à préparer.
    const { rows: procs } = await client.query('SELECT nom FROM "M_procedures" WHERE "tableResultat" IS NOT NULL ORDER BY nom');
    const nomsProcs = procs.map((p) => p.nom);
    const { rows: profils } = profil
      ? await client.query('SELECT id FROM "SY_users" WHERE id = $1', [profil])
      : await client.query('SELECT id FROM "SY_users" ORDER BY id');
    const detail = [];
    for (const { id } of profils) {
      const debut = performance.now();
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
      detail.push({ profil: id, dureeMs: Number((performance.now() - debut).toFixed(2)) });
    }
    const { rows: [stats] } = await client.query('SELECT count(*)::int AS empreintes FROM "M_fingerprints"');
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
