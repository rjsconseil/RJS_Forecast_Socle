// CODE D'INSTALLATION DE LA BASE — BASES D'ESSAI : un schéma PostgreSQL jetable pour les tests, les jeux d'essai, les e2e et
// les contrôles qui ouvrent un socle. Jamais la base du site réel (incident du 28/11/2026).
//
// Adresse : `SOCLE_PG_URL_ESSAIS`, sinon `SOCLE_PG_URL` posée par l'appelant (la CI fournit une base de test).
// Chaque base d'essai est un schéma `essai_<hasard>` (ou `essai_pool_<run>_<n>` lorsqu'un lanceur active le pool
// inter-processus `SOCLE_ESSAI_POOL` pour éviter de recompiler 350× les 242 objets SQL). Dans tous les cas :
//   - le schéma est installé par le vrai installateur (`installer.mjs`) sur la version exacte `@installation` ;
//   - la réinitialisation entre deux tests (`DELETE + reprise des séquences` + nettoyage `PARAM_store`)
//     garantit un état strictement identique à une installation de zéro ;
//   - tout appel non standard (`modules`, `collections`, `installer: false`, `frais: true`) crée toujours un schéma neuf.
// Refus : si l'adresse désigne la même base (hôte, port, nom) que la configuration du site (api/data/site.env).
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { CLE_VERSION, versionInstallation } from './version.mjs';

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
  const { rows: [table] } = await client.query(`SELECT to_regclass('outils."PARAM_essais_pool"') AS reg`);
  if (table.reg) return;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('base_essais_pool_ddl'))");
  await client.query(`
    CREATE SCHEMA IF NOT EXISTS outils;
    CREATE TABLE IF NOT EXISTS outils."PARAM_essais_pool" (
      run_id text NOT NULL,
      schema_name text PRIMARY KEY,
      version text NOT NULL,
      libre boolean NOT NULL DEFAULT false,
      claimed_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

async function reinitialiserSchema(url, version) {
  await avecClient(url, async (client) => {
    await client.query('BEGIN');
    try {
      const { rows: [ver] } = await client.query('SELECT value FROM "PARAM_store" WHERE key = $1', [CLE_VERSION]);
      if (!ver || JSON.parse(ver.value) !== version) {
        throw new Error('Version du schéma pool incohérente');
      }
      // Vide uniquement les tables non vides par DELETE (zéro création de nouveau relfilenode sur disque, zéro verrou
      // ACCESS EXCLUSIVE, évite ~30 000 fichiers fsyncés au checkpoint en CI) puis réinitialise les séquences touchées.
      await client.query(`
        DO $$
        DECLARE
          sch text := current_schema();
          t record;
          s record;
          non_vide boolean;
        BEGIN
          FOR t IN
            SELECT tablename FROM pg_tables
            WHERE schemaname = sch
              AND tablename <> ALL(ARRAY['PARAM_tables', 'PARAM_entites', 'PARAM_relations', 'PARAM_colonnes', 'PARAM_details', 'PARAM_objets_sql', 'PARAM_lectures', 'PARAM_store', 'PARAM_familles_entrees', 'PARAM_procedures', 'PARAM_etats', 'PARAM_transitions', 'PARAM_diagnostics', 'PARAM_formules', 'PARAM_reglages', 'PARAM_listes'])
            ORDER BY tablename
          LOOP
            EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I LIMIT 1)', sch, t.tablename) INTO non_vide;
            IF non_vide THEN
              EXECUTE format('DELETE FROM %I.%I', sch, t.tablename);
            END IF;
          END LOOP;
          DELETE FROM "PARAM_formules" WHERE NOT origine;
          FOR s IN
            SELECT sequencename FROM pg_sequences
            WHERE schemaname = sch AND last_value IS NOT NULL
          LOOP
            EXECUTE format('ALTER SEQUENCE %I.%I RESTART WITH 1', sch, s.sequencename);
          END LOOP;
        END $$;
      `);
      await client.query('DELETE FROM "PARAM_store" WHERE key <> $1', [CLE_VERSION]);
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
          SELECT schema_name FROM outils."PARAM_essais_pool"
          WHERE run_id = $1 AND version = $2 AND libre = true
          ORDER BY claimed_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        UPDATE outils."PARAM_essais_pool" p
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
          await client.query('DELETE FROM outils."PARAM_essais_pool" WHERE schema_name = $1', [schema]);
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
        `INSERT INTO outils."PARAM_essais_pool" (run_id, schema_name, version, libre) VALUES ($1, $2, $3, false)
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
        'UPDATE outils."PARAM_essais_pool" SET libre = true, claimed_at = now() WHERE schema_name = $1',
        [schema],
      );
    });
  } catch {
    // Schéma altéré ou verrouillé : on le détruit plutôt que de polluer le pool.
    await avecClient(racineHref, async (client) => {
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
      await client.query('DELETE FROM outils."PARAM_essais_pool" WHERE schema_name = $1', [schema]).catch(() => {});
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
    const { rows: [t] } = await client.query(`SELECT to_regclass('outils."PARAM_essais_pool"') AS reg`);
    // Un identifiant préfixe d’un autre ne doit jamais en purger les schémas.
    const { rows: ns } = await client.query(
      'SELECT nspname FROM pg_namespace WHERE nspname ~ $1',
      ['^essai_pool_' + runId + '_[a-f0-9]{12}$'],
    );
    for (const { nspname } of ns) {
      await client.query(`DROP SCHEMA IF EXISTS "${nspname}" CASCADE`);
    }
    if (t.reg) await client.query('DELETE FROM outils."PARAM_essais_pool" WHERE run_id = $1', [runId]);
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
 * Ouvre un schéma d'essai neuf et l'installe pour les modules donnés (par défaut tous ceux du site), ou pour une
 * liste explicite de collections. `installer: false` : schéma laissé vide (essais de l'installateur lui-même).
 * `frais: true` : force une installation de zéro hors pool même lorsque `SOCLE_ESSAI_POOL` est actif.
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
    let url = new URL(racine.href);
    if (!schema) {
      schema = `essai_pool_${runId}_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
      await executer(racine.href, `CREATE SCHEMA "${schema}"`);
      url.searchParams.set('options', `-c search_path=${schema}`);
      const { installer: installerBase } = await import('./installer.mjs');
      try {
        await installerBase(url.href);
        await enregistrerDansPool(racine.href, runId, schema, version);
      } catch (err) {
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
      await executer(racine.href, `DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    },
  };
  OUVERTS.add(essai);
  nettoyerALaSortie();
  if (installer) {
    const { installer: installerBase } = await import('./installer.mjs');
    try {
      await installerBase(essai.url, { modules, collections });
    } catch (err) {
      await essai.supprimer();
      throw err;
    }
  }
  return essai;
}

/**
 * Reprend un schéma d'essai déjà ouvert par un autre processus (son adresse complète, `search_path` compris), par
 * exemple pour écrire un jeu d'essai dans la base d'une API de recette. Refusé si c'est la base du site réel.
 * `supprimer()` ne fait rien : le schéma appartient à celui qui l'a ouvert.
 */
export function reprendreBaseEssai(url) {
  if (memeBase(url, adresseDuSite())) {
    throw new Error("Base d'essai refusée : c'est la base du site réel (api/data/site.env).");
  }
  const schema = /search_path=([A-Za-z0-9_]+)/.exec(decodeURIComponent(new URL(url).searchParams.get('options') ?? ''))?.[1];
  if (!schema?.startsWith('essai_')) throw new Error("Base d'essai : l'adresse doit désigner un schéma essai_… (option search_path).");
  return { url, schema, async supprimer() {} };
}
