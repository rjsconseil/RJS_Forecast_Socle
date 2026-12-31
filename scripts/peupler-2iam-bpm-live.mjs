#!/usr/bin/env node
// Déploiement idempotent du projet **`forecast-bpm`** (Mon projet de vie — Jambe 1) dans le schéma SSOT unique `"2IAM"`
// (coexistant avec `forecast-forge`) sur `rjs_forecast` :
//   1. Enregistre les 51 séquences `1..51` (`Σ(seq) = 1 326`), pivots `PF-BPM-*`, 9 écrans Plan du Site, contrôles annotés
//      et captures amont CHUB Jambe 1 ;
//   2. Exporte le lockfile déterministe `api/data/2iam/2iam-mapping-bpm.lock.json` ;
//   3. Prouve l'aller-retour Shadow Workspace bit-à-bit sur copie des 10 fichiers BPM greffés en Anneau 1 pur ;
//   4. Vérifie `verifierMoteur2iam` (`0` anomalie d'intégrité, `0` anomalie de cohérence, `2` projets actifs).
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { adresseDuSite } from '../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemaMoteur2iamDe, verifierMoteur2iam } from '../base-de-donnees/installation/moteur-2iam.mjs';
import {
  CHEMIN_LOCKFILE_BPM_DEFAUT,
  FORECAST_PROJET_BPM,
  importerCatalogueBpmDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
  prouverShadowSurCopieBpm,
} from '../api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const args = process.argv.slice(2);
const opt = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? (args[i + 1] ?? true) : null; };
const url = opt('url') || process.env.SOCLE_PG_URL || adresseDuSite();
if (!url) throw new Error('Adresse PostgreSQL introuvable (--url, SOCLE_PG_URL ou api/data/site.env).');

const hostSchema = opt('schema') || 'public';
const schema2iam = schemaMoteur2iamDe(hostSchema);

const pool = new pg.Pool({ connectionString: url, max: 4, options: '-c search_path=' });
try {
  const pont = monterMoteur2iamForecast({ pool, schema: schema2iam });
  const ctx2m = { actorId: 'deploy-2iam-bpm-live', scopeId: FORECAST_PROJET_BPM };

  await installerContratsForecastDans2iam({ engine: pont.engine, ctx: ctx2m });
  const imp = await importerCatalogueBpmDans2iam({
    engine: pont.engine,
    ctx: ctx2m,
    cheminLockfile: CHEMIN_LOCKFILE_BPM_DEFAUT,
  });

  if (opt('iso-strict')) {
    await pont.engine.calculations.changeSetting(ctx2m, 'protocole.iso_strict', { value: true, scopeId: FORECAST_PROJET_BPM });
  }

  // Indexation 3D du manuel des applications (RJSF-MA-01) dans "2IAM"."2M_DOC_sections_ia" (Versant 1)
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dossierDocBpm = path.join(rootDir, 'docs/Documentation_Officielle/99_Sources/ma-01-applications');
  let indexation3d = null;
  if (existsSync(dossierDocBpm)) {
    indexation3d = await pont.engine.cartographie.indexerArchitecture3d(ctx2m, FORECAST_PROJET_BPM, {
      racineDir: dossierDocBpm,
      enregistrerPivots: false,
    });
  }

  const shadow = await prouverShadowSurCopieBpm({ engine: pont.engine, ctx: ctx2m });
  const audit = await pont.engine.coherence.auditerCoherence(ctx2m, FORECAST_PROJET_BPM);
  const client = await pool.connect();
  let verif2m = null;
  try {
    verif2m = await verifierMoteur2iam(client, hostSchema);
  } finally {
    client.release();
  }

  console.log(JSON.stringify({
    schema2iam,
    bpmImport2iam: {
      idProjet: imp.idProjet,
      nbIdsImportes: imp.nbIdsImportes,
      nbPivots: imp.nbPivots,
      nbEcrans: imp.nbEcrans,
      nbControlesUi: imp.nbControlesUi,
      nbCaptures: imp.nbCaptures,
      checksumSeq: Number(imp.checksumSql.sommeSeq),
      checksumSha256: imp.checksumSql.checksumSha256,
      checksumParitaire: imp.checksumParitaire,
      lockfile: CHEMIN_LOCKFILE_BPM_DEFAUT,
    },
    shadowAnneau1Bpm: {
      modeLiveSequence: shadow.modeLiveSequence,
      nbFichiersTestes: shadow.nbFichiersTestes,
      totalAttributsReels: shadow.totalAttributsReels,
      totalAttributsEnSequenceLive: shadow.totalAttributsEnSequenceLive,
      hydratationComplete: shadow.hydratationComplete,
      allerRetourBitExact: shadow.allerRetourBitExact,
      sourcesLiveIntactes: shadow.sourcesLiveIntactes,
    },
    auditBpm: { ok: audit.ok, parfait: audit.parfait, nbAnomalies: audit.anomalies?.length ?? 0 },
    indexation3dBpm: indexation3d,
    moteur2iamGlobal: verif2m,
  }, null, 2));

  if (!imp.checksumParitaire || !shadow.modeLiveSequence || !shadow.allerRetourBitExact || !audit.ok || verif2m.anomalies !== 0) {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
