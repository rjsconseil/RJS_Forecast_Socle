// CODE D'INSTALLATION DU MOTEUR — BASES D'ESSAI : un schéma PostgreSQL jetable pour les tests, jeux d'essai et e2e.
// Jamais la base du site réel (api/data/site.env). Pool inter-processus sur public."M_test_pool" (zéro schéma outils).
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';
import { M_MANAGED_TABLES, M_CATALOG_TABLES } from './m_tables.mjs';

const SITE_ENV = new URL('../../api/data/site.env', import.meta.url).pathname;
const RUN_ID_RE = /^[a-z0-9_]{1,24}$/;

/** Hôte, port et nom de base d'une adresse PostgreSQL (sans utilisateur, mot de passe ni options). */
export function memeBase(a, b) {
  if (!a || !b) return false;
  try {
    const x = new URL(a);
    const y = new URL(b);
    const port = (u) => u.port || '5432';
    const hote = (u) => (u.hostname || 'localhost').replace(/^127\.0\.0\.1$|^\[::1\]$/, 'localhost');
    return hote(x) === hote(y) && port(x) === port(y) && x.pathname === y.pathname;
  } catch {
    return a === b;
  }
}

/** L'adresse PostgreSQL du site réel (api/data/site.env), ou null. */
export function adresseDuSite() {
  if (!existsSync(SITE_ENV)) return null;
  const m = /^\s*SOCLE_PG_URL\s*=\s*(.*?)\s*$/m.exec(readFileSync(SITE_ENV, 'utf8'));
  return m?.[1] || null;
}

/** L'adresse de la base qui accueille les schémas d'essai ; erreur explicite si elle manque ou si c'est le site réel. */
export function adresseDesEssais() {
  const url = process.env.SOCLE_PG_URL_ESSAIS || process.env.SOCLE_PG_URL;
  if (!url) {
    throw new Error("Base d'essai : fixer SOCLE_PG_URL_ESSAIS (ou SOCLE_PG_URL) sur une base PostgreSQL de test, jamais celle du site.");
  }
  if (memeBase(url, adresseDuSite())) {
    throw new Error("Base d'essai refusée : c'est la base du site réel (api/data/site.env). Utiliser une base de test (SOCLE_PG_URL_ESSAIS).");
  }
  return url;
}

const OUVERTS = new Set();

async function avecClient(url, fn) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function executer(url, sql) {
  await avecClient(url, (client) => client.query(sql));
}

function identifiantPoolActif() {
  const brut = process.env.SOCLE_ESSAI_POOL;
  return brut && brut !== '0' && RUN_ID_RE.test(brut) ? brut : null;
}

