#!/usr/bin/env node
// Script idempotent de déploiement & peuplement live du Moteur 2IAM v2.0 (Source Unique `"2IAM"`) sur `rjs_forecast`.
//   1. Retire toute ancienne copie dupliquée `"Operations"."2M_*"` (SSOT : `2M_*` vit exclusivement dans `"2IAM"`,
//      exactement comme `F_*` vit exclusivement dans `"Financement"`) ;
//   2. Installe / met à niveau le schéma dédié `"2IAM"` (`31` tables + `10` pistons + `8` prises 0, `2M_VIEW_integrite = 0`) ;
//   3. Charge dans `"2IAM"` les 94 IDs live Forge (`seq 1..94`, `Σ(seq) = 4 465`), 16 pivots, 94 mappings, 9 contrats Forecast,
//      5 écrans, 25 contrôles, captures amont ;
//   4. Peuple `"Operations"."EP_FID_ids"` (via OM officiel `dev-fab-2iam-ids`) pour l'utilisateur Jambe 2.
// Ne modifie JAMAIS `public`, `"Financement"` ni aucun fichier scellé du Gel Jambe 1.
import pg from 'pg';
import { adresseDuSite } from '../m_moteur/base-de-donnees/m_test_database.mjs';
import { CLE_VERSION, versionInstallation } from '../m_moteur/base-de-donnees/m_version.mjs';
import { desinstallerMoteur2iam, installerMoteur2iam, schemaMoteur2iamDe, verifierMoteur2iam } from '../base-de-donnees/installation/moteur-2iam.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../base-de-donnees/installation/programme-exploitation.mjs';
import { createSocle } from '../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../api/src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../api/src/modules/exploitation/index.mjs';
import {
  FORECAST_PROJET_FORGE,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
} from '../api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const args = process.argv.slice(2);
const opt = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? (args[i + 1] ?? true) : null; };
const url = opt('url') || process.env.SOCLE_PG_URL || adresseDuSite();
if (!url) throw new Error('Adresse PostgreSQL introuvable (--url, SOCLE_PG_URL ou api/data/site.env).');

const hostSchema = opt('schema') || 'public';
const { program: schemaProgram, operations: schemaOperations } = schemasExploitationDe(hostSchema);
const schema2iam = schemaMoteur2iamDe(hostSchema);
const q = (s) => `"${String(s).replaceAll('"', '""')}"`;

