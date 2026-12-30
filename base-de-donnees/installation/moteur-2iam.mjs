// CODE D'INSTALLATION DU SITE — Installation & vérification du Moteur 2IAM UNIQUE (`2m_moteur/`) sur Forecast.
// Miroir symétrique de `base-de-donnees/installation/financement.mjs` (Règle 8 CI : importe EXCLUSIVEMENT `2m_shell.mjs`).
//   - En production (`hostSchema === 'public'`) → schéma dédié `"2IAM"` (unique pour les 2 jambes).
//   - En base d'essai (`hostSchema === 'essai_...'`) → `"2IAM_<hostSchema>"` (isolation totale entre tests parallèles).
import {
  _2M_DEFAULT_SCHEMA,
  _2m_assemble,
  _2m_install,
  _2m_installedVersion,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

/** Nom du schéma isolé du Moteur 2IAM unique pour un schéma hôte donné (`public` → `"2IAM"`). */
export function schemaMoteur2iamDe(hostSchema = 'public') {
  if (!hostSchema || hostSchema === 'public') return _2M_DEFAULT_SCHEMA;
  return `${_2M_DEFAULT_SCHEMA}_${hostSchema}`.slice(0, 63);
}

/**
 * Installe ou met à niveau de façon atomique et idempotente le Moteur 2IAM dans son schéma dédié (`"2IAM"`).
 * Gère sa propre transaction + verrou consultatif (`transaction: true` par défaut).
 */
export async function installerMoteur2iam(client, { hostSchema = 'public', force = false, sensors = true, transaction = true } = {}) {
  const schema = schemaMoteur2iamDe(hostSchema);
  const assembly = _2m_assemble();
  const res = await _2m_install(client, { assembly, schema, sensors, transaction, force });
  return {
    schema: res.schema,
    version: res.version,
    previous: res.previous,
    changed: res.changed,
    unique: true,
  };
}

/** Retire proprement le Moteur 2IAM du schéma cible (sans CASCADE). */
export async function desinstallerMoteur2iam(client, { hostSchema = 'public', data = false, transaction = true } = {}) {
  const schema = schemaMoteur2iamDe(hostSchema);
  return _2m_uninstall(client, { schema, data, transaction });
}

/**
 * Vérifie l'intégrité complète du Moteur 2IAM (`"2IAM"` / `"2IAM_<sch>"`) pour `base:verifier` et `base:verifier:jambe2`.
 */
export async function verifierMoteur2iam(client, hostSchema = 'public') {
  const schema = schemaMoteur2iamDe(hostSchema);
  const { rows: [reg] } = await client.query('SELECT to_regclass($1) AS t', [`${q(schema)}."2M_objets"`]);
  if (!reg?.t) {
    return {
      schema,
      installe: false,
      version: null,
      tables: 0,
      typesElements: 0,
      contratsActifs: 0,
      projetsActifs: 0,
      pivotsActifs: 0,
      elementsActifs: 0,
      mappingsValides: 0,
      elementsAvecException: 0,
      sequencesActives: 0,
      ecransActifs: 0,
      capturesActives: 0,
      anomaliesIntegrite: 0,
      anomaliesCoherence: 0,
      anomalies: 1,
    };
  }

  const version = await _2m_installedVersion(client, schema);
  const { rows: [tb] } = await client.query(
    `SELECT count(*)::int AS n FROM information_schema.tables
     WHERE table_schema = $1 AND table_type = 'BASE TABLE' AND table_name LIKE '2M\\_%' ESCAPE '\\'`,
    [schema],
  );
  const { rows: [integ] } = await client.query(
    `SELECT count(*)::int AS n FROM ${q(schema)}."2M_VIEW_integrite" WHERE scope = 'schema'`,
  );
  const { rows: [stats] } = await client.query(
    `SELECT
       (SELECT count(*)::int FROM ${q(schema)}."2M_types_elements" WHERE statut = 'actif') AS types_elements,
       (SELECT count(*)::int FROM ${q(schema)}."2M_contrats_proprietes" WHERE actif) AS contrats_actifs,
       (SELECT count(*)::int FROM ${q(schema)}."2M_projets_hotes" WHERE statut = 'actif') AS projets_actifs,
       (SELECT count(*)::int FROM ${q(schema)}."2M_pivots_registre" WHERE statut = 'actif') AS pivots_actifs,
       (SELECT count(*)::int FROM ${q(schema)}."2M_elements_detail" WHERE statut_element = 'actif') AS elements_actifs,
       (SELECT count(*)::int FROM ${q(schema)}."2M_mapping_pivots" WHERE statut_sync = 'valide') AS mappings_valides,
       (SELECT count(*)::int FROM ${q(schema)}."2M_elements_detail" WHERE statut_element = 'actif' AND exceptions_acceptees <> '{}'::jsonb) AS elements_avec_exception,
       (SELECT count(*)::int FROM ${q(schema)}."2M_seq_mapping" WHERE statut = 'actif') AS sequences_actives,
       (SELECT count(*)::int FROM ${q(schema)}."2M_sitemap_noeuds" WHERE statut = 'actif') AS ecrans_actifs,
       (SELECT count(*)::int FROM ${q(schema)}."2M_ihm_captures") AS captures_actives,
       (SELECT count(*)::int FROM ${q(schema)}."2M_EXT_6_audit_coherence" WHERE severite = 'erreur') AS erreurs_coherence`,
  );

  const anomaliesIntegrite = Number(integ?.n ?? 0);
  const anomaliesCoherence = Number(stats?.erreurs_coherence ?? 0);
  return {
    schema,
    installe: true,
    version,
    tables: Number(tb?.n ?? 0),
    typesElements: Number(stats?.types_elements ?? 0),
    contratsActifs: Number(stats?.contrats_actifs ?? 0),
    projetsActifs: Number(stats?.projets_actifs ?? 0),
    pivotsActifs: Number(stats?.pivots_actifs ?? 0),
    elementsActifs: Number(stats?.elements_actifs ?? 0),
    mappingsValides: Number(stats?.mappings_valides ?? 0),
    elementsAvecException: Number(stats?.elements_avec_exception ?? 0),
    sequencesActives: Number(stats?.sequences_actives ?? 0),
    ecransActifs: Number(stats?.ecrans_actifs ?? 0),
    capturesActives: Number(stats?.captures_actives ?? 0),
    anomaliesIntegrite,
    anomaliesCoherence,
    anomalies: anomaliesIntegrite + anomaliesCoherence,
  };
}