async function assurerTablePool(client) {
  const { rows: [table] } = await client.query(`SELECT to_regclass('public."M_test_pool"') AS reg`);
  if (table.reg) return;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('m_test_pool_ddl'))");
  await client.query(`
    CREATE TABLE IF NOT EXISTS public."M_test_pool" (
      run_id text NOT NULL,
      schema_name text PRIMARY KEY,
      version text NOT NULL,
      libre boolean NOT NULL DEFAULT false,
      claimed_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

const CATALOGUES_SQL_ARRAY = [...M_CATALOG_TABLES, ...M_MANAGED_TABLES].map((t) => `'${t}'`).join(', ');
const schemasCompagnons = (schema) => (schema && schema !== 'public'
  ? [`Financement_${schema}`, `Program_${schema}`, `Operations_${schema}`, `Ticketing_${schema}`, `Knowledge_${schema}`, `Financement_Program_${schema}`].map((s) => s.slice(0, 63))
  : []);

async function supprimerCompagnons(clientOuExec, schema) {
  for (const comp of schemasCompagnons(schema)) {
    const sql = `DROP SCHEMA IF EXISTS "${comp}" CASCADE`;
    if (typeof clientOuExec === 'function') await clientOuExec(sql).catch(() => {});
    else await clientOuExec.query(sql).catch(() => {});
  }
}

async function reinitialiserSchema(url, version) {
  await avecClient(url, async (client) => {
    await client.query('BEGIN');
    try {
      const { rows: [ver] } = await client.query('SELECT value FROM "M_store" WHERE key = $1', [CLE_VERSION]);
      if (!ver || JSON.parse(ver.value) !== version) {
        throw new Error('Version du schéma pool incohérente');
      }
      // Un profil d'application réglé par un essai ne se devine pas : ce schéma est jeté, le prochain essai en installe un neuf.
      const { rows: [{ touche }] } = await client.query(`SELECT
        EXISTS (SELECT 1 FROM "M_app_module_params" WHERE NOT "isDefault" OR revision <> 1)
        OR EXISTS (SELECT 1 FROM "M_app_signatures" WHERE NOT actif) AS touche`);
      if (touche) throw new Error('Profils d’application modifiés : schéma d’essai à réinstaller');
      await client.query(`
        DO $$
        DECLARE
          sch text := current_schema();
          sch_prg text := left('Program_' || sch, 63);
          sch_apps text[] := ARRAY[left('Operations_' || sch, 63), left('Ticketing_' || sch, 63), left('Knowledge_' || sch, 63)];
          t record;
          s record;
          non_vide boolean;
        BEGIN
          FOR t IN
            SELECT tablename FROM pg_tables
            WHERE schemaname = sch
              AND tablename <> ALL(ARRAY[${CATALOGUES_SQL_ARRAY}])
            ORDER BY tablename
          LOOP
            EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I LIMIT 1)', sch, t.tablename) INTO non_vide;
            IF non_vide THEN
              EXECUTE format('DELETE FROM %I.%I', sch, t.tablename);
            END IF;
          END LOOP;
          DELETE FROM "M_formulas" WHERE NOT origine;
          UPDATE "M_interfaces" SET actif = false, parametres = '{}'::jsonb WHERE actif OR parametres <> '{}'::jsonb;
          DELETE FROM "M_app_groups";
          DELETE FROM "M_versions";
          FOR s IN
            SELECT sequencename FROM pg_sequences
            WHERE schemaname = sch AND last_value IS NOT NULL
          LOOP
            EXECUTE format('ALTER SEQUENCE %I.%I RESTART WITH 1', sch, s.sequencename);
          END LOOP;
          -- Réinitialise aussi le Moteur #2 compagnon (Program_<sch> et ses schémas d'application) s'il est installé.
          IF to_regclass(format('%I."M_store"', sch_prg)) IS NOT NULL THEN
            FOR t IN
              SELECT schemaname, tablename FROM pg_tables
              WHERE (schemaname = sch_prg AND tablename <> ALL(ARRAY[${CATALOGUES_SQL_ARRAY}]))
                 OR schemaname = ANY(sch_apps)
              ORDER BY schemaname DESC, tablename
            LOOP
              EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I LIMIT 1)', t.schemaname, t.tablename) INTO non_vide;
              IF non_vide THEN
                EXECUTE format('DELETE FROM %I.%I', t.schemaname, t.tablename);
              END IF;
            END LOOP;
            EXECUTE format('DELETE FROM %I."M_formulas" WHERE NOT origine', sch_prg);
            EXECUTE format('UPDATE %I."M_interfaces" SET actif = false, parametres = ''{}''::jsonb WHERE actif OR parametres <> ''{}''::jsonb', sch_prg);
            EXECUTE format('DELETE FROM %I."M_app_groups"', sch_prg);
            EXECUTE format('DELETE FROM %I."M_versions"', sch_prg);
            EXECUTE format('DELETE FROM %I."M_store" WHERE key <> %L', sch_prg, '${CLE_VERSION}');
            FOR s IN
              SELECT schemaname, sequencename FROM pg_sequences
              WHERE schemaname = ANY(sch_prg || sch_apps) AND last_value IS NOT NULL
            LOOP
              EXECUTE format('ALTER SEQUENCE %I.%I RESTART WITH 1', s.schemaname, s.sequencename);
            END LOOP;
          END IF;
        END $$;
      `);
      await client.query('DELETE FROM "M_store" WHERE key <> $1', [CLE_VERSION]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    }
  });
}

async function acquerirDuPool(racineHref, runId, version) {
  return avecClient(racineHref, async (client) => {
    await client.query('BEGIN');
    try {
      await assurerTablePool(client);
      const { rows } = await client.query(`
        WITH pris AS (
          SELECT schema_name FROM public."M_test_pool"
          WHERE run_id = $1 AND version = $2 AND libre = true
          ORDER BY claimed_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        UPDATE public."M_test_pool" p
        SET libre = false, claimed_at = now()
        FROM pris
        WHERE p.schema_name = pris.schema_name
        RETURNING p.schema_name
      `, [runId, version]);
      let schema = rows[0]?.schema_name ?? null;
      if (schema && !new RegExp('^essai_pool_' + runId + '_[a-f0-9]{12}$').test(schema)) {
        throw new Error('Schéma invalide dans le pool d’essais.');
      }
      if (schema) {
        const { rowCount } = await client.query('SELECT 1 FROM pg_namespace WHERE nspname = $1', [schema]);
        if (!rowCount) {
          await client.query('DELETE FROM public."M_test_pool" WHERE schema_name = $1', [schema]);
          schema = null;
        }
      }
      await client.query('COMMIT');
      return schema;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    }
  });
}

async function enregistrerDansPool(racineHref, runId, schema, version) {
  await avecClient(racineHref, async (client) => {
    await client.query('BEGIN');
    try {
      await assurerTablePool(client);
      await client.query(
        `INSERT INTO public."M_test_pool" (run_id, schema_name, version, libre) VALUES ($1, $2, $3, false)
         ON CONFLICT (schema_name) DO UPDATE SET libre = false, claimed_at = now()`,
        [runId, schema, version],
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    }
  });
}

async function libererVersPool(racineHref, urlHref, schema, version) {
  try {
    await reinitialiserSchema(urlHref, version);
    await avecClient(racineHref, async (client) => {
      await client.query(
        'UPDATE public."M_test_pool" SET libre = true, claimed_at = now() WHERE schema_name = $1',
        [schema],
      );
    });
  } catch {
    await avecClient(racineHref, async (client) => {
      await supprimerCompagnons(client, schema);
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
      await client.query('DELETE FROM public."M_test_pool" WHERE schema_name = $1', [schema]).catch(() => {});
    }).catch(() => {});
  }
}

/** Supprime tous les schémas créés pour un run du pool (appelé par les lanceurs de tests en `finally`). */
export async function purgerPoolEssais(runId) {
  if (!runId || !RUN_ID_RE.test(runId)) return 0;
  let base;
  try { base = adresseDesEssais(); } catch { return 0; }
  const racine = new URL(base);
  racine.searchParams.delete('options');
  return avecClient(racine.href, async (client) => {
    const { rows: [t] } = await client.query(`SELECT to_regclass('public."M_test_pool"') AS reg`);
    const { rows: ns } = await client.query(
      'SELECT nspname FROM pg_namespace WHERE nspname ~ $1',
      ['^essai_pool_' + runId + '_[a-f0-9]{12}$'],
    );
    for (const { nspname } of ns) {
      await supprimerCompagnons(client, nspname);
      await client.query(`DROP SCHEMA IF EXISTS "${nspname}" CASCADE`);
    }
    if (t.reg) await client.query('DELETE FROM public."M_test_pool" WHERE run_id = $1', [runId]);
    return ns.length;
  });
}

let nettoyage = false;
function nettoyerALaSortie() {
  if (nettoyage) return;
  nettoyage = true;
  process.once('beforeExit', async () => {
    for (const essai of [...OUVERTS]) await essai.supprimer().catch(() => {});
  });
}

/**
 * Ouvre un schéma d'essai neuf et l'installe pour les modules donnés (par défaut tous ceux du site).
 * @param {{ modules?: object[], collections?: string[], installer?: boolean, frais?: boolean }} [options]
 * @returns {Promise<{ url: string, schema: string, supprimer: () => Promise<void> }>}
 */
export async function ouvrirBaseEssai({ modules, collections, installer = true, frais = false } = {}) {
  const base = adresseDesEssais();
  const racine = new URL(base);
  racine.searchParams.delete('options');
  const runId = !frais && installer && !modules && !collections ? identifiantPoolActif() : null;

  if (runId) {
    const version = versionInstallation();
    let schema = await acquerirDuPool(racine.href, runId, version);
    const url = new URL(racine.href);
    if (!schema) {
      schema = `essai_pool_${runId}_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
      await executer(racine.href, `CREATE SCHEMA "${schema}"`);
      url.searchParams.set('options', `-c search_path=${schema}`);
      const { installer: installerBase } = await import('./m_installer.mjs');
      try {
        await installerBase(url.href);
        await enregistrerDansPool(racine.href, runId, schema, version);
      } catch (err) {
        await supprimerCompagnons((s) => executer(racine.href, s), schema);
        await executer(racine.href, `DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
        throw err;
      }
    } else {
      url.searchParams.set('options', `-c search_path=${schema}`);
    }
    const essai = {
      url: url.href,
      schema,
      async supprimer() {
        if (!OUVERTS.delete(essai)) return;
        await libererVersPool(racine.href, url.href, schema, version);
      },
    };
    OUVERTS.add(essai);
    nettoyerALaSortie();
    return essai;
  }

  const schema = 'essai_' + randomUUID().replaceAll('-', '');
  await executer(racine.href, `CREATE SCHEMA "${schema}"`);
  const url = new URL(racine.href);
  url.searchParams.set('options', `-c search_path=${schema}`);
  const essai = {
    url: url.href,
    schema,
    async supprimer() {
      if (!OUVERTS.delete(essai)) return;
      await supprimerCompagnons((s) => executer(racine.href, s), schema);
      await executer(racine.href, `DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    },
  };
  OUVERTS.add(essai);
  nettoyerALaSortie();
  if (installer) {
    const { installer: installerBase } = await import('./m_installer.mjs');
    try {
      await installerBase(essai.url, { modules, collections });
    } catch (err) {
      await essai.supprimer();
      throw err;
    }
  }
  return essai;
}

/** Reprend un schéma d'essai déjà ouvert par un autre processus. Refusé si c'est la base du site réel. */
export function reprendreBaseEssai(url) {
  if (memeBase(url, adresseDuSite())) {
    throw new Error("Base d'essai refusée : c'est la base du site réel (api/data/site.env).");
  }
  const schema = /search_path=([A-Za-z0-9_]+)/.exec(decodeURIComponent(new URL(url).searchParams.get('options') ?? ''))?.[1];
  if (!schema?.startsWith('essai_')) throw new Error("Base d'essai : l'adresse doit désigner un schéma essai_… (option search_path).");
  return { url, schema, async supprimer() {} };
}