const pool = new pg.Pool({ connectionString: url, max: 6, options: '-c search_path=' });
try {
  // 1. Nettoyage idempotent des anciens doublons `"Operations"."2M_*"` + installation propre `"2IAM"` v2.0
  const c = await pool.connect();
  try {
    const hasOps = Boolean((await c.query('SELECT to_regnamespace($1) IS NOT NULL AS ok', [q(schemaOperations)])).rows[0]?.ok);
    if (hasOps) {
      await c.query('BEGIN');
      await c.query(`DROP VIEW IF EXISTS ${q(schemaOperations)}."2M_VIEW_coherence", ${q(schemaOperations)}."2M_VIEW_boucle_pivot_2iam", ${q(schemaOperations)}."2M_VIEW_elements_effectifs"`);
      await c.query(`DROP FUNCTION IF EXISTS ${q(schemaOperations)}."2M_FUNC_stats"(), ${q(schemaOperations)}."2M_FUNC_projection_json"(), ${q(schemaOperations)}."2M_FUNC_lister_par_type"(text, text), ${q(schemaOperations)}."2M_FUNC_lister_par_pivot"(text)`);
      await c.query(`DROP TABLE IF EXISTS ${q(schemaOperations)}."2M_mapping_pivots", ${q(schemaOperations)}."2M_elements_detail", ${q(schemaOperations)}."2M_pivots_registre", ${q(schemaOperations)}."2M_contrats_proprietes", ${q(schemaOperations)}."2M_types_elements"`);
      await c.query(`DROP FUNCTION IF EXISTS ${q(schemaOperations)}."2M_FUNC_valider_detail"()`);
      const hasObjSql = Boolean((await c.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(schemaProgram)}."M_sql_objects"`])).rows[0]?.ok);
      if (hasObjSql) {
        await c.query(`DELETE FROM ${q(schemaProgram)}."M_sql_objects" WHERE fichier = '2iam-modele-moteur2.sql'`);
      }
      await c.query('COMMIT');
    }

    if (opt('reset-2iam')) {
      await desinstallerMoteur2iam(c, { hostSchema, data: true });
    }
    await installerMoteur2iam(c, { hostSchema, force: Boolean(opt('force')) });

    const ver = versionInstallation();
    const lit = `'${ver.replaceAll("'", "''")}'`;
    for (const sch of [hostSchema, schemaProgram]) {
      const hasStore = Boolean((await c.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(sch)}."M_store"`])).rows[0]?.ok);
      if (!hasStore) continue;
      await c.query(`INSERT INTO ${q(sch)}."M_store" (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [CLE_VERSION, JSON.stringify(ver)]);
      await c.query(`INSERT INTO ${q(sch)}."M_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]') ON CONFLICT (key) DO NOTHING`);
      await c.query(`CREATE OR REPLACE FUNCTION ${q(sch)}."M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${lit}::text $$`);
    }
  } finally {
    c.release();
  }

  // 2. Peuplement complet du schéma unique `"2IAM"` (94 IDs live Forge, 16 pivots, 94 mappings, 9 contrats Forecast, 5 écrans, 25 contrôles)
  const pont = monterMoteur2iamForecast({ pool, schema: schema2iam });
  const ctx2m = { actorId: 'deploy-2iam-live', scopeId: FORECAST_PROJET_FORGE };
  await installerContratsForecastDans2iam({ engine: pont.engine, ctx: ctx2m });
  const imp = await importerCatalogueForgeDans2iam({ engine: pont.engine, ctx: ctx2m });

  // 3. Peuplement officiel OM de `"Operations"."EP_FID_ids"` + séquences pour l'utilisateur principal Jambe 2
  const { rows: usersJ2 } = await pool.query(`SELECT id, label FROM ${q(schemaProgram)}."SY_users" ORDER BY ord ASC LIMIT 1`);
  let epFidResult = { skipped: true, raison: 'Aucun utilisateur dans Program.SY_users' };
  if (usersJ2[0]?.id) {
    const userId = usersJ2[0].id;
    const socle = await createSocle({ modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME), pgUrl: url, schema: schemaProgram });
    try {
      const cat = await socle.modules['dev-fab-2iam-ids'].cataloguerForge({ userId });
      const sync = await socle.modules['dev-fab-2iam-ids'].synchroniserVersPoolJson({ userId });
      epFidResult = {
        userId,
        userLabel: usersJ2[0].label,
        crees: cat.crees,
        dejaPresents: cat.dejaPresents,
        totalCatalogue: cat.totalCatalogue,
        synchronises: sync.bascules ?? sync.synchronises ?? 0,
      };
    } finally {
      await socle.close();
    }
  }

  // 4. Vérification complète finale
  const cVerif = await pool.connect();
  try {
    const verifJ2 = await verifierMoteurExploitation(cVerif, hostSchema);
    const verif2m = await verifierMoteur2iam(cVerif, hostSchema);
    console.log(JSON.stringify({
      schema2iam,
      forgeImport2iam: {
        nbIdsImportes: imp.nbIdsImportes,
        nbPivots: imp.nbPivots,
        checksumSeq: Number(imp.checksumSql.sommeSeq),
        checksumSha256: imp.checksumSql.checksumSha256,
        checksumParitaire: imp.checksumParitaire,
        nbEcrans: imp.nbEcrans,
        nbControlesUi: imp.nbControlesUi,
        nbParcoursDocumentes: imp.nbParcoursDocumentes,
      },
      epFidOperations: epFidResult,
      moteur2iam: verif2m,
      anomaliesGlobalesJambe2: verifJ2.anomalies,
    }, null, 2));
    if (verifJ2.anomalies !== 0 || verif2m.anomalies !== 0) process.exitCode = 1;
  } finally {
    cVerif.release();
  }
} finally {
  await pool.end();
}
